-- ============================================
-- 037_task_reward_range.sql
-- 功能：任务积分模式 fixed | range（不定积分上下限）
-- 适用：先 bai-develop
-- 幂等：可重复执行
-- ============================================

ALTER TABLE task_info
  ADD COLUMN IF NOT EXISTS reward_mode TEXT NOT NULL DEFAULT 'fixed';

ALTER TABLE task_info
  ADD COLUMN IF NOT EXISTS reward_min INTEGER NULL;

ALTER TABLE task_info
  ADD COLUMN IF NOT EXISTS reward_max INTEGER NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'task_info_reward_mode_check'
  ) THEN
    ALTER TABLE task_info
      ADD CONSTRAINT task_info_reward_mode_check
      CHECK (reward_mode IN ('fixed', 'range'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'task_info_reward_range_check'
  ) THEN
    ALTER TABLE task_info
      ADD CONSTRAINT task_info_reward_range_check
      CHECK (
        (reward_mode = 'fixed' AND reward_min IS NULL AND reward_max IS NULL)
        OR
        (
          reward_mode = 'range'
          AND reward_min IS NOT NULL
          AND reward_max IS NOT NULL
          AND reward_min >= 1
          AND reward_min < reward_max
        )
      );
  END IF;
END $$;

COMMENT ON COLUMN task_info.reward_mode IS '积分模式：fixed=固定每人积分；range=不定积分（审核发放时在上下限内核定）';
COMMENT ON COLUMN task_info.reward_min IS '不定积分下限（正整数）；fixed 时为 NULL';
COMMENT ON COLUMN task_info.reward_max IS '不定积分上限（正整数）；fixed 时为 NULL；创建时 tasks.reward 可先写 max 便于排序';
