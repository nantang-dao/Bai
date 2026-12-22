-- ============================================
-- 037_billing_anomaly_queue.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034 → 035 → 036 → 037，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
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
exp_col(tbl, col, want_type) AS (VALUES
    ('payment_anomalies', 'id', 'uuid'),
    ('payment_anomalies', 'entity_type', 'character varying'),
    ('payment_anomalies', 'entity_id', 'uuid'),
    ('payment_anomalies', 'reason', 'character varying'),
    ('payment_anomalies', 'severity', 'character varying'),
    ('payment_anomalies', 'detail', 'jsonb'),
    ('payment_anomalies', 'status', 'character varying'),
    ('payment_anomalies', 'resolved_by', 'uuid'),
    ('payment_anomalies', 'resolved_at', 'timestamp with time zone'),
    ('payment_anomalies', 'resolution_note', 'text'),
    ('payment_anomalies', 'created_at', 'timestamp with time zone'),
    ('payment_anomalies', 'updated_at', 'timestamp with time zone')
),

exp_idx(name, must_be_unique, must_be_partial) AS (VALUES
    ('uq_payment_anomalies_open', true, true),
    ('idx_pa_status_created', false, false),
    ('idx_pa_entity', false, false)
),

exp_def(tbl, col, want_nullable, want_default_like) AS (VALUES
    ('payment_anomalies', 'severity', 'NO', '%warning%'),
    ('payment_anomalies', 'status', 'NO', '%open%'),
    ('payment_anomalies', 'resolution_note', 'NO', '%''''%'),
    ('payment_anomalies', 'created_at', 'NO', '%now()%')
),

checks AS (
    -- ============ 1. 列存在性与类型 ============
    SELECT '1. 列' AS section, c.tbl || '.' || c.col AS object,
           CASE WHEN col.column_name IS NULL THEN 'FAIL'
                WHEN col.data_type <> c.want_type THEN 'FAIL'
                ELSE 'PASS' END AS status,
           COALESCE('类型 ' || col.data_type || '，可空 ' || col.is_nullable, '实际: 列不存在') AS detail
    FROM exp_col c
    LEFT JOIN information_schema.columns col
           ON col.table_schema = 'public' AND col.table_name = c.tbl AND col.column_name = c.col

    UNION ALL

    -- ============ 2. 索引（含「部分唯一」这一关键语义） ============
    SELECT '2. 索引', i.name || CASE WHEN i.must_be_unique THEN '（唯一）' ELSE '' END
           || CASE WHEN i.must_be_partial THEN '（部分）' ELSE '' END,
           CASE WHEN d.indexname IS NULL THEN 'FAIL'
                WHEN i.must_be_unique AND d.indexdef NOT LIKE 'CREATE UNIQUE%' THEN 'FAIL'
                WHEN i.must_be_partial AND d.indexdef NOT LIKE '%WHERE%' THEN 'FAIL'
                ELSE 'PASS' END,
           COALESCE(d.indexdef, '实际: 索引不存在')
    FROM exp_idx i
    LEFT JOIN pg_indexes d ON d.schemaname = 'public' AND d.indexname = i.name

    UNION ALL

    -- ============ 3. NOT NULL 与默认值 ============
    SELECT '3. 默认值/NOT NULL', dd.tbl || '.' || dd.col,
           CASE WHEN col.column_name IS NOT NULL
                     AND col.is_nullable = dd.want_nullable
                     AND col.column_default LIKE dd.want_default_like
                THEN 'PASS' ELSE 'FAIL' END,
           COALESCE('实际 可空=' || col.is_nullable || '，默认=' || COALESCE(col.column_default, 'NULL'),
                    '实际: 列不存在')
    FROM exp_def dd
    LEFT JOIN information_schema.columns col
           ON col.table_schema = 'public' AND col.table_name = dd.tbl AND col.column_name = dd.col

    UNION ALL

    -- ============ 4. 约束与语义 ============
    SELECT '4. 约束与语义', 'reason 覆盖 P1 全部入队原因',
           CASE WHEN EXISTS (
                    SELECT 1 FROM pg_constraint
                    WHERE conrelid = to_regclass('public.payment_anomalies')
                      AND contype = 'c'
                      AND pg_get_constraintdef(oid) LIKE '%reason%'
                      AND pg_get_constraintdef(oid) LIKE '%underpaid%'
                      AND pg_get_constraintdef(oid) LIKE '%overpaid%'
                      AND pg_get_constraintdef(oid) LIKE '%wrong_token%'
                      AND pg_get_constraintdef(oid) LIKE '%duplicate_paid%'
                      AND pg_get_constraintdef(oid) LIKE '%remark_missing%'
                      AND pg_get_constraintdef(oid) LIKE '%payer_mismatch%'
                      AND pg_get_constraintdef(oid) LIKE '%reorged%'
                ) THEN 'PASS' ELSE 'FAIL' END,
           'PRD §10.2/§10.3/§10.6'

    UNION ALL
    SELECT '4. 约束与语义', 'status 枚举 = open/resolved/ignored',
           CASE WHEN EXISTS (
                    SELECT 1 FROM pg_constraint
                    WHERE conrelid = to_regclass('public.payment_anomalies')
                      AND contype = 'c'
                      AND pg_get_constraintdef(oid) LIKE '%status%'
                      AND pg_get_constraintdef(oid) LIKE '%open%'
                      AND pg_get_constraintdef(oid) LIKE '%resolved%'
                      AND pg_get_constraintdef(oid) LIKE '%ignored%'
                ) THEN 'PASS' ELSE 'FAIL' END,
           '待处理/已解决/已忽略'

    UNION ALL
    SELECT '4. 约束与语义', 'FK resolved_by → users(id)',
           CASE WHEN EXISTS (
                    SELECT 1 FROM pg_constraint
                    WHERE conrelid = to_regclass('public.payment_anomalies')
                      AND contype = 'f'
                      AND confrelid = to_regclass('public.users')
                ) THEN 'PASS' ELSE 'FAIL' END,
           '处理人留痕'

    UNION ALL
    SELECT '4. 约束与语义', '触发 update_updated_at_column 的 BEFORE UPDATE 触发器',
           CASE WHEN EXISTS (
                    SELECT 1 FROM pg_trigger
                    WHERE tgrelid = to_regclass('public.payment_anomalies')
                      AND NOT tgisinternal
                      AND tgname = 'update_payment_anomalies_updated_at'
                ) THEN 'PASS' ELSE 'FAIL' END,
           '与 P0 各表风格一致'

    UNION ALL
    SELECT '4. 约束与语义', 'open 异常无重复 (entity_type, entity_id, reason)',
           CASE WHEN COALESCE((
                    SELECT count(*) FROM (
                        SELECT entity_type, entity_id, reason
                        FROM payment_anomalies
                        WHERE status = 'open'
                        GROUP BY entity_type, entity_id, reason
                        HAVING count(*) > 1
                    ) d
                ), 0) = 0 THEN 'PASS' ELSE 'FAIL' END,
           '重复组数：' || COALESCE((
                    SELECT count(*)::text FROM (
                        SELECT entity_type, entity_id, reason
                        FROM payment_anomalies
                        WHERE status = 'open'
                        GROUP BY entity_type, entity_id, reason
                        HAVING count(*) > 1
                    ) d
                ), '表不存在')

    UNION ALL

    -- ============ 5. 行数概览（INFO，不计入 FAIL） ============
    SELECT '5. 行数概览', 'INFO payment_anomalies', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('payment_anomalies')::text, '表不存在')
           || ' 行；其中 open = ' || COALESCE(pg_temp.safe_count('payment_anomalies', 'status = ''open''')::text, '-')
           || '，critical = ' || COALESCE(pg_temp.safe_count('payment_anomalies', 'severity = ''critical''')::text, '-')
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
