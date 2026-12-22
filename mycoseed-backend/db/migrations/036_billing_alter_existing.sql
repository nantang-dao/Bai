-- ============================================
-- 链上账单 / 收银台系统 P0（3/3）：扩展现有表
-- 对应 PRD §5.2 双模式开关、§9 数据模型、§10.7 任务质押副作用
-- 执行顺序：034 → 035 → 036；回滚见 db/migrations/rollback/
-- ============================================

-- ---------------------------------------------------------------
-- 1. communities：双模式 + 灰度/回滚开关
-- ---------------------------------------------------------------
ALTER TABLE communities
    ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(20) NOT NULL DEFAULT 'direct',
    ADD COLUMN IF NOT EXISTS billing_enabled BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'communities_payment_mode_check'
          AND conrelid = 'communities'::regclass
    ) THEN
        ALTER TABLE communities
            ADD CONSTRAINT communities_payment_mode_check
            CHECK (payment_mode IN ('direct', 'escrow_split'));
    END IF;
END $$;

COMMENT ON COLUMN communities.payment_mode IS '收款模式：direct 点对点直付（当前）/ escrow_split 托管分账（质押阶段）';
COMMENT ON COLUMN communities.billing_enabled IS '账单系统灰度/回滚开关；关闭时未完成订单按 drain 策略处理';

-- ---------------------------------------------------------------
-- 2. transactions：关联账单域 + 最终性字段
-- ---------------------------------------------------------------
ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS payment_split_id UUID REFERENCES payment_splits(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS bill_id UUID REFERENCES bills(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS confirmations INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS block_hash VARCHAR(128);

CREATE INDEX IF NOT EXISTS idx_transactions_payment_split_id ON transactions(payment_split_id);
CREATE INDEX IF NOT EXISTS idx_transactions_bill_id ON transactions(bill_id);

COMMENT ON COLUMN transactions.payment_split_id IS '关联的链上转账单元（锚点）';
COMMENT ON COLUMN transactions.bill_id IS '关联的账单';
COMMENT ON COLUMN transactions.confirmations IS '已确认区块数（两态最终性）';
COMMENT ON COLUMN transactions.block_hash IS '区块哈希，reorg 复查依据';

-- ---------------------------------------------------------------
-- 3. task_info：质押托管状态（P7 使用，P0 先建列）
-- ---------------------------------------------------------------
ALTER TABLE task_info
    ADD COLUMN IF NOT EXISTS escrow_status VARCHAR(20) NOT NULL DEFAULT 'none',
    ADD COLUMN IF NOT EXISTS escrow_funded_at TIMESTAMP WITH TIME ZONE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'task_info_escrow_status_check'
    ) THEN
        ALTER TABLE task_info
            ADD CONSTRAINT task_info_escrow_status_check
            CHECK (escrow_status IN ('none', 'funded', 'released', 'refunded'));
    END IF;
END $$;

COMMENT ON COLUMN task_info.escrow_status IS '任务赏金托管状态：none 未托管 / funded 已托管 / released 已放款 / refunded 已退回';
COMMENT ON COLUMN task_info.escrow_funded_at IS '赏金进入托管合约的时间';
