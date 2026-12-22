-- ============================================
-- 链上账单 / 收银台系统 P7：任务质押托管（task_escrow）+ escrow_split + 合约事件索引
-- 对应 PRD §5.4 托管式资金流、§6.4 月结、§7.4 跨类目映射、§14 移除任务手工标记、附录 B
-- 执行顺序：034 → 035 → 036 → 037 → 038 → 039 → 040；回滚见 db/migrations/rollback/
--
-- 说明（P7 最小实现边界，PRD §2.2 非目标）：
--   质押合约的部署与链上分账执行**不在本期**，本迁移只落地「结构」：
--   托管入金走 SEMI 锚点（escrow_in split），放款/退款由合约内部转账执行，
--   BAI 侧靠合约事件（EscrowIn / Payout / Refund / FeeAccrued / SettlementWithdrawn）对账。
-- ============================================

-- ---------------------------------------------------------------
-- 1. task_info：赏金托管明细（036 已建 escrow_status / escrow_funded_at）
--    托管单元 = task_info（一个赏金池），bill_items.ref_id = task_info.id
-- ---------------------------------------------------------------
ALTER TABLE task_info
    ADD COLUMN IF NOT EXISTS escrow_amount NUMERIC(30, 0),
    ADD COLUMN IF NOT EXISTS escrow_payment_order_id UUID REFERENCES payment_orders(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS escrow_released_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS escrow_refunded_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_task_info_escrow_order ON task_info(escrow_payment_order_id);

COMMENT ON COLUMN task_info.escrow_amount IS '托管赏金总额（代币最小单位整数；payer_gross_up 下即 gross）';
COMMENT ON COLUMN task_info.escrow_payment_order_id IS '托管入金支付单（role=escrow_in 的 split 挂在该单下）';
COMMENT ON COLUMN task_info.escrow_released_at IS '赏金全部放款完成时间';
COMMENT ON COLUMN task_info.escrow_refunded_at IS '剩余赏金退回发布者时间';

-- ---------------------------------------------------------------
-- 2. contract_events：托管合约事件索引（附录 B，P7 落地）
--    (tx_hash, log_index) 唯一 → 天然幂等，可重复扫描
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contract_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chain_id            BIGINT NOT NULL,
    contract_address    VARCHAR(128) NOT NULL,
    event_name          VARCHAR(30) NOT NULL
                        CHECK (event_name IN ('EscrowIn', 'Payout', 'Refund',
                                              'FeeAccrued', 'SettlementWithdrawn')),
    tx_hash             VARCHAR(128) NOT NULL,
    log_index           INTEGER NOT NULL,
    block_number        BIGINT NOT NULL,
    block_hash          VARCHAR(128),
    order_id            UUID,
    split_id            UUID REFERENCES payment_splits(id) ON DELETE SET NULL,
    fee_accrual_id      UUID REFERENCES fee_accruals(id) ON DELETE SET NULL,
    settlement_batch_id UUID REFERENCES settlement_batches(id) ON DELETE SET NULL,
    from_address        VARCHAR(128),
    to_address          VARCHAR(128),
    amount              NUMERIC(30, 0),
    payload             JSONB,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_ce_chain_block ON contract_events(chain_id, block_number);
CREATE INDEX IF NOT EXISTS idx_ce_order ON contract_events(order_id);
CREATE INDEX IF NOT EXISTS idx_ce_split ON contract_events(split_id);
CREATE INDEX IF NOT EXISTS idx_ce_batch ON contract_events(settlement_batch_id);

COMMENT ON TABLE contract_events IS '托管合约事件索引（EscrowIn/Payout/Refund/FeeAccrued/SettlementWithdrawn）；(tx_hash,log_index) 幂等';
COMMENT ON COLUMN contract_events.order_id IS '合约事件中的 orderId（= payment_orders.id）；外部系统标识，不做外键约束';
COMMENT ON COLUMN contract_events.split_id IS '对账命中的 payment_split（payout / refund / escrow_in）';

-- ---------------------------------------------------------------
-- 3. contract_event_checkpoints：合约事件扫描进度（按 chain_id + 合约地址）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contract_event_checkpoints (
    chain_id           BIGINT NOT NULL,
    contract_address   VARCHAR(128) NOT NULL,
    last_scanned_block BIGINT NOT NULL DEFAULT 0,
    updated_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (chain_id, contract_address)
);

COMMENT ON TABLE contract_event_checkpoints IS '合约事件扫描进度（按 chain_id + 合约地址），扫链只能向前';
