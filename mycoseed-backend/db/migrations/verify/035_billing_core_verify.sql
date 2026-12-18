-- ============================================
-- 035_billing_core.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034 → 035，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
-- 重点：部分唯一索引的 WHERE 条件、零 UUID 默认值、金额精度、旧数据回填结果
-- ============================================

-- 辅助函数：安全统计行数（表不存在时返回 NULL，不中断脚本）
CREATE OR REPLACE FUNCTION pg_temp.safe_count(tbl text, where_clause text DEFAULT NULL)
RETURNS bigint AS $$
DECLARE n bigint;
BEGIN
    EXECUTE format('SELECT count(*) FROM %I %s', tbl, COALESCE('WHERE ' || where_clause, '')) INTO n;
    RETURN n;
EXCEPTION WHEN undefined_table THEN
    RETURN NULL;
END $$ LANGUAGE plpgsql;

WITH
-- ---------------------------------------------------------------
-- 期望清单（与 035 一一对应）
-- ---------------------------------------------------------------
exp_table(name) AS (VALUES
    ('listing_variants'),
    ('event_ticket_types'),
    ('bills'),
    ('payment_orders'),
    ('bill_items'),
    ('inventory_reservations'),
    ('payment_splits'),
    ('payment_split_transactions'),
    ('refund_orders'),
    ('fee_accruals'),
    ('settlement_batches')
),

exp_col(tbl, col) AS (VALUES
    ('listing_variants', 'id'),
    ('listing_variants', 'listing_id'),
    ('listing_variants', 'name'),
    ('listing_variants', 'price'),
    ('listing_variants', 'stock'),
    ('listing_variants', 'reserved_count'),
    ('listing_variants', 'sold_count'),
    ('listing_variants', 'is_default'),
    ('listing_variants', 'created_at'),
    ('listing_variants', 'updated_at'),

    ('event_ticket_types', 'id'),
    ('event_ticket_types', 'occurrence_id'),
    ('event_ticket_types', 'name'),
    ('event_ticket_types', 'price'),
    ('event_ticket_types', 'stock'),
    ('event_ticket_types', 'reserved_count'),
    ('event_ticket_types', 'sold_count'),
    ('event_ticket_types', 'source_option_id'),
    ('event_ticket_types', 'created_at'),
    ('event_ticket_types', 'updated_at'),

    ('bills', 'id'),
    ('bills', 'community_id'),
    ('bills', 'buyer_id'),
    ('bills', 'payment_mode_snapshot'),
    ('bills', 'chain_id'),
    ('bills', 'token_address'),
    ('bills', 'decimals'),
    ('bills', 'status'),
    ('bills', 'total_amount'),
    ('bills', 'currency'),
    ('bills', 'expires_at'),
    ('bills', 'created_at'),
    ('bills', 'updated_at'),

    ('payment_orders', 'id'),
    ('payment_orders', 'bill_id'),
    ('payment_orders', 'buyer_id'),
    ('payment_orders', 'payee_user_id'),
    ('payment_orders', 'payee_address'),
    ('payment_orders', 'scope'),
    ('payment_orders', 'bearer'),
    ('payment_orders', 'chain_id'),
    ('payment_orders', 'token_address'),
    ('payment_orders', 'decimals'),
    ('payment_orders', 'amount'),
    ('payment_orders', 'fee_snapshot'),
    ('payment_orders', 'status'),
    ('payment_orders', 'expires_at'),
    ('payment_orders', 'created_at'),
    ('payment_orders', 'updated_at'),

    ('bill_items', 'id'),
    ('bill_items', 'bill_id'),
    ('bill_items', 'item_type'),
    ('bill_items', 'ref_id'),
    ('bill_items', 'variant_id'),
    ('bill_items', 'community_id'),
    ('bill_items', 'seller_id'),
    ('bill_items', 'title_snapshot'),
    ('bill_items', 'unit_price'),
    ('bill_items', 'quantity'),
    ('bill_items', 'amount'),
    ('bill_items', 'validity'),
    ('bill_items', 'validity_checked_at'),
    ('bill_items', 'snapshot'),
    ('bill_items', 'payment_order_id'),
    ('bill_items', 'status'),
    ('bill_items', 'fulfillment_status'),
    ('bill_items', 'created_at'),
    ('bill_items', 'updated_at'),

    ('inventory_reservations', 'id'),
    ('inventory_reservations', 'item_type'),
    ('inventory_reservations', 'ref_id'),
    ('inventory_reservations', 'variant_id'),
    ('inventory_reservations', 'bill_item_id'),
    ('inventory_reservations', 'quantity'),
    ('inventory_reservations', 'status'),
    ('inventory_reservations', 'expires_at'),
    ('inventory_reservations', 'created_at'),
    ('inventory_reservations', 'updated_at'),

    ('payment_splits', 'id'),
    ('payment_splits', 'payment_order_id'),
    ('payment_splits', 'role'),
    ('payment_splits', 'to_address'),
    ('payment_splits', 'amount'),
    ('payment_splits', 'chain_id'),
    ('payment_splits', 'token_address'),
    ('payment_splits', 'decimals'),
    ('payment_splits', 'status'),
    ('payment_splits', 'tx_hash'),
    ('payment_splits', 'sender_address'),
    ('payment_splits', 'is_payer_match'),
    ('payment_splits', 'block_number'),
    ('payment_splits', 'confirmations'),
    ('payment_splits', 'confirmed_at'),
    ('payment_splits', 'paid_amount_wei'),
    ('payment_splits', 'remaining_amount_wei'),
    ('payment_splits', 'created_at'),
    ('payment_splits', 'updated_at'),

    ('payment_split_transactions', 'id'),
    ('payment_split_transactions', 'payment_split_id'),
    ('payment_split_transactions', 'tx_hash'),
    ('payment_split_transactions', 'log_index'),
    ('payment_split_transactions', 'from_address'),
    ('payment_split_transactions', 'to_address'),
    ('payment_split_transactions', 'amount_wei'),
    ('payment_split_transactions', 'block_number'),
    ('payment_split_transactions', 'block_hash'),
    ('payment_split_transactions', 'confirmations'),
    ('payment_split_transactions', 'status'),
    ('payment_split_transactions', 'created_at'),
    ('payment_split_transactions', 'updated_at'),

    ('refund_orders', 'id'),
    ('refund_orders', 'bill_id'),
    ('refund_orders', 'payment_order_id'),
    ('refund_orders', 'split_id'),
    ('refund_orders', 'amount'),
    ('refund_orders', 'reason'),
    ('refund_orders', 'status'),
    ('refund_orders', 'refund_tx_hash'),
    ('refund_orders', 'refund_split_id'),
    ('refund_orders', 'operator'),
    ('refund_orders', 'evidence'),
    ('refund_orders', 'created_at'),
    ('refund_orders', 'updated_at'),

    ('fee_accruals', 'id'),
    ('fee_accruals', 'payment_order_id'),
    ('fee_accruals', 'kind'),
    ('fee_accruals', 'reversal_of'),
    ('fee_accruals', 'scope'),
    ('fee_accruals', 'fee_type'),
    ('fee_accruals', 'bearer'),
    ('fee_accruals', 'payout_address'),
    ('fee_accruals', 'chain_id'),
    ('fee_accruals', 'token_address'),
    ('fee_accruals', 'amount'),
    ('fee_accruals', 'status'),
    ('fee_accruals', 'settlement_batch_id'),
    ('fee_accruals', 'created_at'),
    ('fee_accruals', 'updated_at'),

    ('settlement_batches', 'id'),
    ('settlement_batches', 'period'),
    ('settlement_batches', 'chain_id'),
    ('settlement_batches', 'token_address'),
    ('settlement_batches', 'payout_address'),
    ('settlement_batches', 'total_amount'),
    ('settlement_batches', 'status'),
    ('settlement_batches', 'tx_hash'),
    ('settlement_batches', 'settled_at'),
    ('settlement_batches', 'created_at'),
    ('settlement_batches', 'updated_at')
),

exp_idx(name) AS (VALUES
    ('idx_lv_listing'), ('uq_lv_default'),
    ('idx_ett_occurrence'), ('uq_ett_source_option'),
    ('idx_bills_buyer'), ('idx_bills_community_created'), ('idx_bills_expires'),
    ('uq_payment_orders_active_group'), ('idx_po_bill'), ('idx_po_status'),
    ('idx_bi_bill'), ('idx_bi_order'), ('idx_bi_seller'),
    ('uq_inventory_reservations_active'), ('idx_ir_variant'), ('idx_ir_expires'),
    ('uq_payment_splits_tx_hash'), ('idx_ps_order'), ('idx_ps_status'),
    ('idx_pst_split'), ('idx_pst_block'),
    ('idx_ro_bill'), ('idx_ro_order'),
    ('idx_fa_order'), ('idx_fa_settle'),
    ('idx_sb_status')
),

exp_trg(name) AS (VALUES
    ('update_listing_variants_updated_at'),
    ('update_event_ticket_types_updated_at'),
    ('update_bills_updated_at'),
    ('update_payment_orders_updated_at'),
    ('update_bill_items_updated_at'),
    ('update_inventory_reservations_updated_at'),
    ('update_payment_splits_updated_at'),
    ('update_payment_split_transactions_updated_at'),
    ('update_refund_orders_updated_at'),
    ('update_fee_accruals_updated_at'),
    ('update_settlement_batches_updated_at')
),

-- 金额字段必须为 NUMERIC(30,0) 代币最小单位整数
exp_money(tbl, col) AS (VALUES
    ('listing_variants', 'price'),
    ('event_ticket_types', 'price'),
    ('bills', 'total_amount'),
    ('payment_orders', 'amount'),
    ('bill_items', 'unit_price'),
    ('bill_items', 'amount'),
    ('payment_splits', 'amount'),
    ('payment_splits', 'paid_amount_wei'),
    ('payment_splits', 'remaining_amount_wei'),
    ('payment_split_transactions', 'amount_wei'),
    ('refund_orders', 'amount'),
    ('fee_accruals', 'amount'),
    ('settlement_batches', 'total_amount')
),

-- 约束签名（按列集合判断，不依赖自动生成的约束名）
cons_sig AS (
    SELECT
        c.conrelid,
        c.contype,
        c.confrelid,
        (SELECT array_agg(a.attname ORDER BY k.ord)
           FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS cols,
        (SELECT array_agg(a.attname ORDER BY k.ord)
           FROM unnest(c.confkey) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.attnum) AS ref_cols,
        pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c
    WHERE c.connamespace = 'public'::regnamespace
),

-- 索引定义（用于校验部分唯一索引的 WHERE 条件）
idx_def AS (
    SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'
),

checks AS (
    -- ============ 1. 表存在性 ============
    SELECT '1. 表' AS section, e.name AS object,
           CASE WHEN t.table_name IS NULL THEN 'FAIL' ELSE 'PASS' END AS status,
           COALESCE('实际: ' || t.table_type, '实际: 表不存在') AS detail
    FROM exp_table e
    LEFT JOIN information_schema.tables t
           ON t.table_schema = 'public' AND t.table_name = e.name AND t.table_type = 'BASE TABLE'

    UNION ALL

    -- ============ 2. 列存在性 ============
    SELECT '2. 列', c.tbl || '.' || c.col,
           CASE WHEN col.column_name IS NULL THEN 'FAIL' ELSE 'PASS' END,
           COALESCE('类型 ' || col.data_type || '，可空 ' || col.is_nullable, '实际: 列不存在')
    FROM exp_col c
    LEFT JOIN information_schema.columns col
           ON col.table_schema = 'public' AND col.table_name = c.tbl AND col.column_name = c.col

    UNION ALL

    -- ============ 3. 命名索引 ============
    SELECT '3. 索引', i.name,
           CASE WHEN d.indexname IS NULL THEN 'FAIL' ELSE 'PASS' END,
           COALESCE(d.indexdef, '实际: 索引不存在')
    FROM exp_idx i
    LEFT JOIN idx_def d ON d.indexname = i.name

    UNION ALL

    -- ============ 4. 触发器 ============
    SELECT '4. 触发器', g.name,
           CASE WHEN EXISTS (
                    SELECT 1 FROM information_schema.triggers trg
                    WHERE trg.trigger_schema = 'public' AND trg.trigger_name = g.name
                ) THEN 'PASS' ELSE 'FAIL' END,
           COALESCE((SELECT '表 ' || trg.event_object_table FROM information_schema.triggers trg
                     WHERE trg.trigger_schema = 'public' AND trg.trigger_name = g.name LIMIT 1),
                    '实际: 触发器不存在')
    FROM exp_trg g

    UNION ALL

    -- ============ 5. 金额精度 NUMERIC(30,0) ============
    SELECT '5. 金额精度', m.tbl || '.' || m.col || ' = NUMERIC(30,0)',
           CASE WHEN col.column_name IS NOT NULL
                     AND col.data_type = 'numeric'
                     AND col.numeric_precision = 30
                     AND col.numeric_scale = 0
                THEN 'PASS' ELSE 'FAIL' END,
           COALESCE('实际 ' || col.data_type || '(' || col.numeric_precision || ',' || col.numeric_scale || ')',
                    '实际: 列不存在')
    FROM exp_money m
    LEFT JOIN information_schema.columns col
           ON col.table_schema = 'public' AND col.table_name = m.tbl AND col.column_name = m.col

    UNION ALL

    -- ============ 6. 部分唯一索引的 WHERE 条件（最关键） ============
    SELECT '6. 部分唯一索引', 'uq_inventory_reservations_active 含 WHERE reserved/confirmed',
           CASE WHEN EXISTS (SELECT 1 FROM idx_def WHERE indexname = 'uq_inventory_reservations_active'
                             AND indexdef LIKE '%WHERE%'
                             AND indexdef LIKE '%reserved%' AND indexdef LIKE '%confirmed%')
                THEN 'PASS' ELSE 'FAIL' END,
           '修复「释放后无法再预占」的关键；缺 WHERE 会导致挂车后无法二次结算'

    UNION ALL
    SELECT '6. 部分唯一索引', 'uq_payment_orders_active_group 含 WHERE 4 个活跃态',
           CASE WHEN EXISTS (SELECT 1 FROM idx_def WHERE indexname = 'uq_payment_orders_active_group'
                             AND indexdef LIKE '%WHERE%'
                             AND indexdef LIKE '%created%' AND indexdef LIKE '%awaiting%'
                             AND indexdef LIKE '%confirming%' AND indexdef LIKE '%partially_confirmed%')
                THEN 'PASS' ELSE 'FAIL' END,
           '保证结算幂等'

    UNION ALL
    SELECT '6. 部分唯一索引', 'uq_payment_orders_active_group 对 payee_user_id 做了 COALESCE',
           CASE WHEN EXISTS (SELECT 1 FROM idx_def WHERE indexname = 'uq_payment_orders_active_group'
                             AND indexdef LIKE '%COALESCE%')
                THEN 'PASS' ELSE 'FAIL' END,
           'payee_user_id 可为 NULL；不 COALESCE 则 NULL 不参与去重，会重复建支付单'

    UNION ALL
    SELECT '6. 部分唯一索引', 'uq_payment_splits_tx_hash 含 WHERE tx_hash IS NOT NULL',
           CASE WHEN EXISTS (SELECT 1 FROM idx_def WHERE indexname = 'uq_payment_splits_tx_hash'
                             AND indexdef LIKE '%tx_hash IS NOT NULL%')
                THEN 'PASS' ELSE 'FAIL' END,
           '一笔链上 tx 只归属一个 split，防重复入账'

    UNION ALL
    SELECT '6. 部分唯一索引', 'uq_lv_default 含 WHERE is_default',
           CASE WHEN EXISTS (SELECT 1 FROM idx_def WHERE indexname = 'uq_lv_default'
                             AND indexdef LIKE '%is_default%')
                THEN 'PASS' ELSE 'FAIL' END,
           '每个商品至多 1 个默认规格'

    UNION ALL
    SELECT '6. 部分唯一索引', 'uq_ett_source_option 含 WHERE source_option_id IS NOT NULL',
           CASE WHEN EXISTS (SELECT 1 FROM idx_def WHERE indexname = 'uq_ett_source_option'
                             AND indexdef LIKE '%source_option_id IS NOT NULL%')
                THEN 'PASS' ELSE 'FAIL' END,
           '旧数据回填幂等依据'

    UNION ALL

    -- ============ 7. 约束与语义 ============
    SELECT '7. 约束与语义', 'bill_items.variant_id 默认零 UUID',
           CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                             WHERE table_schema = 'public' AND table_name = 'bill_items'
                               AND column_name = 'variant_id'
                               AND column_default LIKE '%00000000-0000-0000-0000-000000000000%')
                THEN 'PASS' ELSE 'FAIL' END,
           'UUID 类型不能写 0；零 UUID 即 PRD §7.4 的 0'

    UNION ALL
    SELECT '7. 约束与语义', 'bill_items.variant_id NOT NULL',
           CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                             WHERE table_schema = 'public' AND table_name = 'bill_items'
                               AND column_name = 'variant_id' AND is_nullable = 'NO')
                THEN 'PASS' ELSE 'FAIL' END,
           '避免 NULL 不参与唯一约束'

    UNION ALL
    SELECT '7. 约束与语义', 'bill_items 唯一 = (bill_id, item_type, ref_id, variant_id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.bill_items')
                               AND contype = 'u'
                               AND cols = ARRAY['bill_id', 'item_type', 'ref_id', 'variant_id'])
                THEN 'PASS' ELSE 'FAIL' END,
           '同一条目重复加购应合并数量'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_split_transactions 唯一 = (tx_hash, log_index)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_split_transactions')
                               AND contype = 'u'
                               AND cols = ARRAY['tx_hash', 'log_index'])
                THEN 'PASS' ELSE 'FAIL' END,
           '同一 tx 多 Transfer 可并存，天然幂等'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_splits.role CHECK = escrow_in/payout/refund',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_splits')
                               AND contype = 'c'
                               AND def LIKE '%escrow_in%' AND def LIKE '%payout%' AND def LIKE '%refund%')
                THEN 'PASS' ELSE 'FAIL' END,
           'P0 冻结枚举'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_splits.role 不含 platform_fee / community_fee',
           CASE WHEN NOT EXISTS (SELECT 1 FROM cons_sig
                                 WHERE conrelid = to_regclass('public.payment_splits')
                                   AND contype = 'c'
                                   AND (def LIKE '%platform_fee%' OR def LIKE '%community_fee%'))
                THEN 'PASS' ELSE 'FAIL' END,
           '费用不是 split，只走 fee_accruals'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_splits 不存在 finality_status 列',
           CASE WHEN NOT EXISTS (SELECT 1 FROM information_schema.columns
                                 WHERE table_schema = 'public' AND table_name = 'payment_splits'
                                   AND column_name = 'finality_status')
                THEN 'PASS' ELSE 'FAIL' END,
           '已合并为单一 status 字段'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_splits.status CHECK 含 detected/confirmed/reorged',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_splits')
                               AND contype = 'c'
                               AND def LIKE '%detected%' AND def LIKE '%confirmed%' AND def LIKE '%reorged%')
                THEN 'PASS' ELSE 'FAIL' END,
           '两态最终性 + reorg'

    UNION ALL
    SELECT '7. 约束与语义', 'bills.status CHECK 含 confirming',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.bills')
                               AND contype = 'c' AND def LIKE '%confirming%')
                THEN 'PASS' ELSE 'FAIL' END,
           '前端需区分「没付」与「已付待确认」'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_orders.status CHECK 含 confirming 与 partially_confirmed',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_orders')
                               AND contype = 'c'
                               AND def LIKE '%confirming%' AND def LIKE '%partially_confirmed%')
                THEN 'PASS' ELSE 'FAIL' END,
           '多 split 部分确认中间态'

    UNION ALL
    SELECT '7. 约束与语义', 'inventory_reservations.status CHECK 含 4 态',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.inventory_reservations')
                               AND contype = 'c'
                               AND def LIKE '%reserved%' AND def LIKE '%confirmed%'
                               AND def LIKE '%released%' AND def LIKE '%expired%')
                THEN 'PASS' ELSE 'FAIL' END,
           'reserved/confirmed/released/expired'

    UNION ALL
    SELECT '7. 约束与语义', 'fee_accruals.fee_type CHECK 含 platform/community',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.fee_accruals')
                               AND contype = 'c'
                               AND def LIKE '%platform%' AND def LIKE '%community%')
                THEN 'PASS' ELSE 'FAIL' END,
           'P0 补充：区分平台费与社区费'

    UNION ALL
    SELECT '7. 约束与语义', 'fee_accruals.kind CHECK 含 accrual/reversal',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.fee_accruals')
                               AND contype = 'c'
                               AND def LIKE '%accrual%' AND def LIKE '%reversal%')
                THEN 'PASS' ELSE 'FAIL' END,
           '退款冲销凭证'

    UNION ALL
    SELECT '7. 约束与语义', 'settlement_batches 唯一 = (period, chain_id, token_address, payout_address)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.settlement_batches')
                               AND contype = 'u'
                               AND cols = ARRAY['period', 'chain_id', 'token_address', 'payout_address'])
                THEN 'PASS' ELSE 'FAIL' END,
           '月结分组键'

    UNION ALL
    SELECT '7. 约束与语义', 'fee_accruals FK settlement_batch_id → settlement_batches(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.fee_accruals')
                               AND contype = 'f'
                               AND cols = ARRAY['settlement_batch_id']
                               AND confrelid = to_regclass('public.settlement_batches'))
                THEN 'PASS' ELSE 'FAIL' END,
           '表创建顺序所致，由 DO 块追加'

    UNION ALL
    SELECT '7. 约束与语义', 'inventory_reservations FK bill_item_id → bill_items(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.inventory_reservations')
                               AND contype = 'f'
                               AND cols = ARRAY['bill_item_id']
                               AND confrelid = to_regclass('public.bill_items'))
                THEN 'PASS' ELSE 'FAIL' END,
           'ON DELETE CASCADE'

    UNION ALL
    SELECT '7. 约束与语义', 'payment_splits FK payment_order_id → payment_orders(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_splits')
                               AND contype = 'f'
                               AND cols = ARRAY['payment_order_id']
                               AND confrelid = to_regclass('public.payment_orders'))
                THEN 'PASS' ELSE 'FAIL' END,
           '三层结构：order → split'

    UNION ALL

    -- ============ 8. 旧数据回填结果 ============
    SELECT '8. 回填结果', '每个旧商品都有默认规格（缺失数应为 0）',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'community_marketplace_listings',
                    'NOT EXISTS (SELECT 1 FROM listing_variants v
                                 WHERE v.listing_id = community_marketplace_listings.id AND v.is_default)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '实际缺失：' || COALESCE(pg_temp.safe_count(
                    'community_marketplace_listings',
                    'NOT EXISTS (SELECT 1 FROM listing_variants v
                                 WHERE v.listing_id = community_marketplace_listings.id AND v.is_default)')::text, '表不存在')

    UNION ALL
    SELECT '8. 回填结果', '默认规格 stock = 1（PRD §16.11）',
           CASE WHEN COALESCE(pg_temp.safe_count('listing_variants', 'is_default AND stock <> 1'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '不符行数：' || COALESCE(pg_temp.safe_count('listing_variants', 'is_default AND stock <> 1')::text, '表不存在')

    UNION ALL
    SELECT '8. 回填结果', '默认规格价格已按 decimals 换算（标价 > 0 的变体价应 > 0）',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'listing_variants',
                    'is_default AND price = 0
                     AND EXISTS (SELECT 1 FROM community_marketplace_listings l
                                 WHERE l.id = listing_variants.listing_id AND l.price > 0)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '异常行数：' || COALESCE(pg_temp.safe_count(
                    'listing_variants',
                    'is_default AND price = 0
                     AND EXISTS (SELECT 1 FROM community_marketplace_listings l
                                 WHERE l.id = listing_variants.listing_id AND l.price > 0)')::text, '表不存在')
           || '（>0 说明 decimals 换算异常，需检查社区代币配置）'

    UNION ALL
    SELECT '8. 回填结果', '每个场次都有票种（缺失数应为 0）',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'community_event_occurrences',
                    'NOT EXISTS (SELECT 1 FROM event_ticket_types t
                                 WHERE t.occurrence_id = community_event_occurrences.id)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '实际缺失：' || COALESCE(pg_temp.safe_count(
                    'community_event_occurrences',
                    'NOT EXISTS (SELECT 1 FROM event_ticket_types t
                                 WHERE t.occurrence_id = community_event_occurrences.id)')::text, '表不存在')

    UNION ALL
    SELECT '8. 回填结果', '子选项展开的票种价格已换算（选项价 > 0 的票种价应 > 0）',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'event_ticket_types',
                    'source_option_id IS NOT NULL AND price = 0
                     AND EXISTS (SELECT 1 FROM community_event_options o
                                 WHERE o.id = event_ticket_types.source_option_id AND o.price > 0)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '异常行数：' || COALESCE(pg_temp.safe_count(
                    'event_ticket_types',
                    'source_option_id IS NOT NULL AND price = 0
                     AND EXISTS (SELECT 1 FROM community_event_options o
                                 WHERE o.id = event_ticket_types.source_option_id AND o.price > 0)')::text, '表不存在')

    UNION ALL
    SELECT '8. 回填结果', '每个场次的 source_option_id 不重复',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'event_ticket_types',
                    'source_option_id IS NOT NULL
                     AND EXISTS (SELECT 1 FROM event_ticket_types t2
                                 WHERE t2.occurrence_id = event_ticket_types.occurrence_id
                                   AND t2.source_option_id = event_ticket_types.source_option_id
                                   AND t2.id <> event_ticket_types.id)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '重复行数：' || COALESCE(pg_temp.safe_count(
                    'event_ticket_types',
                    'source_option_id IS NOT NULL
                     AND EXISTS (SELECT 1 FROM event_ticket_types t2
                                 WHERE t2.occurrence_id = event_ticket_types.occurrence_id
                                   AND t2.source_option_id = event_ticket_types.source_option_id
                                   AND t2.id <> event_ticket_types.id)')::text, '表不存在')

    UNION ALL

    -- ============ 9. 行数概览（INFO，不计入 FAIL） ============
    SELECT '9. 行数概览', 'INFO listing_variants', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('listing_variants')::text, '表不存在') || ' 行（回填生成，无规格商品各 1 行）'

    UNION ALL
    SELECT '9. 行数概览', 'INFO event_ticket_types', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('event_ticket_types')::text, '表不存在') || ' 行'

    UNION ALL
    SELECT '9. 行数概览', 'INFO bills', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('bills')::text, '表不存在') || ' 行（预期 0，P3 起才有数据）'

    UNION ALL
    SELECT '9. 行数概览', 'INFO payment_orders', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('payment_orders')::text, '表不存在') || ' 行（预期 0）'

    UNION ALL
    SELECT '9. 行数概览', 'INFO payment_splits', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('payment_splits')::text, '表不存在') || ' 行（预期 0）'
)

-- ---------------------------------------------------------------
-- 输出：明细 + 汇总
-- ---------------------------------------------------------------
SELECT section, object, status, detail
FROM checks
UNION ALL
SELECT '99. 汇总',
       'FAIL 总数',
       (SELECT count(*) FROM checks WHERE status = 'FAIL')::text,
       COALESCE((SELECT string_agg(object, ' | ' ORDER BY section, object)
                 FROM checks WHERE status = 'FAIL'), '全部通过')
ORDER BY section, object;
