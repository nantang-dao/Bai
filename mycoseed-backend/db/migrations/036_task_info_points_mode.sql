-- ============================================
-- 036_task_info_points_mode.sql
-- 功能：任务级积分结算模式（覆盖社区默认）
-- 适用：先 bai-develop
-- 幂等：可重复执行
-- ============================================

ALTER TABLE task_info
  ADD COLUMN IF NOT EXISTS points_mode TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'task_info_points_mode_check'
  ) THEN
    ALTER TABLE task_info
      ADD CONSTRAINT task_info_points_mode_check
      CHECK (points_mode IS NULL OR points_mode IN ('db', 'chain'));
  END IF;
END $$;

COMMENT ON COLUMN task_info.points_mode IS '任务结算模式：db=链下账本；chain=Semi 链上；NULL 表示回退社区默认';

-- 回填：沿用所属社区当前模式
UPDATE task_info ti
SET points_mode = c.points_mode
FROM communities c
WHERE ti.community_id = c.id
  AND ti.points_mode IS NULL
  AND c.points_mode IN ('db', 'chain');
