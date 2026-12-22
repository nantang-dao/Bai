-- ============================================
-- 038_billing_reservation_functions.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034 → 035 → 036 → 037 → 038，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
-- ============================================

WITH
exp_fn(name, args, want_volatile) AS (VALUES
    ('billing_variant_table', 'text', 'i'),
    ('reserve_inventory', 'uuid, text, uuid, integer, timestamp with time zone', 'v'),
    ('release_reservation', 'uuid, text', 'v'),
    ('confirm_reservation', 'uuid', 'v'),
    ('extend_reservation', 'uuid, timestamp with time zone', 'v'),
    ('expire_stale_reservations', 'integer', 'v'),
    ('hold_bill', 'uuid', 'v')
),

checks AS (
    -- ============ 1. 函数存在性 / 语言 / 返回类型 ============
    SELECT '1. 函数' AS section, f.name || '(' || f.args || ')' AS object,
           CASE WHEN p.oid IS NULL THEN 'FAIL'
                WHEN p.prorettype <> 'jsonb'::regtype AND f.name <> 'billing_variant_table' THEN 'FAIL'
                WHEN f.name = 'billing_variant_table' AND p.prorettype <> 'text'::regtype THEN 'FAIL'
                WHEN p.prolang <> (SELECT oid FROM pg_language WHERE lanname = 'plpgsql')
                     AND f.name <> 'billing_variant_table' THEN 'FAIL'
                ELSE 'PASS' END AS status,
           COALESCE('返回 ' || pg_catalog.format_type(p.prorettype, NULL), '实际: 函数不存在') AS detail
    FROM exp_fn f
    LEFT JOIN pg_proc p ON p.proname = f.name
         AND pg_catalog.pg_get_function_identity_arguments(p.oid) = f.args
         AND p.pronamespace = 'public'::regnamespace

    UNION ALL

    -- ============ 2. 易变性（纯映射函数必须 IMMUTABLE） ============
    SELECT '2. 易变性', f.name,
           CASE WHEN p.oid IS NULL THEN 'FAIL'
                WHEN p.provolatile::text <> f.want_volatile THEN 'FAIL'
                ELSE 'PASS' END,
           COALESCE('provolatile = ' || p.provolatile, '实际: 函数不存在')
    FROM exp_fn f
    LEFT JOIN pg_proc p ON p.proname = f.name
         AND pg_catalog.pg_get_function_identity_arguments(p.oid) = f.args
         AND p.pronamespace = 'public'::regnamespace

    UNION ALL

    -- ============ 3. §7.4 跨类目映射语义 ============
    SELECT '3. §7.4 映射', 'marketplace_listing → listing_variants',
           CASE WHEN billing_variant_table('marketplace_listing') = 'listing_variants'
                THEN 'PASS' ELSE 'FAIL' END,
           COALESCE(billing_variant_table('marketplace_listing'), 'NULL')

    UNION ALL
    SELECT '3. §7.4 映射', 'event_registration → event_ticket_types',
           CASE WHEN billing_variant_table('event_registration') = 'event_ticket_types'
                THEN 'PASS' ELSE 'FAIL' END,
           COALESCE(billing_variant_table('event_registration'), 'NULL')

    UNION ALL
    SELECT '3. §7.4 映射', 'task_escrow → NULL（P7 再定）',
           CASE WHEN billing_variant_table('task_escrow') IS NULL
                THEN 'PASS' ELSE 'FAIL' END,
           COALESCE(billing_variant_table('task_escrow'), 'NULL')

    UNION ALL

    -- ============ 4. 依赖的表/索引存在（函数能跑起来的前提） ============
    SELECT '4. 依赖对象', 'inventory_reservations 部分唯一索引 uq_inventory_reservations_active',
           CASE WHEN EXISTS (
                    SELECT 1 FROM pg_indexes
                    WHERE schemaname = 'public' AND indexname = 'uq_inventory_reservations_active'
                      AND indexdef LIKE '%WHERE%'
                ) THEN 'PASS' ELSE 'FAIL' END,
           'PRD §7.2：释放/过期后同一 bill_item 可再次预占'

    UNION ALL
    SELECT '4. 依赖对象', 'listing_variants.reserved_count / sold_count',
           CASE WHEN EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'listing_variants'
                      AND column_name = 'reserved_count' AND is_nullable = 'NO'
                ) AND EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'listing_variants'
                      AND column_name = 'sold_count' AND is_nullable = 'NO'
                ) THEN 'PASS' ELSE 'FAIL' END,
           '可售量 = stock - reserved_count - sold_count'

    UNION ALL
    SELECT '4. 依赖对象', 'event_ticket_types.reserved_count / sold_count',
           CASE WHEN EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'event_ticket_types'
                      AND column_name = 'reserved_count' AND is_nullable = 'NO'
                ) AND EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'event_ticket_types'
                      AND column_name = 'sold_count' AND is_nullable = 'NO'
                ) THEN 'PASS' ELSE 'FAIL' END,
           '活动名额按 occurrence 独立'

    UNION ALL

    -- ============ 5. 不变式：不超卖（全库自检） ============
    SELECT '5. 不变式', 'listing_variants 无 reserved_count 超 stock',
           CASE WHEN COALESCE((
                    SELECT count(*) FROM listing_variants
                    WHERE stock IS NOT NULL AND reserved_count + sold_count > stock
                ), 0) = 0 THEN 'PASS' ELSE 'FAIL' END,
           '超卖行数：' || COALESCE((
                    SELECT count(*)::text FROM listing_variants
                    WHERE stock IS NOT NULL AND reserved_count + sold_count > stock
                ), '表不存在')

    UNION ALL
    SELECT '5. 不变式', 'event_ticket_types 无 reserved_count 超 stock',
           CASE WHEN COALESCE((
                    SELECT count(*) FROM event_ticket_types
                    WHERE stock IS NOT NULL AND reserved_count + sold_count > stock
                ), 0) = 0 THEN 'PASS' ELSE 'FAIL' END,
           '超卖行数：' || COALESCE((
                    SELECT count(*)::text FROM event_ticket_types
                    WHERE stock IS NOT NULL AND reserved_count + sold_count > stock
                ), '表不存在')

    UNION ALL
    SELECT '5. 不变式', '同一 bill_item 无多条活跃预占',
           CASE WHEN COALESCE((
                    SELECT count(*) FROM (
                        SELECT bill_item_id FROM inventory_reservations
                        WHERE status IN ('reserved', 'confirmed')
                        GROUP BY bill_item_id HAVING count(*) > 1
                    ) d
                ), 0) = 0 THEN 'PASS' ELSE 'FAIL' END,
           '冲突组数：' || COALESCE((
                    SELECT count(*)::text FROM (
                        SELECT bill_item_id FROM inventory_reservations
                        WHERE status IN ('reserved', 'confirmed')
                        GROUP BY bill_item_id HAVING count(*) > 1
                    ) d
                ), '表不存在')

    UNION ALL

    -- ============ 6. 权限收口：anon / authenticated 不得可执行 ============
    SELECT '6. 权限', 'anon 不可执行预占函数',
           CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                CASE WHEN COALESCE((
                        SELECT count(*) FROM pg_proc p
                        WHERE p.pronamespace = 'public'::regnamespace
                          AND p.proname IN ('reserve_inventory', 'release_reservation',
                                            'confirm_reservation', 'extend_reservation',
                                            'expire_stale_reservations', 'hold_bill',
                                            'billing_variant_table')
                          AND has_function_privilege('anon', p.oid, 'EXECUTE')
                     ), 0) = 0 THEN 'PASS' ELSE 'FAIL' END
           ELSE 'PASS' END,
           '库内无 anon 角色时跳过；否则要求 0 个可执行函数'

    UNION ALL
    SELECT '6. 权限', 'authenticated 不可执行预占函数',
           CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                CASE WHEN COALESCE((
                        SELECT count(*) FROM pg_proc p
                        WHERE p.pronamespace = 'public'::regnamespace
                          AND p.proname IN ('reserve_inventory', 'release_reservation',
                                            'confirm_reservation', 'extend_reservation',
                                            'expire_stale_reservations', 'hold_bill',
                                            'billing_variant_table')
                          AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
                     ), 0) = 0 THEN 'PASS' ELSE 'FAIL' END
           ELSE 'PASS' END,
           '预占会直接改库存计数，禁止经 PostgREST 暴露'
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
