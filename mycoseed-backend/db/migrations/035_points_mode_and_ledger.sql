-- ============================================
-- 035_points_mode_and_ledger.sql
-- 功能：社区积分模式 points_mode + 链下账本 + tasks.currency 支持 PTS
-- 适用：先只打 bai-develop；跑通后再考虑 production
-- 幂等：可重复执行
-- ============================================

-- 1. communities.points_mode
ALTER TABLE communities
  ADD COLUMN IF NOT EXISTS points_mode TEXT NOT NULL DEFAULT 'db';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'communities_points_mode_check'
  ) THEN
    ALTER TABLE communities
      ADD CONSTRAINT communities_points_mode_check
      CHECK (points_mode IN ('db', 'chain'));
  END IF;
END $$;

COMMENT ON COLUMN communities.points_mode IS '积分结算模式：db=链下账本 Mint；chain=Semi 链上转账';

-- 存量南塘走链上
UPDATE communities
SET points_mode = 'chain'
WHERE id = '00000000-0000-0000-0000-000000000002';

-- 2. tasks.currency 允许 PTS
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'tasks'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%currency%'
  LOOP
    EXECUTE format('ALTER TABLE tasks DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_currency_check'
  ) THEN
    ALTER TABLE tasks
      ADD CONSTRAINT tasks_currency_check
      CHECK (currency IN ('ETH', 'NT', 'USDT', 'USDC', 'DAI', 'PTS'));
  END IF;
END $$;

COMMENT ON COLUMN tasks.currency IS '奖励货币类型：ETH, NT, USDT, USDC, DAI, PTS';

-- 3. 链下余额
CREATE TABLE IF NOT EXISTS point_balances (
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  balance NUMERIC(20, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (community_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_point_balances_user_id ON point_balances(user_id);

COMMENT ON TABLE point_balances IS '社区链下积分余额（points_mode=db）';

-- 4. 链下流水（task_reward 按 task_id 唯一，防重复入账）
CREATE TABLE IF NOT EXISTS point_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(20, 2) NOT NULL,
  kind TEXT NOT NULL DEFAULT 'task_reward'
    CHECK (kind IN ('task_reward')),
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_point_ledger_task_reward_unique
  ON point_ledger(task_id)
  WHERE kind = 'task_reward' AND task_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_point_ledger_community_user
  ON point_ledger(community_id, user_id);

COMMENT ON TABLE point_ledger IS '社区链下积分流水；task_reward 对同一 task_id 只入账一次';

-- 5. 种子：河畔共学（不上链）
INSERT INTO communities (
  id, name, slug, description, markdown_intro, is_public, point_name, points_mode, super_admin_id
) VALUES (
  '00000000-0000-0000-0000-0000000000a1',
  '河畔共学',
  'hepan',
  '链下积分示范社区：任务审核通过后即时到账共学点，无需 Semi 钱包。',
  '欢迎来到河畔共学。这里用「共学点」记录贡献，审核通过即到账。',
  true,
  '共学点',
  'db',
  'cc53d780-1588-423f-bf5e-42f33a2bd504'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  description = EXCLUDED.description,
  markdown_intro = EXCLUDED.markdown_intro,
  point_name = EXCLUDED.point_name,
  points_mode = EXCLUDED.points_mode,
  super_admin_id = EXCLUDED.super_admin_id;

INSERT INTO community_members (community_id, user_id, role)
VALUES (
  '00000000-0000-0000-0000-0000000000a1',
  'cc53d780-1588-423f-bf5e-42f33a2bd504',
  'super_admin'
)
ON CONFLICT (community_id, user_id) DO UPDATE SET role = EXCLUDED.role;
