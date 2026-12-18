-- ============================================
-- 链上账单 / 收银台系统 P1（1/1）：异常队列
-- 对应 PRD §10.2 / §10.3 / §10.6 异常队列、§15 GET /api/admin/anomalies、§18.9-§18.11
-- 说明：P0（034~036）建表时遗漏了异常队列表，P1 对账引擎需要落库，故补此迁移
-- 执行顺序：034 → 035 → 036 → 037；回滚见 db/migrations/rollback/
-- ============================================

CREATE TABLE IF NOT EXISTS payment_anomalies (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type     VARCHAR(30) NOT NULL
                    CHECK (entity_type IN ('payment_split', 'payment_split_transaction',
                                           'payment_order', 'bill', 'refund_order')),
    entity_id       UUID NOT NULL,
    reason          VARCHAR(40) NOT NULL
                    CHECK (reason IN ('underpaid', 'overpaid', 'wrong_token', 'duplicate_paid',
                                      'suspicious', 'remark_missing', 'tx_failed',
                                      'payer_mismatch', 'payer_unbound', 'reorged',
                                      'needs_refund', 'settlement_mismatch',
                                      'reconciliation_mismatch')),
    severity        VARCHAR(10) NOT NULL DEFAULT 'warning'
                    CHECK (severity IN ('info', 'warning', 'critical')),
    detail          JSONB,
    status          VARCHAR(20) NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'resolved', 'ignored')),
    resolved_by     UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at     TIMESTAMP WITH TIME ZONE,
    resolution_note TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 同一实体 + 同一原因同时只保留一条待处理异常，保证重复对账幂等（不会刷屏）
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_anomalies_open
    ON payment_anomalies(entity_type, entity_id, reason) WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_pa_status_created ON payment_anomalies(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pa_entity ON payment_anomalies(entity_type, entity_id);

DROP TRIGGER IF EXISTS update_payment_anomalies_updated_at ON payment_anomalies;
CREATE TRIGGER update_payment_anomalies_updated_at
    BEFORE UPDATE ON payment_anomalies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE payment_anomalies IS '对账异常队列：少付/多付/付错/重复付款/无 Transfer/付款人不符/reorg 等入队，人工兜底处理（SLA 见 issue tracker）';
COMMENT ON COLUMN payment_anomalies.entity_type IS '异常主体：payment_split / payment_split_transaction / payment_order / bill / refund_order';
COMMENT ON COLUMN payment_anomalies.reason IS 'underpaid 少付 / overpaid 多付 / wrong_token 付错代币 / duplicate_paid 重复付款 / suspicious 可疑 / remark_missing 有锚点无 Transfer / tx_failed 交易失败 / payer_mismatch 付款人不符 / payer_unbound 付款人未绑定 / reorged 重组 / needs_refund 需退款 / settlement_mismatch 月结不平 / reconciliation_mismatch 对平脚本不平';
COMMENT ON COLUMN payment_anomalies.severity IS 'critical 需立即处理（已触发副作用的 reorg 等）；warning 默认；info 仅留痕';
COMMENT ON COLUMN payment_anomalies.status IS 'open 待处理 / resolved 已解决 / ignored 已忽略；同一 (entity, reason) 同时只有一条 open';
