-- ============================================
-- P7 回滚：还原 040 的任务质押结构与合约事件索引
-- ⚠️ 会丢失：task_info 的托管明细、contract_events 索引、合约事件扫描进度
-- 注意：036 建的 task_info.escrow_status / escrow_funded_at 不在此回滚（P0 冻结）
-- 执行顺序：040
-- ============================================

-- 3. 合约事件扫描进度
DROP TABLE IF EXISTS contract_event_checkpoints;

-- 2. 合约事件索引
DROP INDEX IF EXISTS idx_ce_batch;
DROP INDEX IF EXISTS idx_ce_split;
DROP INDEX IF EXISTS idx_ce_order;
DROP INDEX IF EXISTS idx_ce_chain_block;
DROP TABLE IF EXISTS contract_events;

-- 1. task_info 托管明细
DROP INDEX IF EXISTS idx_task_info_escrow_order;

ALTER TABLE task_info
    DROP COLUMN IF EXISTS escrow_refunded_at,
    DROP COLUMN IF EXISTS escrow_released_at,
    DROP COLUMN IF EXISTS escrow_payment_order_id,
    DROP COLUMN IF EXISTS escrow_amount;
