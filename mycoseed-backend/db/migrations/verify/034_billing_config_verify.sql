-- ============================================
-- 034_billing_config.sql 验证脚本（只读，可重复执行）
-- 用法：在 Supabase SQL Editor 中先执行完 034，再整段执行本脚本
-- 判读：只需关心 status = 'FAIL' 的行；末尾「汇总」给出 FAIL 总数与清单
-- 说明：全部基于系统目录查询；表缺失时不会报错，会如实报 FAIL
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
-- 期望清单（与 034 一一对应）
-- ---------------------------------------------------------------
exp_table(name) AS (VALUES
    ('platform_fee_settings'),
    ('community_fee_settings'),
    ('community_fee_rate_changes'),
    ('token_whitelist'),
    ('community_token_settings'),
    ('user_wallet_bindings'),
    ('chain_confirmation_config'),
    ('chain_scan_checkpoints'),
    ('reorg_checks'),
    ('idempotency_keys'),
    ('payment_events')
),

exp_col(tbl, col) AS (VALUES
    ('platform_fee_settings', 'id'),
    ('platform_fee_settings', 'marketplace_rate_bps'),
    ('platform_fee_settings', 'event_rate_bps'),
    ('platform_fee_settings', 'task_rate_bps'),
    ('platform_fee_settings', 'payout_address'),
    ('platform_fee_settings', 'updated_at'),

    ('community_fee_settings', 'community_id'),
    ('community_fee_settings', 'enabled'),
    ('community_fee_settings', 'marketplace_rate_bps'),
    ('community_fee_settings', 'event_rate_bps'),
    ('community_fee_settings', 'task_rate_bps'),
    ('community_fee_settings', 'payout_address'),
    ('community_fee_settings', 'updated_at'),

    ('community_fee_rate_changes', 'id'),
    ('community_fee_rate_changes', 'community_id'),
    ('community_fee_rate_changes', 'scope'),
    ('community_fee_rate_changes', 'old_rate_bps'),
    ('community_fee_rate_changes', 'new_rate_bps'),
    ('community_fee_rate_changes', 'changed_by'),
    ('community_fee_rate_changes', 'created_at'),

    ('token_whitelist', 'chain_id'),
    ('token_whitelist', 'token_address'),
    ('token_whitelist', 'symbol'),
    ('token_whitelist', 'decimals'),
    ('token_whitelist', 'enabled'),
    ('token_whitelist', 'created_at'),
    ('token_whitelist', 'updated_at'),

    ('community_token_settings', 'community_id'),
    ('community_token_settings', 'chain_id'),
    ('community_token_settings', 'token_address'),
    ('community_token_settings', 'token_symbol'),
    ('community_token_settings', 'decimals'),
    ('community_token_settings', 'updated_at'),

    ('user_wallet_bindings', 'id'),
    ('user_wallet_bindings', 'user_id'),
    ('user_wallet_bindings', 'chain_id'),
    ('user_wallet_bindings', 'payer_address'),
    ('user_wallet_bindings', 'semi_user_id'),
    ('user_wallet_bindings', 'verified'),
    ('user_wallet_bindings', 'bound_at'),
    ('user_wallet_bindings', 'verified_at'),

    ('chain_confirmation_config', 'chain_id'),
    ('chain_confirmation_config', 'small_amount_threshold'),
    ('chain_confirmation_config', 'small_confirmations'),
    ('chain_confirmation_config', 'large_confirmations'),
    ('chain_confirmation_config', 'reorg_recheck_blocks'),
    ('chain_confirmation_config', 'updated_at'),

    ('chain_scan_checkpoints', 'chain_id'),
    ('chain_scan_checkpoints', 'remark_proxy_address'),
    ('chain_scan_checkpoints', 'last_scanned_block'),
    ('chain_scan_checkpoints', 'updated_at'),

    ('reorg_checks', 'chain_id'),
    ('reorg_checks', 'last_rechecked_block'),
    ('reorg_checks', 'updated_at'),

    ('idempotency_keys', 'id'),
    ('idempotency_keys', 'idempotency_key'),
    ('idempotency_keys', 'user_id'),
    ('idempotency_keys', 'endpoint'),
    ('idempotency_keys', 'request_hash'),
    ('idempotency_keys', 'status'),
    ('idempotency_keys', 'response_body'),
    ('idempotency_keys', 'expires_at'),
    ('idempotency_keys', 'created_at'),
    ('idempotency_keys', 'updated_at'),

    ('payment_events', 'id'),
    ('payment_events', 'entity_type'),
    ('payment_events', 'entity_id'),
    ('payment_events', 'event_type'),
    ('payment_events', 'from_status'),
    ('payment_events', 'to_status'),
    ('payment_events', 'actor_type'),
    ('payment_events', 'actor_id'),
    ('payment_events', 'payload'),
    ('payment_events', 'created_at')
),

exp_idx(name) AS (VALUES
    ('idx_cfrc_community_created'),
    ('idx_uwb_address'),
    ('idx_uwb_user'),
    ('idx_idem_expires'),
    ('idx_payment_events_entity')
),

exp_trg(name) AS (VALUES
    ('update_community_fee_settings_updated_at'),
    ('update_token_whitelist_updated_at'),
    ('update_community_token_settings_updated_at'),
    ('update_idempotency_keys_updated_at')
),

-- 约束签名（用于按列集合判断主键/唯一/FK，避免依赖自动生成的约束名）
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
           CASE WHEN pi.indexname IS NULL THEN 'FAIL' ELSE 'PASS' END,
           COALESCE(pi.indexdef, '实际: 索引不存在')
    FROM exp_idx i
    LEFT JOIN pg_indexes pi ON pi.schemaname = 'public' AND pi.indexname = i.name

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

    -- ============ 5. 主键 / 唯一 / 外键 / CHECK 语义 ============
    SELECT '5. 约束与语义', 'platform_fee_settings 主键 = (id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.platform_fee_settings')
                               AND contype = 'p' AND cols = ARRAY['id'])
                THEN 'PASS' ELSE 'FAIL' END,
           '期望：单行配置表'

    UNION ALL
    SELECT '5. 约束与语义', 'platform_fee_settings 费率封顶 CHECK 含 3000（3 个）',
           CASE WHEN (SELECT count(*) FROM cons_sig
                      WHERE conrelid = to_regclass('public.platform_fee_settings')
                        AND contype = 'c' AND def LIKE '%3000%') = 3
                THEN 'PASS' ELSE 'FAIL' END,
           '实际匹配数：' || (SELECT count(*) FROM cons_sig
                             WHERE conrelid = to_regclass('public.platform_fee_settings')
                               AND contype = 'c' AND def LIKE '%3000%')::text || ' / 期望 3'

    UNION ALL
    SELECT '5. 约束与语义', 'community_fee_settings 主键 = (community_id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_fee_settings')
                               AND contype = 'p' AND cols = ARRAY['community_id'])
                THEN 'PASS' ELSE 'FAIL' END,
           '期望：每社区一行'

    UNION ALL
    SELECT '5. 约束与语义', 'community_fee_settings 费率封顶 CHECK 含 2000（3 个）',
           CASE WHEN (SELECT count(*) FROM cons_sig
                      WHERE conrelid = to_regclass('public.community_fee_settings')
                        AND contype = 'c' AND def LIKE '%2000%') = 3
                THEN 'PASS' ELSE 'FAIL' END,
           '实际匹配数：' || (SELECT count(*) FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_fee_settings')
                               AND contype = 'c' AND def LIKE '%2000%')::text || ' / 期望 3（封顶 20%）'

    UNION ALL
    SELECT '5. 约束与语义', 'community_fee_settings FK community_id → communities(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_fee_settings')
                               AND contype = 'f'
                               AND cols = ARRAY['community_id']
                               AND confrelid = to_regclass('public.communities')
                               AND ref_cols = ARRAY['id'])
                THEN 'PASS' ELSE 'FAIL' END,
           'ON DELETE CASCADE'

    UNION ALL
    SELECT '5. 约束与语义', 'community_fee_rate_changes FK changed_by → users(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_fee_rate_changes')
                               AND contype = 'f'
                               AND cols = ARRAY['changed_by']
                               AND confrelid = to_regclass('public.users'))
                THEN 'PASS' ELSE 'FAIL' END,
           '审计日志'

    UNION ALL
    SELECT '5. 约束与语义', 'community_fee_rate_changes scope CHECK 含 marketplace/event/task',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_fee_rate_changes')
                               AND contype = 'c'
                               AND def LIKE '%marketplace%' AND def LIKE '%event%' AND def LIKE '%task%')
                THEN 'PASS' ELSE 'FAIL' END,
           '类目枚举'

    UNION ALL
    SELECT '5. 约束与语义', 'token_whitelist 主键 = (chain_id, token_address)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.token_whitelist')
                               AND contype = 'p' AND cols = ARRAY['chain_id', 'token_address'])
                THEN 'PASS' ELSE 'FAIL' END,
           '多链多代币白名单'

    UNION ALL
    SELECT '5. 约束与语义', 'token_whitelist.decimals CHECK 含 36',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.token_whitelist')
                               AND contype = 'c' AND def LIKE '%decimals%' AND def LIKE '%36%')
                THEN 'PASS' ELSE 'FAIL' END,
           '精度上限校验'

    UNION ALL
    SELECT '5. 约束与语义', 'community_token_settings 主键 = (community_id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.community_token_settings')
                               AND contype = 'p' AND cols = ARRAY['community_id'])
                THEN 'PASS' ELSE 'FAIL' END,
           '每社区单链单代币（本期范围锁定）'

    UNION ALL
    SELECT '5. 约束与语义', 'user_wallet_bindings 唯一 = (user_id, chain_id, payer_address)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.user_wallet_bindings')
                               AND contype = 'u'
                               AND cols = ARRAY['user_id', 'chain_id', 'payer_address'])
                THEN 'PASS' ELSE 'FAIL' END,
           '防同一智能账户重复绑定'

    UNION ALL
    SELECT '5. 约束与语义', 'user_wallet_bindings FK user_id → users(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.user_wallet_bindings')
                               AND contype = 'f'
                               AND cols = ARRAY['user_id']
                               AND confrelid = to_regclass('public.users'))
                THEN 'PASS' ELSE 'FAIL' END,
           '不支持代付，付款人须为买家本人'

    UNION ALL
    SELECT '5. 约束与语义', 'chain_confirmation_config 主键 = (chain_id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.chain_confirmation_config')
                               AND contype = 'p' AND cols = ARRAY['chain_id'])
                THEN 'PASS' ELSE 'FAIL' END,
           '按链配置确认数阈值'

    UNION ALL
    SELECT '5. 约束与语义', 'chain_scan_checkpoints 主键 = (chain_id, remark_proxy_address)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.chain_scan_checkpoints')
                               AND contype = 'p' AND cols = ARRAY['chain_id', 'remark_proxy_address'])
                THEN 'PASS' ELSE 'FAIL' END,
           '扫链进度按链+代理，不按 token'

    UNION ALL
    SELECT '5. 约束与语义', 'reorg_checks 主键 = (chain_id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.reorg_checks')
                               AND contype = 'p' AND cols = ARRAY['chain_id'])
                THEN 'PASS' ELSE 'FAIL' END,
           'reorg 复查进度'

    UNION ALL
    SELECT '5. 约束与语义', 'idempotency_keys 唯一 = (idempotency_key, user_id, endpoint)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.idempotency_keys')
                               AND contype = 'u'
                               AND cols = ARRAY['idempotency_key', 'user_id', 'endpoint'])
                THEN 'PASS' ELSE 'FAIL' END,
           '幂等键必须绑定用户与接口'

    UNION ALL
    SELECT '5. 约束与语义', 'idempotency_keys FK user_id → users(id)',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.idempotency_keys')
                               AND contype = 'f'
                               AND cols = ARRAY['user_id']
                               AND confrelid = to_regclass('public.users'))
                THEN 'PASS' ELSE 'FAIL' END,
           'ON DELETE CASCADE'

    UNION ALL
    SELECT '5. 约束与语义', 'payment_events entity_type CHECK 含 settlement_batch',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_events')
                               AND contype = 'c' AND def LIKE '%settlement_batch%')
                THEN 'PASS' ELSE 'FAIL' END,
           '审计覆盖账单域全部实体'

    UNION ALL
    SELECT '5. 约束与语义', 'payment_events actor_type CHECK 含 system/user/admin',
           CASE WHEN EXISTS (SELECT 1 FROM cons_sig
                             WHERE conrelid = to_regclass('public.payment_events')
                               AND contype = 'c'
                               AND def LIKE '%system%' AND def LIKE '%user%' AND def LIKE '%admin%')
                THEN 'PASS' ELSE 'FAIL' END,
           '区分系统/用户/超管操作'

    UNION ALL

    -- ============ 6. 种子数据 ============
    SELECT '6. 种子数据', 'platform_fee_settings 行数 = 1',
           CASE WHEN pg_temp.safe_count('platform_fee_settings') = 1 THEN 'PASS' ELSE 'FAIL' END,
           '实际行数：' || COALESCE(pg_temp.safe_count('platform_fee_settings')::text, '表不存在')

    UNION ALL
    SELECT '6. 种子数据', 'platform_fee_settings id = 1 存在',
           CASE WHEN pg_temp.safe_count('platform_fee_settings', 'id = 1') = 1 THEN 'PASS' ELSE 'FAIL' END,
           '实际：' || COALESCE(pg_temp.safe_count('platform_fee_settings', 'id = 1')::text, '表不存在')

    UNION ALL
    SELECT '6. 种子数据', 'platform_fee_settings 三费率默认 0',
           CASE WHEN pg_temp.safe_count(
                    'platform_fee_settings',
                    'marketplace_rate_bps = 0 AND event_rate_bps = 0 AND task_rate_bps = 0') = 1
                THEN 'PASS' ELSE 'FAIL' END,
           '当前应全 0（抽成结构预留、暂不启用）'

    UNION ALL
    SELECT '6. 种子数据', 'chain_confirmation_config 含 chain_id = 10',
           CASE WHEN pg_temp.safe_count('chain_confirmation_config', 'chain_id = 10') >= 1
                THEN 'PASS' ELSE 'FAIL' END,
           'Optimism 初始配置（小额 1 / 大额 12 / 复查 64 块）'

    UNION ALL
    SELECT '6. 种子数据', 'chain_confirmation_config chain 10 复查块数 > 0',
           CASE WHEN pg_temp.safe_count(
                    'chain_confirmation_config', 'chain_id = 10 AND reorg_recheck_blocks > 0') = 1
                THEN 'PASS' ELSE 'FAIL' END,
           'reorg 复查依赖该值'

    UNION ALL

    -- ============ 7. 行数概览（INFO，不计入 FAIL） ============
    SELECT '7. 行数概览', 'INFO community_fee_settings',
           'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('community_fee_settings')::text, '表不存在') || ' 行（预期 0，社区尚未配置）'

    UNION ALL
    SELECT '7. 行数概览', 'INFO token_whitelist', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('token_whitelist')::text, '表不存在') || ' 行（预期 0，尚未配置代币）'

    UNION ALL
    SELECT '7. 行数概览', 'INFO community_token_settings', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('community_token_settings')::text, '表不存在') || ' 行（预期 0，尚未配置社区代币）'

    UNION ALL
    SELECT '7. 行数概览', 'INFO user_wallet_bindings', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('user_wallet_bindings')::text, '表不存在') || ' 行（预期 0，SEMI 回跳后才写入）'

    UNION ALL
    SELECT '7. 行数概览', 'INFO payment_events', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('payment_events')::text, '表不存在') || ' 行'

    UNION ALL
    SELECT '7. 行数概览', 'INFO idempotency_keys', 'INFO',
           '当前 ' || COALESCE(pg_temp.safe_count('idempotency_keys')::text, '表不存在') || ' 行'
)

-- ---------------------------------------------------------------
-- 输出：明细 + 汇总
-- ---------------------------------------------------------------
SELECT section, object, status, detail
FROM checks
UNION ALL
SELECT '9. 汇总',
       'FAIL 总数',
       (SELECT count(*) FROM checks WHERE status = 'FAIL')::text,
       COALESCE((SELECT string_agg(object, ' | ' ORDER BY section, object)
                 FROM checks WHERE status = 'FAIL'), '全部通过')
ORDER BY section, object;
