-- ============================================
-- 链上账单 / 收银台系统 P0（2/3）：账单核心表
-- 对应 PRD §5 三层结构、§6 抽成、§7 库存与名额、§9 数据模型
-- 金额一律为代币最小单位整数字符串（NUMERIC(30,0)），与 transactions.amount 一致
-- 执行顺序：034 → 035 → 036；回滚见 db/migrations/rollback/
-- ============================================

-- ---------------------------------------------------------------
-- 1. 商城 SKU（库存下沉到可售项层）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS listing_variants (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id     UUID NOT NULL REFERENCES community_marketplace_listings(id) ON DELETE CASCADE,
    name           VARCHAR(200) NOT NULL DEFAULT '',
    price          NUMERIC(30, 0) NOT NULL CHECK (price >= 0),
    stock          INT CHECK (stock IS NULL OR stock >= 0),
    reserved_count INT NOT NULL DEFAULT 0 CHECK (reserved_count >= 0),
    sold_count     INT NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
    is_default     BOOLEAN NOT NULL DEFAULT false,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lv_listing ON listing_variants(listing_id);

-- 每个商品至多 1 个默认规格
CREATE UNIQUE INDEX IF NOT EXISTS uq_lv_default
    ON listing_variants(listing_id) WHERE is_default;

DROP TRIGGER IF EXISTS update_listing_variants_updated_at ON listing_variants;
CREATE TRIGGER update_listing_variants_updated_at
    BEFORE UPDATE ON listing_variants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE listing_variants IS '商城 SKU：库存/价格下沉到规格层；无规格商品建 1 个 is_default 的默认规格';
COMMENT ON COLUMN listing_variants.price IS '单价（代币最小单位整数）';
COMMENT ON COLUMN listing_variants.stock IS '总库存，NULL 表示不限量';
COMMENT ON COLUMN listing_variants.reserved_count IS '已预占数量（结算未确认）';
COMMENT ON COLUMN listing_variants.sold_count IS '已售数量（付款 confirmed）';

-- ---------------------------------------------------------------
-- 2. 活动票种（名额按场次独立；免费活动也占名额）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_ticket_types (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurrence_id  UUID NOT NULL REFERENCES community_event_occurrences(id) ON DELETE CASCADE,
    name           VARCHAR(200) NOT NULL DEFAULT '',
    price          NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (price >= 0),
    stock          INT CHECK (stock IS NULL OR stock >= 0),
    reserved_count INT NOT NULL DEFAULT 0 CHECK (reserved_count >= 0),
    sold_count     INT NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
    -- 旧数据回填溯源：由哪个 community_event_options 展开而来（新建票种为 NULL）
    source_option_id UUID REFERENCES community_event_options(id) ON DELETE SET NULL,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ett_occurrence ON event_ticket_types(occurrence_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_ett_source_option
    ON event_ticket_types(occurrence_id, source_option_id) WHERE source_option_id IS NOT NULL;

DROP TRIGGER IF EXISTS update_event_ticket_types_updated_at ON event_ticket_types;
CREATE TRIGGER update_event_ticket_types_updated_at
    BEFORE UPDATE ON event_ticket_types
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE event_ticket_types IS '活动票种：名额按 occurrence（场次）独立；stock 为 NULL 表示不限量';
COMMENT ON COLUMN event_ticket_types.price IS '票价（代币最小单位整数），免费为 0';
COMMENT ON COLUMN event_ticket_types.source_option_id IS '旧数据溯源：由 community_event_options 展开而来，供 P6 迁移旧报名映射使用';

-- ---------------------------------------------------------------
-- 3. 账单（购物车）：某买家在某社区内的一篮子条目
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bills (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id         UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    buyer_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    payment_mode_snapshot VARCHAR(20) NOT NULL DEFAULT 'direct'
                         CHECK (payment_mode_snapshot IN ('direct', 'escrow_split')),
    chain_id             BIGINT NOT NULL,
    token_address        VARCHAR(128) NOT NULL,
    decimals             SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 36),
    status               VARCHAR(30) NOT NULL DEFAULT 'open'
                         CHECK (status IN ('open', 'checkout', 'confirming', 'partially_paid',
                                           'paid', 'refunding', 'refunded', 'cancelled', 'expired')),
    total_amount         NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    currency             VARCHAR(20) NOT NULL DEFAULT 'NT',
    expires_at           TIMESTAMP WITH TIME ZONE,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bills_buyer ON bills(buyer_id, community_id, status);
CREATE INDEX IF NOT EXISTS idx_bills_community_created ON bills(community_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bills_expires ON bills(expires_at);

DROP TRIGGER IF EXISTS update_bills_updated_at ON bills;
CREATE TRIGGER update_bills_updated_at
    BEFORE UPDATE ON bills
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE bills IS '账单/购物车：按 (买家, 社区) 建车，可长期挂单不付款';
COMMENT ON COLUMN bills.payment_mode_snapshot IS '结算时快照社区 payment_mode，之后不再读社区最新配置';
COMMENT ON COLUMN bills.status IS 'confirming 为「已检测到付款，等待确认」中间态';

-- ---------------------------------------------------------------
-- 4. 支付单：面向一个收款方 + 链 + 代币 + 类目 + 承担方向
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_orders (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id       UUID NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
    buyer_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    payee_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    payee_address VARCHAR(128) NOT NULL DEFAULT '',
    scope         VARCHAR(20) NOT NULL CHECK (scope IN ('marketplace', 'event', 'task')),
    bearer        VARCHAR(20) NOT NULL CHECK (bearer IN ('payee_bears', 'payer_gross_up')),
    chain_id      BIGINT NOT NULL,
    token_address VARCHAR(128) NOT NULL,
    decimals      SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 36),
    amount        NUMERIC(30, 0) NOT NULL CHECK (amount >= 0),
    fee_snapshot  JSONB NOT NULL DEFAULT '{}'::jsonb,
    status        VARCHAR(30) NOT NULL DEFAULT 'created'
                  CHECK (status IN ('created', 'awaiting', 'confirming', 'partially_confirmed',
                                    'confirmed', 'refunded', 'expired', 'cancelled')),
    expires_at    TIMESTAMP WITH TIME ZONE,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 分组键：同一账单内同组只有一个活跃支付单（幂等结算）
-- payee_user_id 可为 NULL（如社区作为收款方），索引中必须 COALESCE，否则 NULL 不参与去重
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_orders_active_group
    ON payment_orders(bill_id,
                      COALESCE(payee_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
                      payee_address, chain_id, token_address, scope, bearer)
    WHERE status IN ('created', 'awaiting', 'confirming', 'partially_confirmed');

CREATE INDEX IF NOT EXISTS idx_po_bill ON payment_orders(bill_id);
CREATE INDEX IF NOT EXISTS idx_po_status ON payment_orders(status);

DROP TRIGGER IF EXISTS update_payment_orders_updated_at ON payment_orders;
CREATE TRIGGER update_payment_orders_updated_at
    BEFORE UPDATE ON payment_orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE payment_orders IS '支付单：一个收款方+链+代币+类目+承担方向的一次逻辑应付';
COMMENT ON COLUMN payment_orders.fee_snapshot IS '费率快照，创建支付单那一刻写入；改费率只影响此后新建的支付单';
COMMENT ON COLUMN payment_orders.status IS '多 split 下：部分确认 → partially_confirmed，全部确认 → confirmed';

-- ---------------------------------------------------------------
-- 5. 账单条目（购物车一行）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bill_items (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id            UUID NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
    item_type          VARCHAR(30) NOT NULL
                       CHECK (item_type IN ('marketplace_listing', 'event_registration', 'task_escrow')),
    ref_id             UUID NOT NULL,
    -- 哨兵值 00000000-0000-0000-0000-000000000000 等价于 PRD 中的 0（UUID 类型不能直接写 0）
    variant_id         UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
    community_id       UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    seller_id          UUID REFERENCES users(id) ON DELETE SET NULL,
    title_snapshot     VARCHAR(300) NOT NULL DEFAULT '',
    unit_price         NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    quantity           INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    amount             NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    validity           VARCHAR(30) NOT NULL DEFAULT 'valid'
                       CHECK (validity IN ('valid', 'invalid_sold', 'invalid_expired',
                                           'invalid_removed', 'invalid_price_changed', 'unavailable')),
    validity_checked_at TIMESTAMP WITH TIME ZONE,
    snapshot           JSONB,
    payment_order_id   UUID REFERENCES payment_orders(id) ON DELETE SET NULL,
    status             VARCHAR(20) NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active', 'checked_out', 'cancelled')),
    fulfillment_status VARCHAR(20)
                       CHECK (fulfillment_status IN ('pending_shipment', 'shipped', 'completed')),
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (bill_id, item_type, ref_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_bi_bill ON bill_items(bill_id, status);
CREATE INDEX IF NOT EXISTS idx_bi_order ON bill_items(payment_order_id);
CREATE INDEX IF NOT EXISTS idx_bi_seller ON bill_items(seller_id);

DROP TRIGGER IF EXISTS update_bill_items_updated_at ON bill_items;
CREATE TRIGGER update_bill_items_updated_at
    BEFORE UPDATE ON bill_items
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE bill_items IS '账单条目：商城 SKU / 活动票种 / 任务质押';
COMMENT ON COLUMN bill_items.ref_id IS '跨类目映射：marketplace_listing → listing_id；event_registration → occurrence_id（场次级）；task_escrow → task_id';
COMMENT ON COLUMN bill_items.variant_id IS '跨类目映射：商城 → listing_variants.id；活动 → event_ticket_types.id；任务/历史 → 零 UUID';
COMMENT ON COLUMN bill_items.fulfillment_status IS '仅商城履约：待发货/已发货/已完成';
COMMENT ON COLUMN bill_items.status IS 'active 在车内 / checked_out 已结算 / cancelled 已取消';

-- ---------------------------------------------------------------
-- 6. 通用库存预占（商城与活动共用）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_reservations (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_type    VARCHAR(30) NOT NULL
                 CHECK (item_type IN ('marketplace_listing', 'event_registration')),
    ref_id       UUID NOT NULL,
    variant_id   UUID NOT NULL,
    bill_item_id UUID NOT NULL REFERENCES bill_items(id) ON DELETE CASCADE,
    quantity     INT NOT NULL CHECK (quantity > 0),
    status       VARCHAR(20) NOT NULL DEFAULT 'reserved'
                 CHECK (status IN ('reserved', 'confirmed', 'released', 'expired')),
    expires_at   TIMESTAMP WITH TIME ZONE,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ★ 部分唯一索引：释放/过期后同一 bill_item 可再次预占
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_reservations_active
    ON inventory_reservations(bill_item_id) WHERE status IN ('reserved', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_ir_variant ON inventory_reservations(variant_id, status);
CREATE INDEX IF NOT EXISTS idx_ir_expires ON inventory_reservations(status, expires_at);

DROP TRIGGER IF EXISTS update_inventory_reservations_updated_at ON inventory_reservations;
CREATE TRIGGER update_inventory_reservations_updated_at
    BEFORE UPDATE ON inventory_reservations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE inventory_reservations IS '通用库存/名额预占账本：加购不预占，结算时原子预占';
COMMENT ON COLUMN inventory_reservations.variant_id IS '预占目标：listing_variants.id 或 event_ticket_types.id';
COMMENT ON COLUMN inventory_reservations.status IS 'reserved/confirmed 受部分唯一索引约束，同时只能有一条活跃记录';

-- ---------------------------------------------------------------
-- 7. 链上转账单元（锚点在此）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_splits (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_order_id    UUID NOT NULL REFERENCES payment_orders(id) ON DELETE CASCADE,
    role                VARCHAR(20) NOT NULL CHECK (role IN ('escrow_in', 'payout', 'refund')),
    to_address          VARCHAR(128) NOT NULL,
    amount              NUMERIC(30, 0) NOT NULL CHECK (amount >= 0),
    chain_id            BIGINT NOT NULL,
    token_address       VARCHAR(128) NOT NULL,
    decimals            SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 36),
    status              VARCHAR(20) NOT NULL DEFAULT 'created'
                        CHECK (status IN ('created', 'awaiting', 'detected', 'confirmed',
                                          'reorged', 'expired', 'cancelled')),
    tx_hash             VARCHAR(128),
    sender_address      VARCHAR(128),
    is_payer_match      BOOLEAN,
    block_number        BIGINT,
    confirmations       INT NOT NULL DEFAULT 0 CHECK (confirmations >= 0),
    confirmed_at        TIMESTAMP WITH TIME ZONE,
    paid_amount_wei     NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (paid_amount_wei >= 0),
    remaining_amount_wei NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (remaining_amount_wei >= 0),
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 一笔链上 tx 只能归属一个 split（防重复入账）
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_splits_tx_hash
    ON payment_splits(tx_hash) WHERE tx_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ps_order ON payment_splits(payment_order_id);
CREATE INDEX IF NOT EXISTS idx_ps_status ON payment_splits(status);

DROP TRIGGER IF EXISTS update_payment_splits_updated_at ON payment_splits;
CREATE TRIGGER update_payment_splits_updated_at
    BEFORE UPDATE ON payment_splits
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE payment_splits IS '链上转账单元，id 即 SEMI 锚点（pool_uuid = task_uuid = split.id）';
COMMENT ON COLUMN payment_splits.role IS 'P0 冻结：escrow_in 付款方→合约 / payout 合约→收款方 / refund 合约→付款方；direct 下仅 payout（买家→卖家）。费用不是 split，只走 fee_accruals';
COMMENT ON COLUMN payment_splits.status IS '单一状态字段（已删除与 status 冗余的 finality_status）';

-- ---------------------------------------------------------------
-- 8. 链上 Transfer 明细（一笔 split 可能对应多条 Transfer）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_split_transactions (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_split_id  UUID NOT NULL REFERENCES payment_splits(id) ON DELETE CASCADE,
    tx_hash           VARCHAR(128) NOT NULL,
    log_index         INT NOT NULL,
    from_address      VARCHAR(128) NOT NULL DEFAULT '',
    to_address        VARCHAR(128) NOT NULL DEFAULT '',
    amount_wei        NUMERIC(30, 0) NOT NULL DEFAULT 0,
    block_number      BIGINT,
    block_hash        VARCHAR(128),
    confirmations     INT NOT NULL DEFAULT 0 CHECK (confirmations >= 0),
    status            VARCHAR(20) NOT NULL DEFAULT 'detected'
                      CHECK (status IN ('detected', 'confirmed', 'reorged')),
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_pst_split ON payment_split_transactions(payment_split_id);
CREATE INDEX IF NOT EXISTS idx_pst_block ON payment_split_transactions(block_number);

DROP TRIGGER IF EXISTS update_payment_split_transactions_updated_at ON payment_split_transactions;
CREATE TRIGGER update_payment_split_transactions_updated_at
    BEFORE UPDATE ON payment_split_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE payment_split_transactions IS '链上 Transfer 明细：(tx_hash, log_index) 唯一，天然幂等；只有唯一精确匹配那条驱动 split 状态';
COMMENT ON COLUMN payment_split_transactions.block_hash IS 'reorg 复查依据（只存 block_number 无法发现重组）';

-- ---------------------------------------------------------------
-- 9. 退款单（链上不可逆，退款做 UI + 状态机 + tx 锚点验证）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refund_orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id         UUID NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
    payment_order_id UUID REFERENCES payment_orders(id) ON DELETE SET NULL,
    split_id        UUID REFERENCES payment_splits(id) ON DELETE SET NULL,
    amount          NUMERIC(30, 0) NOT NULL CHECK (amount >= 0),
    reason          TEXT NOT NULL DEFAULT '',
    status          VARCHAR(20) NOT NULL DEFAULT 'requested'
                    CHECK (status IN ('requested', 'approved', 'rejected',
                                      'processing', 'completed', 'failed')),
    refund_tx_hash  VARCHAR(128),
    refund_split_id UUID REFERENCES payment_splits(id) ON DELETE SET NULL,
    operator        UUID REFERENCES users(id) ON DELETE SET NULL,
    evidence        JSONB,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ro_bill ON refund_orders(bill_id, status);
CREATE INDEX IF NOT EXISTS idx_ro_order ON refund_orders(payment_order_id);

DROP TRIGGER IF EXISTS update_refund_orders_updated_at ON refund_orders;
CREATE TRIGGER update_refund_orders_updated_at
    BEFORE UPDATE ON refund_orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE refund_orders IS '退款单：direct 下平台仅协调不垫付；退款 tx 也走锚点验证';
COMMENT ON COLUMN refund_orders.amount IS '退款金额（代币最小单位整数）';

-- ---------------------------------------------------------------
-- 10. 费用计提凭证（记账，不是 split）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fee_accruals (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_order_id UUID NOT NULL REFERENCES payment_orders(id) ON DELETE CASCADE,
    kind             VARCHAR(20) NOT NULL DEFAULT 'accrual'
                     CHECK (kind IN ('accrual', 'reversal')),
    reversal_of      UUID REFERENCES fee_accruals(id) ON DELETE SET NULL,
    scope            VARCHAR(20) NOT NULL CHECK (scope IN ('marketplace', 'event', 'task')),
    fee_type         VARCHAR(20) NOT NULL CHECK (fee_type IN ('platform', 'community')),
    bearer           VARCHAR(20) NOT NULL CHECK (bearer IN ('payee_bears', 'payer_gross_up')),
    payout_address   VARCHAR(128) NOT NULL DEFAULT '',
    chain_id         BIGINT NOT NULL,
    token_address    VARCHAR(128) NOT NULL,
    amount           NUMERIC(30, 0) NOT NULL CHECK (amount >= 0),
    status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'settled')),
    settlement_batch_id UUID,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fa_order ON fee_accruals(payment_order_id);
CREATE INDEX IF NOT EXISTS idx_fa_settle
    ON fee_accruals(status, chain_id, token_address, payout_address);

DROP TRIGGER IF EXISTS update_fee_accruals_updated_at ON fee_accruals;
CREATE TRIGGER update_fee_accruals_updated_at
    BEFORE UPDATE ON fee_accruals
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE fee_accruals IS '费用计提凭证：记录「合约内这笔钱属于谁」，不是链上转账';
COMMENT ON COLUMN fee_accruals.scope IS '类目：marketplace / event / task';
COMMENT ON COLUMN fee_accruals.fee_type IS '费用归属：platform（平台费）/ community（社区费）';
COMMENT ON COLUMN fee_accruals.kind IS 'accrual 计提 / reversal 退款冲销（未结算净额冲减，已结算计入下期调整）';

-- ---------------------------------------------------------------
-- 11. 月度结算批次（链上提取记录）
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settlement_batches (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period         VARCHAR(7) NOT NULL,
    chain_id       BIGINT NOT NULL,
    token_address  VARCHAR(128) NOT NULL,
    payout_address VARCHAR(128) NOT NULL,
    total_amount   NUMERIC(30, 0) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'withdrawn', 'failed')),
    tx_hash        VARCHAR(128),
    settled_at     TIMESTAMP WITH TIME ZONE,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (period, chain_id, token_address, payout_address)
);

CREATE INDEX IF NOT EXISTS idx_sb_status ON settlement_batches(status, period);

DROP TRIGGER IF EXISTS update_settlement_batches_updated_at ON settlement_batches;
CREATE TRIGGER update_settlement_batches_updated_at
    BEFORE UPDATE ON settlement_batches
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE settlement_batches IS '月度结算批次：按 (chain_id, token_address, payout_address) 分组；资金来源是合约内累计费用余额';
COMMENT ON COLUMN settlement_batches.period IS '结算月份，格式 YYYY-MM';

-- 补 fee_accruals.settlement_batch_id 外键（表创建顺序所致，在此追加）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fee_accruals_settlement_batch_id_fkey'
    ) THEN
        ALTER TABLE fee_accruals
            ADD CONSTRAINT fee_accruals_settlement_batch_id_fkey
            FOREIGN KEY (settlement_batch_id) REFERENCES settlement_batches(id) ON DELETE SET NULL;
    END IF;
END $$;

-- ===============================================================
-- 12. 旧数据回填（幂等，可重复执行）
-- ===============================================================

-- 12.1 旧商品 → 默认规格（PRD §16.11：stock = 1）
-- 价格由社区代币 decimals 换算为最小单位；未配置代币的社区按 NT 默认 18 位小数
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

-- 12.2 活动子选项 → 票种（按 场次 × 子选项 展开）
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

-- 12.3 无子选项的场次 → 建 1 个免费默认票种（否则该场次无法计价/占名额）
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
