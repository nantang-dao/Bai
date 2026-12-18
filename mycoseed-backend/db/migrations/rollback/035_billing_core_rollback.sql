-- ============================================
-- P0 回滚（2/3）：删除账单核心表
-- ⚠️ 会丢失全部账单 / 支付单 / split / 退款 / 费用计提数据
-- 执行顺序：036 → 035 → 034
-- ============================================

-- 反向依赖顺序删除
DROP TABLE IF EXISTS settlement_batches CASCADE;
DROP TABLE IF EXISTS fee_accruals CASCADE;
DROP TABLE IF EXISTS refund_orders CASCADE;
DROP TABLE IF EXISTS payment_split_transactions CASCADE;
DROP TABLE IF EXISTS payment_splits CASCADE;
DROP TABLE IF EXISTS inventory_reservations CASCADE;
DROP TABLE IF EXISTS bill_items CASCADE;
DROP TABLE IF EXISTS payment_orders CASCADE;
DROP TABLE IF EXISTS bills CASCADE;

-- 旧数据回填的产物（旧商品默认规格 / 活动票种）随表删除一并清除；
-- 若需保留 SKU 定义，请改为只 DELETE 由 035 回填生成的行（is_default = true 且 created_at 与迁移时间一致）。
DROP TABLE IF EXISTS event_ticket_types CASCADE;
DROP TABLE IF EXISTS listing_variants CASCADE;
