-- ============================================
-- 034_users_soft_delete.sql
-- 功能：为 users 增加软注销字段 deleted_at
-- 适用：bai-develop / bai-production（两边结构保持一致）
-- 背景：账号注销时写入 deleted_at，并清空 phone/email/semi_id 释放唯一约束
-- 幂等：可重复执行（ADD COLUMN IF NOT EXISTS / CREATE INDEX IF NOT EXISTS）
-- ============================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON users(deleted_at);

COMMENT ON COLUMN users.deleted_at IS '软注销时间；非空表示已注销，对外显示为已注销用户';
