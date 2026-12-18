-- ============================================
-- P6 回滚：还原 039 对 community_event_participations 的扩展
-- ⚠️ 会丢失报名凭证的付款态（payment_status / paid_at / bill_item_id）
-- 注意：039 第 3 节回填的 listing_variants / event_ticket_types 不在此回滚
--       （它们是账单域的基础数据，删除会导致结算不可用）
-- 执行顺序：039
-- ============================================

DROP INDEX IF EXISTS idx_cep_payment_status;
DROP INDEX IF EXISTS idx_cep_bill_item;

ALTER TABLE community_event_participations DROP CONSTRAINT IF EXISTS cep_payment_status_check;

ALTER TABLE community_event_participations
    DROP COLUMN IF EXISTS bill_item_id,
    DROP COLUMN IF EXISTS paid_at,
    DROP COLUMN IF EXISTS payment_status;
