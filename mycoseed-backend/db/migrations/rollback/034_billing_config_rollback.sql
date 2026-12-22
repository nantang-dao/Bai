-- ============================================
-- P0 回滚（1/3）：删除账单配置类表
-- ⚠️ 会丢失费率配置、代币白名单、钱包绑定、对账进度、幂等键与审计事件
-- 执行顺序：036 → 035 → 034
-- ============================================

DROP TABLE IF EXISTS payment_events CASCADE;
DROP TABLE IF EXISTS idempotency_keys CASCADE;
DROP TABLE IF EXISTS reorg_checks CASCADE;
DROP TABLE IF EXISTS chain_scan_checkpoints CASCADE;
DROP TABLE IF EXISTS chain_confirmation_config CASCADE;
DROP TABLE IF EXISTS user_wallet_bindings CASCADE;
DROP TABLE IF EXISTS community_token_settings CASCADE;
DROP TABLE IF EXISTS token_whitelist CASCADE;
DROP TABLE IF EXISTS community_fee_rate_changes CASCADE;
DROP TABLE IF EXISTS community_fee_settings CASCADE;
DROP TABLE IF EXISTS platform_fee_settings CASCADE;
