-- ============================================
-- 链上账单 / 收银台系统 P6：活动报名凭证付款态 + 自动确认
-- 对应 PRD §14（移除手工确认）、§13.1 主路径第 8 步（副作用：库存/名额/凭证）
-- 执行顺序：034 → 035 → 036 → 037 → 038 → 039；回滚见 db/migrations/rollback/
-- ============================================

-- ---------------------------------------------------------------
-- 1. community_event_participations：报名凭证的付款态
--    P6 起报名凭证由链上对账（payment_split confirmed）自动写入
-- ---------------------------------------------------------------
ALTER TABLE community_event_participations
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS bill_item_id UUID REFERENCES bill_items(id) ON DELETE SET NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'cep_payment_status_check'
    ) THEN
        ALTER TABLE community_event_participations
            ADD CONSTRAINT cep_payment_status_check
            CHECK (payment_status IN ('unpaid', 'paid', 'refunded'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cep_bill_item ON community_event_participations(bill_item_id);
CREATE INDEX IF NOT EXISTS idx_cep_payment_status ON community_event_participations(payment_status);

COMMENT ON COLUMN community_event_participations.payment_status IS '付款态：unpaid 待付 / paid 已付（链上对账确认）/ refunded 已退';
COMMENT ON COLUMN community_event_participations.paid_at IS '链上对账确认（payment_split confirmed）的时间';
COMMENT ON COLUMN community_event_participations.bill_item_id IS '产生本次报名的账单条目（P6 自动确认链路）';

-- ---------------------------------------------------------------
-- 2. 历史报名回填：免费活动（该活动所有选项价格均为 0）视为已付
-- ---------------------------------------------------------------
UPDATE community_event_participations p
SET payment_status = 'paid',
    paid_at = COALESCE(p.paid_at, p.created_at)
WHERE p.payment_status = 'unpaid'
  AND NOT EXISTS (
      SELECT 1
      FROM community_event_occurrences o
      JOIN community_event_options opt ON opt.event_id = o.event_id
      WHERE o.id = p.occurrence_id AND opt.price > 0
  );

-- ---------------------------------------------------------------
-- 3. 补齐历史商品的默认规格 / 历史活动的票种
--    （035 已回填过；此处兜底 035 之后、P6 之前新建的数据；
--      P6 起新数据由应用层在创建时同步写入）
-- ---------------------------------------------------------------
INSERT INTO listing_variants (listing_id, name, price, stock, is_default)
SELECT
    l.id,
    '',
    (l.price * (10::numeric ^ COALESCE(cts.decimals, 18)))::NUMERIC(30, 0),
    1,
    true
FROM community_marketplace_listings l
LEFT JOIN community_token_settings cts ON cts.community_id = l.community_id
WHERE NOT EXISTS (
    SELECT 1 FROM listing_variants v WHERE v.listing_id = l.id
);

INSERT INTO event_ticket_types (occurrence_id, name, price, stock, source_option_id)
SELECT
    o.id,
    opt.title,
    (opt.price * (10::numeric ^ COALESCE(cts.decimals, 18)))::NUMERIC(30, 0),
    NULL,
    opt.id
FROM community_event_occurrences o
JOIN community_events e ON e.id = o.event_id
JOIN community_event_options opt ON opt.event_id = e.id
LEFT JOIN community_token_settings cts ON cts.community_id = e.community_id
WHERE NOT EXISTS (
    SELECT 1 FROM event_ticket_types t
    WHERE t.occurrence_id = o.id AND t.source_option_id = opt.id
);

INSERT INTO event_ticket_types (occurrence_id, name, price, stock)
SELECT o.id, '', 0, NULL
FROM community_event_occurrences o
WHERE NOT EXISTS (
        SELECT 1 FROM community_event_options opt
        JOIN community_events e ON e.id = opt.event_id
        WHERE e.id = o.event_id
    )
  AND NOT EXISTS (
        SELECT 1 FROM event_ticket_types t WHERE t.occurrence_id = o.id
    );
