-- 社区发布权限：谁可以发任务 / 谁可以发活动
-- 默认：任务=所有人（社区成员）；活动=仅管理员（总管理员 + 分管理员）
-- scope: admins=仅管理员 | everyone=全体成员 | custom=管理员 + 指定成员
CREATE TABLE IF NOT EXISTS community_publish_permissions (
    community_id UUID PRIMARY KEY REFERENCES communities(id) ON DELETE CASCADE,
    task_scope TEXT NOT NULL DEFAULT 'everyone',
    event_scope TEXT NOT NULL DEFAULT 'admins',
    task_user_ids UUID[] NOT NULL DEFAULT '{}',
    event_user_ids UUID[] NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT community_publish_permissions_task_scope_check
        CHECK (task_scope IN ('admins', 'everyone', 'custom')),
    CONSTRAINT community_publish_permissions_event_scope_check
        CHECK (event_scope IN ('admins', 'everyone', 'custom'))
);

COMMENT ON TABLE community_publish_permissions IS '社区发布权限配置（任务/活动），未配置时走默认值';
COMMENT ON COLUMN community_publish_permissions.task_scope IS '任务发布范围：admins/everyone/custom';
COMMENT ON COLUMN community_publish_permissions.event_scope IS '活动发布范围：admins/everyone/custom';
COMMENT ON COLUMN community_publish_permissions.task_user_ids IS 'custom 时允许发布任务的成员 user_id';
COMMENT ON COLUMN community_publish_permissions.event_user_ids IS 'custom 时允许发布活动的成员 user_id';
