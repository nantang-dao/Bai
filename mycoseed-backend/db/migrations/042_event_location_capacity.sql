-- 社区活动：活动地点与报名人数上限

ALTER TABLE community_events
    ADD COLUMN IF NOT EXISTS location_text VARCHAR(300) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS location_lng DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS max_capacity INT;

-- 上限只能为正整数；NULL 表示不限
ALTER TABLE community_events
    DROP CONSTRAINT IF EXISTS community_events_max_capacity_check;
ALTER TABLE community_events
    ADD CONSTRAINT community_events_max_capacity_check
    CHECK (max_capacity IS NULL OR max_capacity > 0);

COMMENT ON COLUMN community_events.location_text IS '活动地点文字地址（可只填文字）';
COMMENT ON COLUMN community_events.location_lat IS '活动地点纬度（可选，用于地图导航）';
COMMENT ON COLUMN community_events.location_lng IS '活动地点经度（可选，用于地图导航）';
COMMENT ON COLUMN community_events.max_capacity IS '活动报名人数上限，NULL 表示不限';
