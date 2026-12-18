-- ============================================
-- 链上账单 / 收银台系统 P2：通用预占引擎（原子 SQL 函数）
-- 对应 PRD §7.2 通用预占表、§7.4 跨类目映射、§13.2 竞态（超卖 / TTL 过期但已 detected）
--
-- 为什么必须放 SQL：预占是「条件更新」——
--   UPDATE ... WHERE stock - reserved_count - sold_count >= qty
-- PostgREST/JS 客户端做不到「读-判-写」的原子性，并发结算会超卖（PRD §18.5 / §18.13）。
-- 因此把预占/释放/确认/续期/过期回收/挂车全部下沉为 plpgsql 函数，行锁串行化。
--
-- 金额无关：本脚本只动数量（INT），不涉及代币最小单位金额。
-- 执行顺序：034 → 035 → 036 → 037 → 038；回滚见 db/migrations/rollback/
-- ============================================

-- ---------------------------------------------------------------
-- 内部辅助：item_type → 预占目标表（PRD §7.4 冻结映射，迁移脚本与预占引擎共用）
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION billing_variant_table(p_item_type TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT CASE p_item_type
        WHEN 'marketplace_listing' THEN 'listing_variants'
        WHEN 'event_registration'  THEN 'event_ticket_types'
        ELSE NULL
    END;
$$;

COMMENT ON FUNCTION billing_variant_table(TEXT) IS 'PRD §7.4 跨类目映射：item_type → 可售项表名（task_escrow 无预占目标，返回 NULL）';

-- ---------------------------------------------------------------
-- 1. 原子预占（PRD §7.2）
--    加购不预占；结算时调用本函数。同一 bill_item 重复调用幂等：
--    - 已有 reserved 且数量相同 → 直接返回既有预占（重试结算不重复扣）
--    - 已有 reserved 但数量变化 → 先归还旧预占，再按新数量预占
--    - 已有 confirmed → 已成交，不可再预占
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION reserve_inventory(
    p_bill_item_id UUID,
    p_item_type    TEXT,
    p_variant_id   UUID,
    p_quantity     INT,
    p_expires_at   TIMESTAMPTZ DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_table           TEXT;
    v_item_type       TEXT;
    v_ref_id          UUID;
    v_stock           INT;
    v_reserved        INT;
    v_sold            INT;
    v_available       BIGINT;
    v_existing_id     UUID;
    v_existing_qty    INT;
    v_existing_status TEXT;
    v_new_id          UUID;
BEGIN
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'invalid_quantity');
    END IF;

    v_table := billing_variant_table(p_item_type);
    IF v_table IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'unsupported_item_type');
    END IF;

    -- ref_id 以 bill_items 为准（保证与 §7.4 映射一致）
    SELECT item_type, ref_id INTO v_item_type, v_ref_id
    FROM bill_items WHERE id = p_bill_item_id;

    IF v_ref_id IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'bill_item_not_found');
    END IF;
    IF v_item_type <> p_item_type THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'item_type_mismatch',
                                  'expected', v_item_type, 'got', p_item_type);
    END IF;

    -- 锁可售项行：并发预占在此串行化
    EXECUTE format(
        'SELECT stock, reserved_count, sold_count FROM %I WHERE id = $1 FOR UPDATE', v_table)
        INTO v_stock, v_reserved, v_sold
        USING p_variant_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'variant_not_found');
    END IF;

    SELECT id, quantity, status INTO v_existing_id, v_existing_qty, v_existing_status
    FROM inventory_reservations
    WHERE bill_item_id = p_bill_item_id AND status IN ('reserved', 'confirmed')
    FOR UPDATE;

    IF v_existing_id IS NOT NULL THEN
        IF v_existing_status = 'confirmed' THEN
            RETURN jsonb_build_object('ok', true, 'idempotent', true,
                                      'reason', 'already_confirmed',
                                      'reservation_id', v_existing_id);
        END IF;
        IF v_existing_qty = p_quantity THEN
            -- 幂等：重试结算 / 刷新页面不重复扣减
            RETURN jsonb_build_object('ok', true, 'idempotent', true,
                                      'reservation_id', v_existing_id);
        END IF;
        -- 数量变化：先归还，再按新数量走下面流程
        EXECUTE format(
            'UPDATE %I SET reserved_count = GREATEST(0, reserved_count - $1) WHERE id = $2', v_table)
            USING v_existing_qty, p_variant_id;
        v_reserved := GREATEST(0, v_reserved - v_existing_qty);
        UPDATE inventory_reservations SET status = 'released' WHERE id = v_existing_id;
    END IF;

    -- 可售量 = stock - reserved_count - sold_count（stock IS NULL 表示不限量）
    v_available := CASE WHEN v_stock IS NULL THEN NULL
                        ELSE (v_stock - v_reserved - v_sold)::BIGINT END;

    IF v_available IS NOT NULL AND v_available < p_quantity THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_stock',
                                  'available', v_available, 'requested', p_quantity);
    END IF;

    EXECUTE format('UPDATE %I SET reserved_count = reserved_count + $1 WHERE id = $2', v_table)
        USING p_quantity, p_variant_id;

    INSERT INTO inventory_reservations
        (item_type, ref_id, variant_id, bill_item_id, quantity, status, expires_at)
    VALUES
        (p_item_type, v_ref_id, p_variant_id, p_bill_item_id, p_quantity, 'reserved', p_expires_at)
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('ok', true, 'idempotent', false,
                              'reservation_id', v_new_id, 'quantity', p_quantity);
END $$;

COMMENT ON FUNCTION reserve_inventory(UUID, TEXT, UUID, INT, TIMESTAMPTZ) IS 'PRD §7.2 结算时原子预占：行锁 + 条件扣减，防超卖；同 bill_item 重复调用幂等';

-- ---------------------------------------------------------------
-- 2. 释放预占（幂等状态机；已 confirmed 不可释放）
--    p_new_status: released（挂车/取消）| expired（TTL 到期）
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION release_reservation(
    p_bill_item_id UUID,
    p_new_status   TEXT DEFAULT 'released'
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_id        UUID;
    v_item_type TEXT;
    v_variant   UUID;
    v_qty       INT;
    v_status    TEXT;
    v_table     TEXT;
BEGIN
    IF p_new_status NOT IN ('released', 'expired') THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'invalid_status');
    END IF;

    SELECT id, item_type, variant_id, quantity, status
      INTO v_id, v_item_type, v_variant, v_qty, v_status
    FROM inventory_reservations
    WHERE bill_item_id = p_bill_item_id AND status IN ('reserved', 'confirmed')
    FOR UPDATE;

    IF v_id IS NULL THEN
        -- 无活跃预占：幂等成功（可能已释放/已过期/本就没预占）
        RETURN jsonb_build_object('ok', true, 'released', false, 'reason', 'no_active_reservation');
    END IF;

    IF v_status = 'confirmed' THEN
        RETURN jsonb_build_object('ok', false, 'released', false,
                                  'reason', 'already_confirmed', 'reservation_id', v_id);
    END IF;

    v_table := billing_variant_table(v_item_type);
    IF v_table IS NOT NULL THEN
        EXECUTE format(
            'UPDATE %I SET reserved_count = GREATEST(0, reserved_count - $1) WHERE id = $2', v_table)
            USING v_qty, v_variant;
    END IF;

    UPDATE inventory_reservations SET status = p_new_status WHERE id = v_id;

    RETURN jsonb_build_object('ok', true, 'released', true,
                              'reservation_id', v_id, 'quantity', v_qty);
END $$;

COMMENT ON FUNCTION release_reservation(UUID, TEXT) IS 'PRD §7.2 释放预占（幂等）；挂车/取消 → released，TTL 到期 → expired';

-- ---------------------------------------------------------------
-- 3. 确认预占（付款 confirmed 后调用；reserved_count-- / sold_count++）
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION confirm_reservation(p_bill_item_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_id        UUID;
    v_item_type TEXT;
    v_variant   UUID;
    v_qty       INT;
    v_status    TEXT;
    v_table     TEXT;
BEGIN
    SELECT id, item_type, variant_id, quantity, status
      INTO v_id, v_item_type, v_variant, v_qty, v_status
    FROM inventory_reservations
    WHERE bill_item_id = p_bill_item_id AND status IN ('reserved', 'confirmed')
    FOR UPDATE;

    IF v_id IS NULL THEN
        RETURN jsonb_build_object('ok', true, 'confirmed', false, 'reason', 'no_active_reservation');
    END IF;

    IF v_status = 'confirmed' THEN
        RETURN jsonb_build_object('ok', true, 'confirmed', true, 'idempotent', true,
                                  'reservation_id', v_id);
    END IF;

    v_table := billing_variant_table(v_item_type);
    IF v_table IS NOT NULL THEN
        EXECUTE format(
            'UPDATE %I SET reserved_count = GREATEST(0, reserved_count - $1),
                           sold_count = sold_count + $1
             WHERE id = $2', v_table)
            USING v_qty, v_variant;
    END IF;

    UPDATE inventory_reservations SET status = 'confirmed' WHERE id = v_id;

    RETURN jsonb_build_object('ok', true, 'confirmed', true, 'idempotent', false,
                              'reservation_id', v_id, 'quantity', v_qty);
END $$;

COMMENT ON FUNCTION confirm_reservation(UUID) IS 'PRD §7.2/§10.7 付款 confirmed 后把预占转已售（原子，幂等）';

-- ---------------------------------------------------------------
-- 4. 延长预占（PRD §7.2 / §13.2：TTL 到期前若已检测到链上付款 → 延长）
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION extend_reservation(
    p_bill_item_id UUID,
    p_expires_at   TIMESTAMPTZ
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_count INT;
BEGIN
    IF p_expires_at IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'invalid_expires_at');
    END IF;

    UPDATE inventory_reservations
       SET expires_at = GREATEST(COALESCE(expires_at, p_expires_at), p_expires_at)
     WHERE bill_item_id = p_bill_item_id AND status = 'reserved';
    GET DIAGNOSTICS v_count = ROW_COUNT;

    RETURN jsonb_build_object('ok', true, 'extended', v_count > 0);
END $$;

COMMENT ON FUNCTION extend_reservation(UUID, TIMESTAMPTZ) IS 'PRD §13.2 竞态处理：已检测到付款的预占延长，避免 TTL 误释放';

-- ---------------------------------------------------------------
-- 5. 过期回收（定时任务；§7.2 TTL 到期 → released/expired）
--    竞态规则：若该 bill_item 所属支付单已有 detected/confirmed split，
--    则不回收，而是按原 TTL 长度续期（PRD §13.2「TTL 过期但已 detected → 延长预占」）。
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION expire_stale_reservations(p_limit INT DEFAULT 200)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    r           RECORD;
    v_table     TEXT;
    v_paid      BOOLEAN;
    v_released  INT := 0;
    v_extended  INT := 0;
BEGIN
    FOR r IN
        SELECT id, bill_item_id, item_type, variant_id, quantity, expires_at, created_at
        FROM inventory_reservations
        WHERE status = 'reserved'
          AND expires_at IS NOT NULL
          AND expires_at < NOW()
        ORDER BY expires_at
        LIMIT GREATEST(1, COALESCE(p_limit, 200))
        FOR UPDATE SKIP LOCKED
    LOOP
        SELECT EXISTS (
            SELECT 1
            FROM payment_splits ps
            JOIN bill_items bi ON bi.payment_order_id = ps.payment_order_id
            WHERE bi.id = r.bill_item_id
              AND ps.status IN ('detected', 'confirmed')
        ) INTO v_paid;

        IF v_paid THEN
            UPDATE inventory_reservations
               SET expires_at = NOW() + (r.expires_at - r.created_at)
             WHERE id = r.id;
            v_extended := v_extended + 1;
            CONTINUE;
        END IF;

        v_table := billing_variant_table(r.item_type);
        IF v_table IS NOT NULL THEN
            EXECUTE format(
                'UPDATE %I SET reserved_count = GREATEST(0, reserved_count - $1) WHERE id = $2', v_table)
                USING r.quantity, r.variant_id;
        END IF;

        UPDATE inventory_reservations SET status = 'expired' WHERE id = r.id;
        v_released := v_released + 1;
    END LOOP;

    RETURN jsonb_build_object('ok', true, 'released', v_released, 'extended', v_extended);
END $$;

COMMENT ON FUNCTION expire_stale_reservations(INT) IS 'PRD §7.2 TTL 到期回收；已 detected 的预占改为续期（§13.2 竞态）';

-- ---------------------------------------------------------------
-- 6. 挂车（PRD §15 POST /api/bills/:id/hold：释放预占，回 open）
--    只处理「无 detected/confirmed/reorged split」的活跃支付单；
--    已付款的支付单保持不动（走退款流程，不在挂车范围内）。
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION hold_bill(p_bill_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_holdable   UUID[];
    v_kept       INT := 0;
    v_items      UUID[];
    v_released   INT := 0;
    v_item       RECORD;
    v_table      TEXT;
BEGIN
    SELECT COALESCE(array_agg(o.id), '{}') INTO v_holdable
    FROM payment_orders o
    WHERE o.bill_id = p_bill_id
      AND o.status IN ('created', 'awaiting')
      AND NOT EXISTS (
            SELECT 1 FROM payment_splits s
            WHERE s.payment_order_id = o.id
              AND s.status IN ('detected', 'confirmed', 'reorged')
          );

    SELECT COALESCE(array_agg(id), '{}') INTO v_items
    FROM bill_items
    WHERE bill_id = p_bill_id
      AND status = 'checked_out'
      AND (payment_order_id = ANY (v_holdable) OR payment_order_id IS NULL);

    -- 释放这些条目的活跃预占
    FOR v_item IN
        SELECT ir.id, ir.item_type, ir.variant_id, ir.quantity
        FROM inventory_reservations ir
        WHERE ir.bill_item_id = ANY (v_items)
          AND ir.status = 'reserved'
        FOR UPDATE
    LOOP
        v_table := billing_variant_table(v_item.item_type);
        IF v_table IS NOT NULL THEN
            EXECUTE format(
                'UPDATE %I SET reserved_count = GREATEST(0, reserved_count - $1) WHERE id = $2', v_table)
                USING v_item.quantity, v_item.variant_id;
        END IF;
        UPDATE inventory_reservations SET status = 'released' WHERE id = v_item.id;
        v_released := v_released + 1;
    END LOOP;

    -- 条目回车内
    UPDATE bill_items
       SET status = 'active', payment_order_id = NULL
     WHERE id = ANY (v_items);

    -- 作废这些支付单与其 split（锚点不再可付）
    IF array_length(v_holdable, 1) IS NOT NULL THEN
        UPDATE payment_splits
           SET status = 'cancelled'
         WHERE payment_order_id = ANY (v_holdable)
           AND status IN ('created', 'awaiting');

        UPDATE payment_orders
           SET status = 'cancelled'
         WHERE id = ANY (v_holdable);
    END IF;

    -- 是否还有已付款/异常的在途支付单
    SELECT count(*) INTO v_kept
    FROM payment_orders
    WHERE bill_id = p_bill_id
      AND status IN ('created', 'awaiting', 'confirming', 'partially_confirmed');

    IF v_kept = 0 THEN
        UPDATE bills
           SET status = 'open', expires_at = NULL, total_amount = 0
         WHERE id = p_bill_id AND status IN ('checkout', 'confirming', 'partially_paid');
    END IF;

    RETURN jsonb_build_object('ok', true, 'released', v_released,
                              'released_items', COALESCE(array_length(v_items, 1), 0),
                              'remaining_active_orders', v_kept);
END $$;

COMMENT ON FUNCTION hold_bill(UUID) IS 'PRD §15 挂车：释放预占、作废在途支付单与 split、账单回 open（已 detected 的不动）';

-- ---------------------------------------------------------------
-- 7. 权限收口（★ 安全）
--    这些函数会直接改库存计数，属后端内部能力，禁止经 PostgREST 暴露给
--    anon / authenticated（Supabase 默认会给 public schema 新函数授 EXECUTE）。
--    后端使用 SUPABASE_SERVICE_ROLE_KEY 调用，故只放行 service_role。
-- ---------------------------------------------------------------
DO $$
DECLARE
    v_sig   TEXT;
    v_sigs  TEXT[] := ARRAY[
        'billing_variant_table(text)',
        'reserve_inventory(uuid, text, uuid, integer, timestamp with time zone)',
        'release_reservation(uuid, text)',
        'confirm_reservation(uuid)',
        'extend_reservation(uuid, timestamp with time zone)',
        'expire_stale_reservations(integer)',
        'hold_bill(uuid)'
    ];
BEGIN
    FOREACH v_sig IN ARRAY v_sigs LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', v_sig);
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM anon', v_sig);
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM authenticated', v_sig);
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
            EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', v_sig);
        END IF;
    END LOOP;
END $$;
