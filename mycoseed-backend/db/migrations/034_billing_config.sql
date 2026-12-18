-- ============================================
-- 链上账单 / 收银台系统 P0（1/3）：配置类表
-- 对应 PRD §4 权限、§6 抽成、§8 多代币/地址、§9 数据模型、§10 对账
-- 执行顺序：034 → 035 → 036；回滚见 db/migrations/rollback/
-- ============================================

-- ---------------------------------------------------------------
-- 1. 平台抽成费率（单行配置，后端维护，前端不展示；当前全 0）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS platform_fee_settings (
    id                   SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    marketplace_rate_bps INT NOT NULL DEFAULT 0 CHECK (marketplace_rate_bps BETWEEN 0 AND 3000),
    event_rate_bps       INT NOT NULL DEFAULT 0 CHECK (event_rate_bps BETWEEN 0 AND 3000),
    task_rate_bps        INT NOT NULL DEFAULT 0 CHECK (task_rate_bps BETWEEN 0 AND 3000),
    payout_address       VARCHAR(128) NOT NULL DEFAULT '',
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 保证恒有且仅有 1 行
INSERT INTO platform_fee_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE platform_fee_settings IS '平台抽成费率（单行，后端配置，前端不展示；当前全 0）';
COMMENT ON COLUMN platform_fee_settings.marketplace_rate_bps IS '商城类目平台费率（基点，封顶 3000 = 30%）';
COMMENT ON COLUMN platform_fee_settings.event_rate_bps IS '活动类目平台费率（基点）';
COMMENT ON COLUMN platform_fee_settings.task_rate_bps IS '任务类目平台费率（基点）';
COMMENT ON COLUMN platform_fee_settings.payout_address IS '平台费收款地址（月结提取目标）';

-- ---------------------------------------------------------------
-- 2. 社区抽成费率（仅社区总管理员可改，封顶 20% = 2000 bps）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS community_fee_settings (
    community_id         UUID PRIMARY KEY REFERENCES communities(id) ON DELETE CASCADE,
    enabled              BOOLEAN NOT NULL DEFAULT false,
    marketplace_rate_bps INT NOT NULL DEFAULT 0 CHECK (marketplace_rate_bps BETWEEN 0 AND 2000),
    event_rate_bps       INT NOT NULL DEFAULT 0 CHECK (event_rate_bps BETWEEN 0 AND 2000),
    task_rate_bps        INT NOT NULL DEFAULT 0 CHECK (task_rate_bps BETWEEN 0 AND 2000),
    payout_address       VARCHAR(128) NOT NULL DEFAULT '',
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_community_fee_settings_updated_at ON community_fee_settings;
CREATE TRIGGER update_community_fee_settings_updated_at
    BEFORE UPDATE ON community_fee_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE community_fee_settings IS '社区抽成费率（仅社区总管理员可改，封顶 20%）';
COMMENT ON COLUMN community_fee_settings.enabled IS '社区抽成开关，默认关闭';
COMMENT ON COLUMN community_fee_settings.payout_address IS '社区费收款地址（月结提取目标）';

-- ---------------------------------------------------------------
-- 3. 社区费率变更审计日志（不设修改频率限制，仅留痕）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS community_fee_rate_changes (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    scope        VARCHAR(20) NOT NULL CHECK (scope IN ('marketplace', 'event', 'task')),
    old_rate_bps INT,
    new_rate_bps INT NOT NULL CHECK (new_rate_bps BETWEEN 0 AND 2000),
    changed_by   UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cfrc_community_created
    ON community_fee_rate_changes(community_id, created_at DESC);

COMMENT ON TABLE community_fee_rate_changes IS '社区抽成费率变更审计日志';
COMMENT ON COLUMN community_fee_rate_changes.scope IS '类目：marketplace / event / task';

-- ---------------------------------------------------------------
-- 4. 代币白名单（仅平台超管维护；仅标准 ERC20，禁 fee-on-transfer / rebasing）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS token_whitelist (
    chain_id      BIGINT NOT NULL,
    token_address VARCHAR(128) NOT NULL,
    symbol        VARCHAR(20) NOT NULL DEFAULT '',
    decimals      SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 36),
    enabled       BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (chain_id, token_address)
);

DROP TRIGGER IF EXISTS update_token_whitelist_updated_at ON token_whitelist;
CREATE TRIGGER update_token_whitelist_updated_at
    BEFORE UPDATE ON token_whitelist
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE token_whitelist IS '代币白名单，仅平台超管维护';
COMMENT ON COLUMN token_whitelist.token_address IS 'ERC20 合约地址，入库统一小写';

-- ---------------------------------------------------------------
-- 5. 社区代币配置（★ 本期范围锁定：每社区单链单代币）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS community_token_settings (
    community_id  UUID PRIMARY KEY REFERENCES communities(id) ON DELETE CASCADE,
    chain_id      BIGINT NOT NULL,
    token_address VARCHAR(128) NOT NULL,
    token_symbol  VARCHAR(20) NOT NULL DEFAULT '',
    decimals      SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 36),
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_community_token_settings_updated_at ON community_token_settings;
CREATE TRIGGER update_community_token_settings_updated_at
    BEFORE UPDATE ON community_token_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE community_token_settings IS '社区代币配置：每社区单链单代币（本期范围）';
COMMENT ON COLUMN community_token_settings.token_address IS '必须在 token_whitelist 内（应用层校验）';

-- ---------------------------------------------------------------
-- 6. 智能账户 ↔ 买家映射（SEMI 回跳 payer_address 落库）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_wallet_bindings (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    chain_id      BIGINT NOT NULL,
    payer_address VARCHAR(128) NOT NULL,
    semi_user_id  VARCHAR(128),
    verified      BOOLEAN NOT NULL DEFAULT false,
    bound_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    verified_at   TIMESTAMP WITH TIME ZONE,
    UNIQUE (user_id, chain_id, payer_address)
);

CREATE INDEX IF NOT EXISTS idx_uwb_address ON user_wallet_bindings(chain_id, payer_address);
CREATE INDEX IF NOT EXISTS idx_uwb_user ON user_wallet_bindings(user_id);

COMMENT ON TABLE user_wallet_bindings IS '智能账户地址 ↔ 买家映射（用于 is_payer_match 判定，不支持代付）';
COMMENT ON COLUMN user_wallet_bindings.payer_address IS 'SEMI 智能账户地址，入库统一小写';
COMMENT ON COLUMN user_wallet_bindings.verified IS '是否已通过签名/小额验证';

-- ---------------------------------------------------------------
-- 7. 确认数阈值配置（按链；两态最终性 detected → confirmed）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chain_confirmation_config (
    chain_id               BIGINT PRIMARY KEY,
    small_amount_threshold NUMERIC(30, 0) NOT NULL DEFAULT 0,
    small_confirmations    INT NOT NULL DEFAULT 1 CHECK (small_confirmations >= 0),
    large_confirmations    INT NOT NULL DEFAULT 12 CHECK (large_confirmations >= 0),
    reorg_recheck_blocks   INT NOT NULL DEFAULT 64 CHECK (reorg_recheck_blocks > 0),
    updated_at             TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 初始值（运营可调整）：小额 1 确认，大额 12 确认，复查最近 64 块
INSERT INTO chain_confirmation_config
    (chain_id, small_amount_threshold, small_confirmations, large_confirmations, reorg_recheck_blocks)
VALUES
    (10, 100000000000000000000, 1, 12, 64)
ON CONFLICT (chain_id) DO NOTHING;

COMMENT ON TABLE chain_confirmation_config IS '链上确认数阈值配置（按 chain_id）';
COMMENT ON COLUMN chain_confirmation_config.small_amount_threshold IS '小额阈值（代币最小单位整数）；amount < 阈值 用 small_confirmations';
COMMENT ON COLUMN chain_confirmation_config.reorg_recheck_blocks IS 'reorg 复查最近 N 块';

-- ---------------------------------------------------------------
-- 8. 扫链进度（★ 按链 + remark 代理记录，与 token 无关）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chain_scan_checkpoints (
    chain_id             BIGINT NOT NULL,
    remark_proxy_address VARCHAR(128) NOT NULL,
    last_scanned_block   BIGINT NOT NULL DEFAULT 0,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (chain_id, remark_proxy_address)
);

COMMENT ON TABLE chain_scan_checkpoints IS '定时兜底扫链进度（按 chain_id + remark 代理地址）';

-- ---------------------------------------------------------------
-- 9. reorg 复查进度（扫链只能向前，复查另记）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reorg_checks (
    chain_id             BIGINT PRIMARY KEY,
    last_rechecked_block BIGINT NOT NULL DEFAULT 0,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE reorg_checks IS 'reorg 复查进度：定期比对最近 N 块已记录 tx 的 block_hash';

-- ---------------------------------------------------------------
-- 10. 幂等键（★ 绑定 user + endpoint）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS idempotency_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(200) NOT NULL,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint        VARCHAR(200) NOT NULL,
    request_hash    VARCHAR(128),
    status          VARCHAR(20) NOT NULL DEFAULT 'in_progress'
                    CHECK (status IN ('in_progress', 'completed')),
    response_body   JSONB,
    expires_at      TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (idempotency_key, user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_idem_expires ON idempotency_keys(expires_at);

DROP TRIGGER IF EXISTS update_idempotency_keys_updated_at ON idempotency_keys;
CREATE TRIGGER update_idempotency_keys_updated_at
    BEFORE UPDATE ON idempotency_keys
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE idempotency_keys IS '结算/verify/退款等写接口的幂等键，绑定 user + endpoint';
COMMENT ON COLUMN idempotency_keys.status IS 'in_progress 表示已有同键请求在处理中（加锁依据）';

-- ---------------------------------------------------------------
-- 11. 状态变更审计（对账与人工操作统一留痕）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(30) NOT NULL
                CHECK (entity_type IN ('bill', 'bill_item', 'payment_order', 'payment_split',
                                       'payment_split_transaction', 'refund_order',
                                       'fee_accrual', 'settlement_batch')),
    entity_id   UUID NOT NULL,
    event_type  VARCHAR(50) NOT NULL,
    from_status VARCHAR(30),
    to_status   VARCHAR(30),
    actor_type  VARCHAR(20) NOT NULL DEFAULT 'system'
                CHECK (actor_type IN ('system', 'user', 'admin')),
    actor_id    UUID,
    payload     JSONB,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_events_entity
    ON payment_events(entity_type, entity_id, created_at DESC);

COMMENT ON TABLE payment_events IS '账单域状态变更审计（系统/用户/超管操作统一写入）';
COMMENT ON COLUMN payment_events.event_type IS '如 detected / confirmed / reorged / manual_refund / anomaly_enqueued';
