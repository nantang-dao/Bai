-- ============================================
-- P0 回滚（3/3）：还原 036 对现有表的扩展
-- ⚠️ 会丢失 transactions / task_info / communities 上的账单域字段与数据
-- 执行顺序：036 → 035 → 034
-- ============================================

-- 3. task_info
ALTER TABLE task_info DROP CONSTRAINT IF EXISTS task_info_escrow_status_check;
ALTER TABLE task_info
    DROP COLUMN IF EXISTS escrow_status,
    DROP COLUMN IF EXISTS escrow_funded_at;

-- 2. transactions
DROP INDEX IF EXISTS idx_transactions_payment_split_id;
DROP INDEX IF EXISTS idx_transactions_bill_id;
ALTER TABLE transactions
    DROP COLUMN IF EXISTS payment_split_id,
    DROP COLUMN IF EXISTS bill_id,
    DROP COLUMN IF EXISTS confirmations,
    DROP COLUMN IF EXISTS block_hash;

-- 1. communities
ALTER TABLE communities DROP CONSTRAINT IF EXISTS communities_payment_mode_check;
ALTER TABLE communities
    DROP COLUMN IF EXISTS payment_mode,
    DROP COLUMN IF EXISTS billing_enabled;
