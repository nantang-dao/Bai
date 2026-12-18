-- ============================================
-- P2 回滚：删除 038 的预占引擎函数
-- ⚠️ 只删函数，不动 inventory_reservations 数据；回滚后结算/挂车接口不可用
-- 执行顺序：038 → 037 → 036 → 035 → 034
-- ============================================

DROP FUNCTION IF EXISTS hold_bill(UUID);
DROP FUNCTION IF EXISTS expire_stale_reservations(INT);
DROP FUNCTION IF EXISTS extend_reservation(UUID, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS confirm_reservation(UUID);
DROP FUNCTION IF EXISTS release_reservation(UUID, TEXT);
DROP FUNCTION IF EXISTS reserve_inventory(UUID, TEXT, UUID, INT, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS billing_variant_table(TEXT);
