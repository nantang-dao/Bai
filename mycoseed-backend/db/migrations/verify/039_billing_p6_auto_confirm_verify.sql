-- ============================================
-- 039_billing_p6_auto_confirm.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034 → … → 039，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
-- 重点：报名凭证付款态列/约束是否生效、免费活动历史报名是否已回填、
--       历史商品/活动是否已补齐默认规格与票种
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
exp_col(tbl, col) AS (VALUES
    ('community_event_participations', 'payment_status'),
    ('community_event_participations', 'paid_at'),
    ('community_event_participations', 'bill_item_id')
),

exp_idx(name) AS (VALUES
    ('idx_cep_bill_item'),
    ('idx_cep_payment_status')
),

exp_def(tbl, col, want_nullable, want_default_like) AS (VALUES
    ('community_event_participations', 'payment_status', 'NO', '%unpaid%'),
    ('community_event_participations', 'paid_at', 'YES', NULL),
    ('community_event_participations', 'bill_item_id', 'YES', NULL)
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
    SELECT '4. 约束与语义', 'cep_payment_status_check 含 unpaid/paid/refunded',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_event_participations')
                               AND contype = 'c'
                               AND def LIKE '%payment_status%'
                               AND def LIKE '%unpaid%' AND def LIKE '%paid%'
                               AND def LIKE '%refunded%')
                THEN 'PASS' ELSE 'FAIL' END,
           '报名凭证付款态枚举'

    UNION ALL
    SELECT '4. 约束与语义', 'FK community_event_participations.bill_item_id → bill_items(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_event_participations')
                               AND contype = 'f'
                               AND cols = ARRAY['bill_item_id']
                               AND confrelid = to_regclass('public.bill_items'))
                THEN 'PASS' ELSE 'FAIL' END,
           '报名凭证可溯源到账单条目'

    UNION ALL
    SELECT '4. 约束与语义', 'payment_status 存量行无 NULL',
           CASE WHEN COALESCE(pg_temp.safe_count('community_event_participations', 'payment_status IS NULL'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           'NULL 行数：' || COALESCE(pg_temp.safe_count('community_event_participations', 'payment_status IS NULL')::text, '表不存在')

    UNION ALL
    SELECT '4. 约束与语义', '免费活动历史报名已回填为 paid',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'community_event_participations p',
                    'p.payment_status = ''unpaid''
                     AND NOT EXISTS (SELECT 1 FROM community_event_occurrences o
                                     JOIN community_event_options opt ON opt.event_id = o.event_id
                                     WHERE o.id = p.occurrence_id AND opt.price > 0)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '剩余应为 0（免费活动）'

    UNION ALL
    SELECT '4. 约束与语义', '商城商品均有规格（listing_variants）',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'community_marketplace_listings l',
                    'NOT EXISTS (SELECT 1 FROM listing_variants v WHERE v.listing_id = l.id)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '缺规格商品数应为 0（否则无法加购结算）'

    UNION ALL
    SELECT '4. 约束与语义', '活动场次均有票种（event_ticket_types）',
           CASE WHEN COALESCE(pg_temp.safe_count(
                    'community_event_occurrences o',
                    'NOT EXISTS (SELECT 1 FROM event_ticket_types t WHERE t.occurrence_id = o.id)'), 0) = 0
                THEN 'PASS' ELSE 'FAIL' END,
           '缺票种场次数应为 0（否则无法加购结算）'

    UNION ALL

    -- ============ 5. 行数概览（INFO，不计入 FAIL） ============
    SELECT '5. 行数概览', 'INFO community_event_participations', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('community_event_participations')::text, '表不存在')
           || ' 行；paid = ' || COALESCE(pg_temp.safe_count('community_event_participations', 'payment_status = ''paid''')::text, '-')
           || '，unpaid = ' || COALESCE(pg_temp.safe_count('community_event_participations', 'payment_status = ''unpaid''')::text, '-')
           || '，已关联 bill_item = ' || COALESCE(pg_temp.safe_count('community_event_participations', 'bill_item_id IS NOT NULL')::text, '-')

    UNION ALL
    SELECT '5. 行数概览', 'INFO listing_variants', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('listing_variants')::text, '表不存在') || ' 行'

    UNION ALL
    SELECT '5. 行数概览', 'INFO event_ticket_types', 'INFO',
           '共 ' || COALESCE(pg_temp.safe_count('event_ticket_types')::text, '表不存在')
           || ' 行；其中由旧选项展开（source_option_id 非空）'
           || COALESCE(pg_temp.safe_count('event_ticket_types', 'source_option_id IS NOT NULL')::text, '-') || ' 行'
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
