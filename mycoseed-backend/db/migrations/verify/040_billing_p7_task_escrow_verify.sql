-- ============================================
-- 040_billing_p7_task_escrow.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034 → … → 040，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
-- 重点：task_info 托管明细列、contract_events 表与唯一约束、扫描进度表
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
exp_tbl(tbl) AS (VALUES
    ('contract_events'),
    ('contract_event_checkpoints')
),

exp_col(tbl, col) AS (VALUES
    ('task_info', 'escrow_amount'),
    ('task_info', 'escrow_payment_order_id'),
    ('task_info', 'escrow_released_at'),
    ('task_info', 'escrow_refunded_at'),
    ('contract_events', 'id'),
    ('contract_events', 'chain_id'),
    ('contract_events', 'contract_address'),
    ('contract_events', 'event_name'),
    ('contract_events', 'tx_hash'),
    ('contract_events', 'log_index'),
    ('contract_events', 'block_number'),
    ('contract_events', 'block_hash'),
    ('contract_events', 'order_id'),
    ('contract_events', 'split_id'),
    ('contract_events', 'fee_accrual_id'),
    ('contract_events', 'settlement_batch_id'),
    ('contract_events', 'from_address'),
    ('contract_events', 'to_address'),
    ('contract_events', 'amount'),
    ('contract_events', 'payload'),
    ('contract_events', 'created_at'),
    ('contract_event_checkpoints', 'chain_id'),
    ('contract_event_checkpoints', 'contract_address'),
    ('contract_event_checkpoints', 'last_scanned_block'),
    ('contract_event_checkpoints', 'updated_at')
),

exp_idx(name) AS (VALUES
    ('idx_task_info_escrow_order'),
    ('idx_ce_chain_block'),
    ('idx_ce_order'),
    ('idx_ce_split'),
    ('idx_ce_batch')
),

exp_def(tbl, col, want_nullable, want_default_like) AS (VALUES
    ('task_info', 'escrow_amount', 'YES', NULL),
    ('task_info', 'escrow_payment_order_id', 'YES', NULL),
    ('contract_events', 'event_name', 'NO', NULL),
    ('contract_events', 'tx_hash', 'NO', NULL),
    ('contract_events', 'log_index', 'NO', NULL),
    ('contract_events', 'created_at', 'NO', '%now()%'),
    ('contract_event_checkpoints', 'last_scanned_block', 'NO', '%0%'),
    ('contract_event_checkpoints', 'updated_at', 'NO', '%now()%')
),

cons_sig AS (
    SELECT
        c.conrelid,
        c.contype,
        c.confrelid,
        (SELECT array_agg(a.attname ORDER BY k.ord)
           FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS cols,
        pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c
    WHERE c.connamespace = 'public'::regnamespace
),

checks AS (
    -- ============ 1. 表存在性 ============
    SELECT '1. 表' AS section, t.tbl AS object,
           CASE WHEN to_regclass('public.' || t.tbl) IS NULL THEN 'FAIL' ELSE 'PASS' END AS status,
           COALESCE('实际: ' || to_regclass('public.' || t.tbl)::text, '实际: 表不存在') AS detail
    FROM exp_tbl t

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
    LEFT JOIN pg_indexes d ON d.schemaname = 'public' AND d.indexname = i.name

    UNION ALL

    -- ============ 4. NOT NULL 与默认值 ============
    SELECT '4. 默认值/NOT NULL', dd.tbl || '.' || dd.col
           || ' 可空=' || dd.want_nullable
           || COALESCE('，默认≈' || dd.want_default_like, '，无默认'),
           CASE WHEN col.column_name IS NOT NULL
                     AND col.is_nullable = dd.want_nullable
                     AND (dd.want_default_like IS NULL
                          OR (col.column_default IS NOT NULL
                              AND col.column_default LIKE dd.want_default_like))
                THEN 'PASS' ELSE 'FAIL' END,
           COALESCE('实际 可空=' || col.is_nullable || '，默认=' || COALESCE(col.column_default, 'NULL'),
                    '实际: 列不存在')
    FROM exp_def dd
    LEFT JOIN information_schema.columns col
           ON col.table_schema = 'public' AND col.table_name = dd.tbl AND col.column_name = dd.col

    UNION ALL

    -- ============ 5. 约束与语义 ============
    SELECT '5. 约束与语义', 'contract_events 唯一 (tx_hash, log_index)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.contract_events')
                               AND contype = 'u'
                               AND cols = ARRAY['tx_hash', 'log_index'])
                THEN 'PASS' ELSE 'FAIL' END,
           '合约事件幂等键'

    UNION ALL
    SELECT '5. 约束与语义', 'contract_events.event_name 枚举含 5 类事件',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.contract_events')
                               AND contype = 'c'
                               AND def LIKE '%event_name%'
                               AND def LIKE '%EscrowIn%' AND def LIKE '%Payout%'
                               AND def LIKE '%Refund%' AND def LIKE '%FeeAccrued%'
                               AND def LIKE '%SettlementWithdrawn%')
                THEN 'PASS' ELSE 'FAIL' END,
           'EscrowIn / Payout / Refund / FeeAccrued / SettlementWithdrawn'

    UNION ALL
    SELECT '5. 约束与语义', 'FK contract_events.split_id → payment_splits(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.contract_events')
                               AND contype = 'f'
                               AND cols = ARRAY['split_id']
                               AND confrelid = to_regclass('public.payment_splits'))
                THEN 'PASS' ELSE 'FAIL' END,
           '放款/退款事件可溯源到 split'

    UNION ALL
    SELECT '5. 约束与语义', 'FK contract_events.settlement_batch_id → settlement_batches(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.contract_events')
                               AND contype = 'f'
                               AND cols = ARRAY['settlement_batch_id']
                               AND confrelid = to_regclass('public.settlement_batches'))
                THEN 'PASS' ELSE 'FAIL' END,
           '月结提取事件可溯源到批次'

    UNION ALL
    SELECT '5. 约束与语义', 'FK task_info.escrow_payment_order_id → payment_orders(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.task_info')
                               AND contype = 'f'
                               AND cols = ARRAY['escrow_payment_order_id']
                               AND confrelid = to_regclass('public.payment_orders'))
                THEN 'PASS' ELSE 'FAIL' END,
           '托管入金可溯源到支付单'

    UNION ALL
    SELECT '5. 约束与语义', 'task_info.escrow_status 枚举未被破坏',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.task_info')
                               AND contype = 'c'
                               AND def LIKE '%escrow_status%'
                               AND def LIKE '%funded%' AND def LIKE '%released%'
                               AND def LIKE '%refunded%')
                THEN 'PASS' ELSE 'FAIL' END,
           'none / funded / released / refunded'

    UNION ALL

    -- ============ 6. 行数概览（INFO，不计入 FAIL） ============
    SELECT '6. 行数概览', 'INFO contract_events', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('contract_events')::text, '表不存在') || ' 行'

    UNION ALL
    SELECT '6. 行数概览', 'INFO task_info 托管', 'INFO',
           'escrow_status != none 的赏金池 = '
           || COALESCE(pg_temp.safe_count('task_info', 'escrow_status <> ''none''')::text, '-')
           || '；其中 funded = '
           || COALESCE(pg_temp.safe_count('task_info', 'escrow_status = ''funded''')::text, '-')
)

SELECT section, object, status, detail
FROM checks
UNION ALL
SELECT '99. 汇总',
       'FAIL 总数',
       (SELECT count(*) FROM checks WHERE status = 'FAIL')::text,
       COALESCE((SELECT string_agg(object, ' | ' ORDER BY section, object)
                 FROM checks WHERE status = 'FAIL'), '全部通过')
ORDER BY section, object;
