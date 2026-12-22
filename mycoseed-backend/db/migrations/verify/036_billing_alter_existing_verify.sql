-- ============================================
-- 036_billing_alter_existing.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034 → 035 → 036，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
-- 重点：既有表加列后的默认值/NOT NULL 是否对存量行生效、外键是否指向账单域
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
-- 期望清单（与 036 一一对应）
-- ---------------------------------------------------------------
exp_col(tbl, col) AS (VALUES
    ('communities', 'payment_mode'),
    ('communities', 'billing_enabled'),
    ('transactions', 'payment_split_id'),
    ('transactions', 'bill_id'),
    ('transactions', 'confirmations'),
    ('transactions', 'block_hash'),
    ('task_info', 'escrow_status'),
    ('task_info', 'escrow_funded_at')
),

exp_idx(name) AS (VALUES
    ('idx_transactions_payment_split_id'),
    ('idx_transactions_bill_id')
),

-- 列定义断言：NOT NULL + 默认值
exp_def(tbl, col, want_nullable, want_default_like) AS (VALUES
    ('communities', 'payment_mode', 'NO', '%direct%'),
    ('communities', 'billing_enabled', 'NO', '%false%'),
    ('transactions', 'confirmations', 'NO', '%0%'),
    ('task_info', 'escrow_status', 'NO', '%none%'),
    ('task_info', 'escrow_funded_at', 'YES', NULL)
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
        pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c
    WHERE c.connamespace = 'public'::regnamespace
),

checks AS (
    -- ============ 1. 列存在性 ============
    SELECT '1. 列' AS section, c.tbl || '.' || c.col AS object,
           CASE WHEN col.column_name IS NULL THEN 'FAIL' ELSE 'PASS' END AS status,
           COALESCE('类型 ' || col.data_type || '，可空 ' || col.is_nullable, '实际: 列不存在') AS detail
    FROM exp_col c
    LEFT JOIN information_schema.columns col
           ON col.table_schema = 'public' AND col.table_name = c.tbl AND col.column_name = c.col

    UNION ALL

    -- ============ 2. 命名索引 ============
    SELECT '2. 索引', i.name,
           CASE WHEN d.indexname IS NULL THEN 'FAIL' ELSE 'PASS' END,
           COALESCE(d.indexdef, '实际: 索引不存在')
    FROM exp_idx i
    LEFT JOIN pg_indexes d ON d.schemaname = 'public' AND d.indexname = i.name

    UNION ALL

    -- ============ 3. NOT NULL 与默认值 ============
    SELECT '3. 默认值/NOT NULL', dd.tbl || '.' || dd.col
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

    -- ============ 4. 约束与语义 ============
    SELECT '4. 约束与语义', 'communities_payment_mode_check 含 direct/escrow_split',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.communities')
                               AND contype = 'c'
                               AND def LIKE '%payment_mode%'
                               AND def LIKE '%direct%' AND def LIKE '%escrow_split%')
                THEN 'PASS' ELSE 'FAIL' END,
           '双模式枚举'

    UNION ALL
    SELECT '4. 约束与语义', 'task_info_escrow_status_check 含 none/funded/released/refunded',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.task_info')
                               AND contype = 'c'
                               AND def LIKE '%escrow_status%'
                               AND def LIKE '%none%' AND def LIKE '%funded%'
                               AND def LIKE '%released%' AND def LIKE '%refunded%')
                THEN 'PASS' ELSE 'FAIL' END,
           'P7 质押状态机（P0 先建列）'

    UNION ALL
    SELECT '4. 约束与语义', 'FK transactions.payment_split_id → payment_splits(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.transactions')
                               AND contype = 'f'
                               AND cols = ARRAY['payment_split_id']
                               AND confrelid = to_regclass('public.payment_splits'))
                THEN 'PASS' ELSE 'FAIL' END,
           '旧转账表接入锚点对账'

    UNION ALL
    SELECT '4. 约束与语义', 'FK transactions.bill_id → bills(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.transactions')
                               AND contype = 'f'
                               AND cols = ARRAY['bill_id']
                               AND confrelid = to_regclass('public.bills'))
                THEN 'PASS' ELSE 'FAIL' END,
           '旧转账表关联账单'

    UNION ALL
    SELECT '4. 约束与语义', 'communities.payment_mode 存量行无 NULL',
           CASE WHEN COALESCE(pg_temp.safe_count('communities', 'payment_mode IS NULL'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           'NULL 行数：' || COALESCE(pg_temp.safe_count('communities', 'payment_mode IS NULL')::text, '表不存在')

    UNION ALL
    SELECT '4. 约束与语义', 'communities.billing_enabled 存量行无 NULL',
           CASE WHEN COALESCE(pg_temp.safe_count('communities', 'billing_enabled IS NULL'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           'NULL 行数：' || COALESCE(pg_temp.safe_count('communities', 'billing_enabled IS NULL')::text, '表不存在')

    UNION ALL
    SELECT '4. 约束与语义', 'task_info.escrow_status 存量行无 NULL',
           CASE WHEN COALESCE(pg_temp.safe_count('task_info', 'escrow_status IS NULL'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           'NULL 行数：' || COALESCE(pg_temp.safe_count('task_info', 'escrow_status IS NULL')::text, '表不存在')

    UNION ALL
    SELECT '4. 约束与语义', 'transactions.confirmations 存量行无 NULL',
           CASE WHEN COALESCE(pg_temp.safe_count('transactions', 'confirmations IS NULL'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           'NULL 行数：' || COALESCE(pg_temp.safe_count('transactions', 'confirmations IS NULL')::text, '表不存在')

    UNION ALL
    SELECT '4. 约束与语义', 'task_info.escrow_status 全部为 none（P7 未启动）',
           CASE WHEN COALESCE(pg_temp.safe_count('task_info', 'escrow_status <> ''none'''), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '非 none 行数：' || COALESCE(pg_temp.safe_count('task_info', 'escrow_status <> ''none''')::text, '表不存在')
           || '（>0 说明已有质押数据，需人工确认）'

    UNION ALL

    -- ============ 5. 行数概览（INFO，不计入 FAIL） ============
    SELECT '5. 行数概览', 'INFO communities', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('communities')::text, '表不存在')
           || ' 行；其中 direct = ' || COALESCE(pg_temp.safe_count('communities', 'payment_mode = ''direct''')::text, '-')
           || '，escrow_split = ' || COALESCE(pg_temp.safe_count('communities', 'payment_mode = ''escrow_split''')::text, '-')
           || '，billing_enabled = true 的有 ' || COALESCE(pg_temp.safe_count('communities', 'billing_enabled')::text, '-') || ' 个'

    UNION ALL
    SELECT '5. 行数概览', 'INFO task_info', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('task_info')::text, '表不存在')
           || ' 行；其中 escrow_status = none 的 ' || COALESCE(pg_temp.safe_count('task_info', 'escrow_status = ''none''')::text, '-') || ' 行'

    UNION ALL
    SELECT '5. 行数概览', 'INFO transactions', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('transactions')::text, '表不存在')
           || ' 行；已关联 payment_split_id 的 ' || COALESCE(pg_temp.safe_count('transactions', 'payment_split_id IS NOT NULL')::text, '-') || ' 行'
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
