# PRD：链上账单 / 收银台系统（Bill & Checkout）

> 适用仓库：`c:\DATA\0-Programmmmm\Bai`（`mycoseed-backend` / `mycoseed-frontend` / `contracts-project`）
> 关联外部系统：SEMI（钱包 + 数字身份，仓库 `c:\DATA\0-Programmmmm\semi`）
> 版本：**v1.2-final（定稿）** · 状态：**P0 前置已冻结，可开工**
> 变更纪律：**本版为最终版，不再改动**；剩余项转 issue tracker。

---
验证脚本已生成：034_billing_config_verify.sql
035_billing_core_verify.sql
036_billing_alter_existing_verify.sql
::text 转换没能在真实库上验证（本机 DNS 解析不到 Supabase 域名），这是 PostgREST 官方文档支持的语法，但建议你跑 037 时顺手 select amount_text:amount::text from transactions limit 1 确认一下。
---

## 1. 背景与问题

当前平台有商城、活动报名、任务三类涉及「钱」的场景，但支付链路是**半手工**的：

| 问题 | 证据 |
|---|---|
| 商城付款后无对账，只能卖家手工「确认收款」 | `marketplaceController.confirmSold`（`src/controllers/marketplaceController.ts#L544-L571`） |
| 商城跳转 SEMI 时**未传锚点**（`pool_uuid/task_uuid`），链上 remark 用随机 UUID 写入，后端永远查不到 | `pages/community/[id]/marketplace/[listingId].vue#L320-L332` |
| 活动对账「粗略」：只按付款人钱包累加整个活动，不验收款方 / 订单 / 选项 | `services/pendingPaymentsLogic.ts#L14-L31` |
| 任务放款靠发布者手工勾选「已转账」 | `markTransferCompleted` / `transferred_at` |
| 无购物车、无合并付款、无账单、无库存/名额、无多代币、无抽成 | — |

**核心痛点**：收款方无法可靠知道对方是否付款、付了多少、付的是哪一单；只能人工标记，且不可信。

**根因**：SEMI 转账后**不回传**结果（`/transfer` 付完直接 `router.push('/')`），现有链路又没用**可对账的链上锚点**绑定订单。

**可行基础（已验证）**：SEMI 转账时调用 Remark 代理合约 `saveRemark(poolId, taskId, senderRemark, receiverRemark)`，链上发出 `RemarkSaved` 事件，`poolId/taskId = keccak256(传入的 uuid)`。BAI 已能用 Alchemy 按锚点拉 `RemarkSaved`，并用 `tx_hash` 读 ERC20 `Transfer` 的 `from/to/value`（`services/alchemy.ts#L38-L126`）。

---

## 2. 目标与非目标

### 2.1 目标
1. **自动对账**：付款成功与否、金额、对应哪一单，全部由后端链上校验判定，**移除商城/活动的手工确认**。
2. **账单/购物车**：可长期挂单不付款；按收款方合并付款；「立即付款」直跳 SEMI。
3. **完备订单模型**：库存/名额、数量、有效期、失效、竞态、重复付款、退款（UI）全覆盖。
4. **抽成能力一次做全、当前置零**：平台 + 社区、按类目、两种承担方向、封顶、快照、审计、月结。
5. **双模式可切换**：`direct`（点对点直付，现在启用）与 `escrow_split`（抽成 + 质押 + 合约分账，结构预留）。
6. **多代币 / 多链**：代币与链作为一等参数并按社区配置，不硬编码。

### 2.2 非目标（本期不做）
- 质押智能合约部署与链上分账执行（仅留结构与 UI）。
- 链上退款自动执行（退款做 UI + 状态机 + 防重复 + tx 锚点验证；链上不可逆）。
- 平台抽成的链上结算执行（先记账，月结，质押阶段落地）。
- **金融/合规类**（KYC/AML、制裁筛查、复式记账、税务发票、争议仲裁）——应用级定位，明确不做。
- **代付**：不支持第三方代付，付款人必须是买家本人。
- **`tax` 条目 / `tax_amount`**：仅**预留字段，不启用**（UI 不展示、不参与计算）。

---

## 3. 术语

| 术语 | 含义 |
|---|---|
| **Bill（账单/购物车）** | 买家在**某社区**内的一篮子待付/已付条目 |
| **BillItem（账单条目）** | 购物车一行：商城 SKU / 活动票种 / 任务质押 |
| **PaymentOrder（支付单）** | 面向**一个收款方+链+代币+类目+承担方向**的一次逻辑应付 |
| **PaymentSplit（链上转账单元）** | 实际链上转账；每个 split 有独立**锚点 UUID**、独立对账 |
| **Anchor（锚点）** | 传给 SEMI 的 `pool_uuid/task_uuid`，即 split.id |
| **SellableItem（可售项）** | 抽象的可售单元：商城 `listing_variant` 或活动 `event_ticket_type` |
| **Direct 模式** | 点对点直付：买家 → 卖家全额，费率恒 0 |
| **Escrow_split 模式** | 平台/合约先收再分账；支持抽成、质押、月结 |
| **payee_bears（收款方承担）** | 抽成从标价扣除，收款方实收 = 标价 − 费用 |
| **payer_gross_up（付款方补足）** | 收款方净得标价，付款方支付额上浮覆盖费用 |

---

## 4. 角色与权限

| 角色 | 能力 |
|---|---|
| 买家 | 加购、结算、付款、查看**自己的**账单、申请退款 |
| 卖家 / 收款方 | 发布商品（含 SKU/库存）、查看入账与抽成明细、履约操作 |
| 任务发布者 / 领取人 | P7 质押上线后接入 |
| **社区总管理员** | **唯一**可查看/修改本社区抽成设置（三类目独立比例，封顶 20%） |
| 平台超管 | 配置平台费率与 `token_whitelist`（后端配置，前端不展示）；异常队列；应急兜底 |

**API 安全基线（标准中间件，不展开）**：
- 所有 `/api/bills/*`、`/api/payment-orders/*` 必须鉴权，且**校验资源归属**（账单仅买家本人；入账仅收款方本人）。
- `verify` 接口：鉴权 + 归属校验 + **限流**（防伪造回跳打爆链查询）。
- 费率/代币配置接口：仅对应管理员角色。
- `checkout / verify / refund / retry` 全部支持 `Idempotency-Key` 并加锁。

---

## 5. 核心概念与模式

### 5.1 三层结构
```
Bill ──1:n──> PaymentOrder ──1:n──> PaymentSplit ──> 链上 tx（SEMI 转账）
（购物车）    （一个收款方）        （一次链上转账，锚点在此）
```

### 5.2 双模式（一个字段切换）
```
communities.payment_mode: 'direct' | 'escrow_split'   -- 默认 direct
bills.payment_mode_snapshot
communities.billing_enabled                            -- 灰度/回滚开关（单字段）
```

| | `direct`（现在启用） | `escrow_split`（结构预留，质押阶段启用） |
|---|---|---|
| 收款 | 买家 → 卖家全额 | **付款方 → 合约锁定**（合约是唯一资金入口） |
| splits | 恒 1 笔（`role=payout`：买家→卖家） | **恒 1 笔（`role=escrow_in`：付款方→合约）**；放款/退款为合约内部转账 |
| 分账 | 无 | **合约内部分账**（放款给收款方净额；平台费/社区费留在合约） |
| 抽成 | 强制 0 | 按类目比例（仅记账，不单独上链） |
| 跳转地址 | 卖家钱包地址 | **合约地址** |
| gas | 买家 1 笔 | 质押池 / SEMI 补贴 |
| 启用条件 | 现在 | 需智能合约 + 质押上线 |

### 5.3 为什么现在不抽成（gas 结论）
- `direct` 下买家只付 1 笔 gas，平台成本 ≈ 0。
- 抽成会把 1 笔转账变多笔，**多出的 gas 必须有人付**；社区代币无价值、平台无法兑换。
- 消掉 gas 成本的三个杠杆：① SEMI 已有 gas 补贴（`sponsorFee` + `remaining_free_transactions`）；② **质押池**覆盖；③ 平台费**月结批量合并**。
- 结论：**现在 direct（零抽成），未来 escrow_split（质押 + 抽成）**。

### 5.4 托管式资金流（定稿业务事实）

> 三种场景的资金流**都是托管式**，不是点对点直付。`direct` 是合约上线前的过渡实现；`escrow_split` 是目标形态。

| 场景 | 付款时 | 放款触发 | 取消 / 退款 |
|---|---|---|---|
| 商城 | 买家付 → 合约锁定 | 买家**确认收货** → 放款给卖家净额 | 未发货前按业务规则 |
| 活动 | 买家付 → 合约锁定 | **可取消截止时间后** → 放款给主办方净额 | 截止前可取消，退款；**平台费不退**（作 gas 补偿），**社区费照退**；截止后不可取消 |
| 任务 | 发布者付 → 合约锁定 | 发布者**验收通过** → 放款给领取人净额 | 未验收前按业务规则；**未完全发放部分按比例返还给发布者** |

**通用原则（所有 escrow_split 场景）**：
1. **每个 `payment_order` 恒 1 笔链上转账：付款方 → 合约**（`role=escrow_in`）。
2. **合约是唯一资金入口**；所有放款/退款都是**合约内部转账**（`role=payout` / `role=refund`）。
3. **平台费/社区费不单独上链**，留在合约内累计，**按月批量提取**。
4. `fee_accruals` = 记账凭证（合约内这笔钱属于谁）；`settlement_batches` = 月度链上提取记录。
5. `direct` 模式不受影响：买家 → 卖家全额，1 笔 gas，费率恒 0。

**对账两条路径（P1 需预留接口）**：
- `direct`：对账 ERC20 `Transfer`（买家→卖家），走 SEMI 锚点（§10）。
- `escrow_split`：`escrow_in` 走 SEMI 锚点；`payout` / `refund` 是合约内部转账，**靠合约事件对账**（`EscrowIn` / `Payout` / `Refund` / `FeeAccrued`，见附录 B，P7 落地）。

---

## 6. 抽成模型（一次做全，当前置 0）

### 6.1 两类承担方向
| 类目 | 承担方向 | 公式 |
|---|---|---|
| **商城** | `payee_bears` | 买家付 = 标价；卖家实收 = 标价 × (1 − rp − rc) |
| **活动报名** | `payee_bears` | 同上 |
| **任务赏金** | `payer_gross_up` | 领取人净得 = 标价；发布者应付 = 标价 ÷ (1 − rp − rc) |

> `rp` = 平台费率，`rc` = 社区费率，基点（bps），按 **gross** 计算。

**取整闭合规则**：
- `payee_bears`：`platform_fee = floor(gross × rp)`，`community_fee = floor(gross × rc)`，`payee = gross − platform_fee − community_fee`（三者之和恒等于 gross）。
- `payer_gross_up`：`gross = ceil(net ÷ (1 − rp − rc))`，`total_fee = gross − net`，`platform_fee = floor(total_fee × rp/(rp+rc))`，`community_fee = total_fee − platform_fee`。
- 金额一律以代币最小单位（`decimals`）**整数字符串**存储与传输。

**活动类目特殊规则**：活动报名若**社区即收款方**，则该类目 `community_rate_bps` **强制为 0**（避免左手倒右手、展示混乱）；若收款方是活动组织者个人，社区费正常生效。

### 6.2 费率配置
```
platform_fee_settings   (单行，后端配置，前端不展示)
  marketplace_rate_bps, event_rate_bps, task_rate_bps   -- CHECK 0..3000
  payout_address, updated_at

community_fee_settings  (社区总管理员可改)
  community_id pk, enabled bool default false
  marketplace_rate_bps, event_rate_bps, task_rate_bps   -- CHECK 0..2000（封顶 20%）
  payout_address, updated_at

community_fee_rate_changes  -- 审计日志
```
- **封顶 20%**：DB `CHECK` + 前端提示。
- **不设修改频率限制**：仅写审计日志。

### 6.3 生效时间点（快照语义）
> 费率在**创建支付单那一刻**写入 `payment_orders.fee_snapshot`。改费率**只影响此后新建的支付单**；已建的（含未付）沿用旧快照。重新结算 → 新支付单 → 新费率。

### 6.4 月结（仅 escrow_split 且费率 > 0）
- 每笔费用写 `fee_accruals`；按月汇总 `settlement_batches`，**按 (chain_id, token_address, payout_address) 分组**。
- **链上资金来源**：月结提取的是**合约内累计的平台费/社区费余额**，**不是二次向买家/卖家收费**。
  - `fee_accruals` 记录「合约内这笔钱属于谁」；`settlement_batches` 记录「月底从合约提了多少」。
  - **合约必须 emit `FeeAccrued(orderId, scope, payee, token, amount)` 事件**，BAI 据此对账。
- **退款冲销**：退款时写反向 `fee_accruals`（`kind='reversal'`，关联原计提）；未结算则净额冲减，已结算则计入下期调整。
- **活动取消特例**：可取消截止前取消 → 退款额 = 买家实付 − 平台费（= 净额 + 社区费，即**社区费照退、平台费留存**）；费用留在合约，归平台。截止后不可取消，走正常放款。
- `direct` 不产生计提。

---

## 7. 库存与名额（通用预占引擎）

### 7.1 库存下沉到可售项层
```
listing_variants        -- 商城 SKU（无规格商品建一个 is_default 的默认 variant）
  id, listing_id, name, price, stock, reserved_count, sold_count, is_default, created_at

event_ticket_types      -- 活动票种（免费活动 stock 可为 null 表示不限量）
  id, occurrence_id, name, price, stock, reserved_count, sold_count, source_option_id, created_at
```
可售量 = `stock − reserved_count − sold_count`（`stock IS NULL` 表示不限量）。

### 7.2 通用预占表（覆盖商城与活动）
```
inventory_reservations
  id, item_type(marketplace_listing|event_registration), ref_id, variant_id
  bill_item_id, quantity
  status(reserved|confirmed|released|expired)
  expires_at, created_at, updated_at
  -- ★ 部分唯一索引（关键修复）
  UNIQUE (bill_item_id) WHERE status IN ('reserved','confirmed')
```
- **加购不预占**；**结算时原子预占**（条件 `UPDATE ... WHERE stock − reserved_count − sold_count >= qty`），防超卖。
- **释放/确认幂等**（状态机）。
- 订单 TTL 到期 → `released`。
- **到期前若已检测到链上付款（split = `detected`）→ 延长预占**。
- 付款 `confirmed` → `confirmed`，`reserved_count −= qty`、`sold_count += qty`；可售归零 → 可售项 `sold`。
- **修复说明**：v1.1 的 `UNIQUE(bill_item_id)` 会导致「挂车释放后再结算」直接冲突，改为**部分唯一索引**。

### 7.3 防恶意占库存（轻量）
每用户每可售项限购数、结算/预占频率限制。

### 7.4 跨类目映射（★ P0 冻结，迁移脚本与预占引擎共用）

| `item_type` | `ref_id` | `variant_id` | 预占目标表 |
|---|---|---|---|
| `marketplace_listing` | `listing_id` | `listing_variants.id` | `listing_variants` |
| `event_registration` | **`occurrence_id`**（场次级 ID，非 `event_id`） | `event_ticket_types.id` | `event_ticket_types` |
| `task_escrow` | `task_id` | `0` | P7 再定 |

补充约定：
- `bill_items.variant_id`：商城存 `listing_variants.id`；活动存 `event_ticket_types.id`；任务/历史数据存**零 UUID**（`00000000-0000-0000-0000-000000000000`，即上表简写的 `0`）。
- **活动名额按场次独立**：`occurrence_id` 是场次级 ID，同一活动多场次名额互不影响。
- **无规格商品**：建 1 个 `is_default=true` 的默认 variant，所有无规格商品统一走默认 variant。

---

## 8. 多代币 / 多链 / 地址

```
community_token_settings        -- ★ 每社区单链单代币（本期范围锁定）
  community_id pk, chain_id, token_address, token_symbol, decimals, updated_at

token_whitelist                 -- 平台超管维护
  chain_id, token_address, symbol, decimals, enabled

user_wallet_bindings            -- ★ 智能账户 ↔ 买家映射（见 §11.3）
  user_id, chain_id, payer_address, semi_user_id, bound_at, verified
```
- `token_address / chain_id / decimals` 是 `payment_orders` 与 `payment_splits` 的**一等参数**，并**快照到 bill**（结算后不再读社区最新配置）。
- 不再硬编码 `NT_TOKEN`（`services/alchemy.ts#L5`）。
- **白名单限制**：仅标准 ERC20；**禁止 fee-on-transfer / 通缩 / rebasing 代币**。
- **配置权限**：`token_whitelist` 仅平台超管；`community_token_settings` 仅社区总管理员，且代币必须在白名单内。
- **收款地址校验**：首次绑定需**签名验证或小额验证**；变更需**二次确认 + 通知**（轻量，不做延迟队列）。
- **多链 payout**：`payout_address` 必须按 `(chain_id, token_address)` 配置，**不能单行一个地址**。
- **本期范围**：每社区**单链单代币**；同一社区内多代币不在本期。

---

## 9. 数据模型（最终）

```
bills
  id, community_id, buyer_id
  payment_mode_snapshot, chain_id, token_address, decimals        -- 快照
  status(open|checkout|confirming|partially_paid|paid|refunding|refunded|cancelled|expired)   -- ★ 含 confirming
  total_amount, currency, expires_at, created_at, updated_at

bill_items
  id, bill_id, item_type(marketplace_listing|event_registration|task_escrow)
  ref_id, variant_id UUID NOT NULL DEFAULT 零 UUID                   -- ★ 避免 NULL 唯一失效（UUID 不能直接写 0）
  community_id, seller_id, title_snapshot, unit_price, quantity, amount
  validity(valid|invalid_sold|invalid_expired|invalid_removed|invalid_price_changed|unavailable)
  validity_checked_at, snapshot jsonb, payment_order_id
  status(active|checked_out|cancelled)                              -- ★ P0 定：在车内 / 已结算 / 已取消
  fulfillment_status(null|pending_shipment|shipped|completed)      -- ★ 仅商城
  UNIQUE(bill_id, item_type, ref_id, variant_id)

payment_orders
  id, bill_id, buyer_id, payee_user_id, payee_address
  scope, bearer, chain_id, token_address, decimals
  amount, fee_snapshot jsonb
  status(created|awaiting|confirming|partially_confirmed|confirmed|refunded|expired|cancelled)   -- ★ 含 confirming 中间态
  expires_at, created_at, updated_at

payment_splits
  id (= SEMI anchor 或合约事件定位键), payment_order_id
  role(escrow_in|payout|refund)                                    -- ★ P0 冻结
  to_address, amount, chain_id, token_address, decimals
  status(created|awaiting|detected|confirmed|reorged|expired|cancelled)   -- ★ 单一状态字段
  tx_hash, sender_address, is_payer_match, block_number, confirmations, confirmed_at
  paid_amount_wei, remaining_amount_wei
  -- 已删除 finality_status（与 status 冗余）
  -- direct 模式：仅 payout（买家→卖家）
  -- escrow_split：escrow_in（付款方→合约）+ payout/refund（合约内部转账）
  -- 费用不是 split，只走 fee_accruals 记账

payment_split_transactions
  id, payment_split_id, tx_hash, log_index
  from_address, to_address, amount_wei
  block_number, block_hash, confirmations, status                  -- ★ block_hash
  UNIQUE(tx_hash, log_index)

inventory_reservations          -- §7.2
listing_variants / event_ticket_types   -- §7.1
refund_orders
  id, bill_id, payment_order_id, split_id, amount, reason
  status(requested|approved|rejected|processing|completed|failed)
  refund_tx_hash, refund_split_id, operator, evidence, created_at, updated_at
fee_accruals
  id, payment_order_id, kind(accrual|reversal), reversal_of
  scope(marketplace|event|task)                                    -- ★ 类目
  fee_type(platform|community), bearer, payout_address             -- ★ 费用归属（P0 补：否则无法区分平台费/社区费）
  token_address, chain_id, amount, status(pending|settled), settlement_batch_id
settlement_batches
  id, period(YYYY-MM), chain_id, token_address, payout_address, total_amount, status, tx_hash, settled_at
chain_scan_checkpoints          -- ★ 按链+代理，不按 token
  chain_id, remark_proxy_address, last_scanned_block, updated_at
reorg_checks                    -- ★ reorg 复查进度
  chain_id, last_rechecked_block, updated_at
chain_confirmation_config       -- ★ 确认数阈值
  chain_id, small_amount_threshold, small_confirmations, large_confirmations, reorg_recheck_blocks
idempotency_keys
payment_events                  -- 状态变更审计
user_wallet_bindings            -- §8

transactions            += payment_split_id, bill_id, confirmations, block_hash
task_info               += escrow_status, escrow_funded_at
communities             += payment_mode, billing_enabled
```

约束要点：
- `payment_split_transactions (tx_hash, log_index)` 唯一。
- `payment_splits.tx_hash` 部分唯一（`WHERE tx_hash IS NOT NULL`）：一笔链上 tx 只归属一个 split，防重复入账。
- `payment_orders` 活跃分组唯一：`(bill_id, COALESCE(payee_user_id, 零 UUID), payee_address, chain_id, token_address, scope, bearer) WHERE status IN ('created','awaiting','confirming','partially_confirmed')`，保证结算幂等（`payee_user_id` 可为 NULL，必须 `COALESCE`）。
- `inventory_reservations`：`UNIQUE(bill_item_id) WHERE status IN ('reserved','confirmed')`。
- `bill_items.variant_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'`（零 UUID 即 §7.4 所说的 `0`；UUID 类型不能直接写 `0`，避免 Postgres NULL 不参与唯一）。
- 金额字段一律 `NUMERIC(30,0)` 代币最小单位整数，与 `transactions.amount` 一致。
- 费率 `CHECK`：社区 `0..2000`、平台 `0..3000`。

---

## 10. 对账引擎

`verifyPaymentSplit(splitId)`：

1. **锚点查链**：`getLogs(REMARK_PROXY, topics=[RemarkSaved, keccak256(pool_uuid), keccak256(task_uuid)])`。
2. **多 Transfer 匹配规则（★ 写死，P1 直接编码）**：遍历 `receipt.logs`：
   - 过滤 `log.address == split.token_address` 且 `topics[0] == Transfer` 事件签名；
   - 在结果中筛选 `to == split.to_address` 且 `value == split.amount`；
   - **0 条** → 异常队列（`underpaid` / `wrong_token`）；
   - **1 条** → 驱动 split 状态，并写 `payment_split_transactions`；
   - **≥2 条** → 异常队列（`duplicate_paid` / `suspicious`），**不自动入账**；
   - **有锚点但无任何匹配 Transfer** → 异常队列（`remark_missing`）。
   - **全部匹配都写入 `payment_split_transactions`**（`(tx_hash, log_index)` 唯一，天然幂等），但**只有唯一精确匹配那条驱动状态**。
3. **附加校验**：`receipt.status == 1`；`from` 属于买家绑定钱包 → `is_payer_match = true`；不符 → **异常队列**，不自动入账。
4. **最终性（两态）**：
   - 首次命中 → `detected`；副作用**只维持 reserved**，UI「已检测到付款，等待确认」。
   - 达确认数阈值（`chain_confirmation_config`）→ `confirmed`；**此时才触发不可逆副作用**。
5. **级联规则（定稿）**：

| split 状态 | order | bill |
|---|---|---|
| 全部 `awaiting` | `awaiting` | `open` / `checkout` |
| 任一 `detected` | `confirming` | `confirming` |
| 部分 `confirmed` + 部分 `detected` | `confirming` | `confirming` |
| 全部 `confirmed` | `confirmed` | `paid` |
| 部分 `confirmed`，无 `detected` | `partially_confirmed` | `partially_paid` |
| 任一 `reorged` | 冻结 | 冻结 |
6. **reorg 检测（机制）**：
   - 定时任务按 `reorg_checks` 复查**最近 N 块**内已记录 tx 的 receipt，比对 `block_hash`；不一致 → `reorged` + 冻结 + 补偿队列。
   - 已触发副作用的订单进补偿队列（人工/自动）。
7. **副作用分发**（`confirmed` 后）：库存/名额 `reserved-- / sold++`；活动报名生成**报名凭证**；任务质押 `escrow_status='funded'`。
8. **通知**：买卖双方。

**三重触发**：① SEMI 回跳；② 前端轮询；③ 定时兜底扫链（`chain_scan_checkpoints`）。
**安全**：锚点由服务端生成；回跳参数**不信任**，仅作提示；`verify` 限流。

---

## 11. 与 SEMI 的接口约定（★ 硬性依赖）

### 11.1 固定金额付款页（最高优先级）
> SEMI `/transfer` 支持「固定付款」：`to / amount / token / chain` 由 URL 锁定，**用户只能「付款」或「取消」**。这一项落地后，少付/多付/付错在正常路径上**不可能**。

### 11.2 回跳
- 成功：`return_url?status=success&tx_hash=...&chain_id=...&order_ref=...&state=...&payer_address=...&semi_user_id=...&sig=...`
- 失败 / 取消 / 多签：见附录 A.4。
- `return_url` 必须命中调用方 OAuth app 的 `redirect_uris` 白名单。

### 11.3 签名校验与地址映射（★ 本次补充）
- **算法**：`sig = HMAC_SHA256(client_secret, 除 sig 外按 key 升序拼接的 query)`，使用该 OAuth app 的 `client_secret`。
- **BAI 侧验签**：失败 → 忽略回跳（仅作提示，最终以链上为准）。
- **防重放**：`state` 由 BAI 生成并入库，含 nonce + 过期时间；回跳校验 `order_ref` + `state` 匹配且未过期、未使用。
- **地址映射**：SEMI 回传 `payer_address`（智能账户）+ `semi_user_id`；BAI 写 `user_wallet_bindings`。
  - 首次绑定：验签 + 可选小额验证 → `verified=true`。
  - 后续：`payer_address` 与绑定一致 → `is_payer_match=true`；不一致 → 异常队列。
- **密钥轮换**：`client_secret` 由 OAuth app 管理，轮换时新旧双读过渡期（BAI 配置支持多 secret）。

### 11.4 锚点原子性
- SEMI 应保证 **remark 与 transfer 同一 tx**（或提供可靠服务端回调）。
- BAI fallback：回跳 `tx_hash` + `to` + `amount` + 时间窗辅助匹配，**仅兜底，不作主依据**。

### 11.5 BAI 调用参数
`chain_id`、`token_address`、`to`、`amount`（★ **十进制代币单位字符串**，如 `200` / `0.5`；SEMI 内部走 `parseUnits(amount, decimals)`，见附录 A.3）、`pool_uuid`=split.id、`task_uuid`=split.id、`memo`（非空）、`metadata`、`fixed_amount=true`、`order_ref`、`state`、`return_url`。

> **单位约定（P0 修正）**：**DB 内一律存代币最小单位整数**（`NUMERIC(30,0)`）；**传给 SEMI 的 `amount` 是十进制代币单位字符串**。两侧转换由 BAI 负责，禁止用 JS `Number` 参与换算（走 `BigInt` / 字符串）。

---

## 12. 前端 UI 需求

### 12.1 购物车
- 入口：商品详情、活动详情「加入购物车」；按**收款方分组**展示；不同收款方提示「需分 N 笔付款」；失效项置灰 + 原因 + 一键移除；服务端持久化，可长期挂单。

### 12.2 结算页
- 分组、每笔金额、收款方；抽成明细（`direct` 显示「无服务费」）。

### 12.3 付款进度弹窗（核心）
- 点击付款 → 打开 SEMI 新窗口（固定金额页）+ 弹窗轮询。

**状态 → UI 文案映射（定稿）**：
| order 状态 | UI 文案 |
|---|---|
| `awaiting` | 「未付款」 |
| `confirming` | 「已检测到付款，等待确认」 |
| `confirmed` | 「已收款 ✅」 |
| `partially_confirmed` | 「部分已确认，等待其余确认」 |
| 冻结（`reorged`） | 「异常处理中」 |
- **未付款 → 三选一**：① 再次尝试付款 ② 挂到购物车（释放预占，回 `open`）③ 取消。
- **轮询约定**：间隔 3–5s，上限 5 分钟；**SEMI 窗口被浏览器拦截** → 提供「点击打开」链接；**关窗后**可通过账单中心「继续付款」。
- **降级**：若 SEMI 固定金额页不可用 → 强提示核对金额/地址后再跳转（仍以链上精确校验兜底）。

### 12.4 账单中心
- 历史账单：条目、状态、金额、链上 tx 链接；未付/部分付可「继续付款」；每笔支付单可下载**收据**；**活动报名凭证（含二维码）**可查看。

### 12.5 金额明细展示
**任务发布者（`payer_gross_up`）**：
```
领取人到手 50 / 平台服务费 X / 社区服务费 Y / 你需支付 Z = 50 + X + Y
```
**商城卖家（`payee_bears`）**：
```
买家支付 200 / 平台服务费 X / 社区服务费 Y / 你实际入账 W = 200 − X − Y
```
> `direct` 下 rp = rc = 0，结构保留（显示「无服务费」）。

### 12.6 社区抽成设置页
仅**社区总管理员**可见可改；三类目独立输入；前端提示封顶 20%；展示最近变更记录。

### 12.7 退款（UI）
未付款可直接取消；已付款发起退款申请（`refund_orders`），状态机流转；标注「链上不可逆，`direct` 下平台仅协调，不垫付」。

### 12.8 商城履约（轻量）
卖家可标记 `pending_shipment → shipped → completed`；买家可确认收货；退款申请带履约上下文。

### 12.9 超管异常队列
类型：`underpaid / overpaid / duplicate_paid / payer_mismatch / reorged / remark_missing / needs_refund / unmapped_payer`。能力：查看 bill/order/split/tx/链上日志、手动重试 verify、人工退款、冻结、标记异常。人工操作写 `payment_events`。

---

## 13. 端到端流程

### 13.1 主路径
1. 卖家发布商品 → 建 `listing_variants`（含 `stock`、单价、可选下架时间）。
2. 买家加购 → `bill_item`（含 `variant_id`、`quantity`，快照，**不预占**）。
3. 结算（`POST /api/bills/:id/checkout`，或 `direct=true` 立即付款走同一引擎）：
   - ① 校验有效性（status / 可售量 / 过期 / 价格）
   - ② 按**分组键**聚合 → `payment_order`：`(payee_user_id, payee_address, chain_id, token_address, scope, bearer)`
   - ③ 按 `payment_mode` 生成 splits（direct：1 笔给卖家）
   - ④ 原子预占（写 `inventory_reservations`）；写锚点、金额、代币/链快照
   - ⑤ 返回 SEMI 固定金额链接
4. 前端打开 SEMI + 弹窗轮询。
5. 买家付款 → 链上 `Transfer` + `RemarkSaved(anchor)`。
6. 回跳 → 触发 verify；轮询/定时兜底。
7. `verifyPaymentSplit` → `detected` →（确认数达标）`confirmed` → 级联。
8. 副作用（库存/名额/凭证/质押）+ 通知。

### 13.2 分支
| 分支 | 处理 |
|---|---|
| 未付款 | 三选一（重试 / 挂购物车 / 取消） |
| 少付 / 多付 / 付错 | 固定金额页后正常路径不可能；异常进队列，不自动入账 |
| 重复付款 | `(tx_hash, log_index)` 记录；重复进队列 |
| 过期失效 | 展示 / 结算 / 确认**三处**校验 |
| 竞态：TTL 过期但已 detected | **延长预占**；已释放则 `needs_refund` + 通知 |
| 竞态：超卖 | 原子预占拦截；失败项标 `unavailable` |
| reorg | `block_hash` 复查 → `reorged` + 冻结 + 补偿队列 |
| 多收款方 | 多 order 逐个付；可续付 |
| 多 split 部分确认 | order `partially_confirmed`；全部确认才 `confirmed` |
| 关窗 / 回跳失败 | 定时兜底扫链 |
| 卖家拒绝退款 | 限制发布 / 信誉标记 / 平台介入标记 |

### 13.3 参照成熟平台
| 平台 | 借鉴点 |
|---|---|
| 淘宝 | 购物车按店铺分组结算 |
| Shopify | 库存预占 + TTL 释放 |
| Stripe | Idempotency-Key、PaymentIntent；Destination charges vs Separate charges & transfers |
| 微信支付 | 订单超时关闭 + 异步通知/轮询双保险 |

---

## 14. 移除的手工逻辑

| 位置 | 处理 | 阶段 |
|---|---|---|
| 商城 `confirm-sold` | 对账自动触发（保留超管应急兜底） | P6 |
| 活动报名手工确认 | 对账自动触发 | P6 |
| 任务 `markTransferCompleted` | **推迟到 P7**（任务必须先有质押托管） | P7 |

> **重要**：任务**不进入 P6 的 direct 迁移**。direct 下「发布者直付领取人」不是托管；「付给平台」平台即成托管方。任务资金流必须等 `escrow_split` + 质押（P7）。

---

## 15. 后端 API 清单

**账单 / 购物车**
- `GET /api/bills/current?communityId=`
- `POST /api/bills/:id/items`、`DELETE /api/bills/:id/items/:itemId`
- `POST /api/bills/:id/checkout`（支持 `direct=true` → **立即付款**，内部同一结算引擎）
- `POST /api/bills/:id/hold`（挂车：释放预占，回 `open`）
- `GET /api/bills/:id`、`GET /api/bills?scope=mine`、`POST /api/bills/:id/cancel`

**支付**
- `GET /api/payment-orders/:id`、`POST /api/payment-orders/:id/verify`、`POST /api/payment-orders/:id/retry`

**费率 / 代币**
- `GET/PUT /api/communities/:id/fee-settings`（仅社区总管理员）
- `GET /api/communities/:id/fee-rate-changes`
- `PUT /api/communities/:id/token-settings`（仅社区总管理员，校验白名单）
- `GET/PUT /api/admin/token-whitelist`（仅平台超管）

**履约 / 退款**
- `POST /api/bills/:id/items/:itemId/fulfillment`（卖家）
- `POST /api/bills/:id/refund-request`

**超管**
- `GET /api/admin/anomalies`、`POST /api/admin/splits/:id/reverify`

---

## 16. 边界 / 风险

1. **链上不可逆**：取消仅在未付款阶段；已付款只能退款。
2. **付款人身份**：不支持代付；`sender` 必须属于买家绑定钱包（`user_wallet_bindings`）。
3. **精度**：最小单位整数字符串；前端 BigInt；取整顺序见 §6.1。
4. **最终性**：`detected → confirmed`；不可逆副作用在 `confirmed` 后；reorg 靠 `block_hash` 复查。
5. **回跳安全**：白名单 + 验签 + `state` 防重放 + verify 限流。
6. **购物车范围**：按 (买家, 社区) 建车。
7. **代币风险**：白名单，禁 fee-on-transfer / rebasing。
8. **分组正确性**：不同链/代币/类目/承担方向**不可合并**。
9. **每社区单链单代币**（本期范围）。
10. **灰度/回滚**：`communities.billing_enabled`；旧订单兼容；P0 迁移含回滚脚本；关闭时未完成订单 drain 策略。
11. **迁移旧数据**：旧商品默认建 1 个默认 variant、`stock=1`；旧手工确认订单**只读**。

---

## 17. 分阶段交付

| 阶段 | 内容 | 依赖 |
|---|---|---|
| P0 | 迁移：`listing_variants`、`event_ticket_types`、通用 `inventory_reservations`（部分唯一索引）、社区代币配置、`token_whitelist`、`user_wallet_bindings`、费率表(含 cap)、bills/bill_items/payment_orders/payment_splits/`payment_split_transactions`(含 block_hash)、`idempotency_keys`、`payment_events`、`chain_scan_checkpoints`、`reorg_checks`、`chain_confirmation_config`、现有表扩展 | 无 |
| P1 | 对账引擎 `verifyPaymentSplit`（多代币、精确金额、两态最终性、**reorg 复查**、级联、异常队列） | P0 |
| P2 | 有效性引擎 + 通用预占 + 结算分组 + 抽成计算与快照 | P0 |
| P3 | 后端 API（购物车/账单/支付单/结算/verify/费率/代币/履约/退款/超管） | P1,P2 |
| P4 | 前端：购物车、结算、付款弹窗、三选项、账单中心、费率设置、金额明细、收据、履约、退款 | P3 |
| P5 | **SEMI 固定金额页 + return_url + 签名** + 回跳处理 + 定时兜底 + reorg 任务 | P4 |
| P6 | 商城 + 活动迁移（自动收款）+ 移除手工确认 | P5 |
| P7 | 任务质押（`task_escrow`）+ `escrow_split` + 合约 + 月结 + 移除任务手工标记 | P6 |

---

## 18. 验收标准

1. 买家付款后**无需人工操作**，卖家 ≤ 30 秒内看到「已收款」，金额/订单/收款方正确。
2. 未付款/关窗不误判；提供三选一。
3. 多收款方按分组键拆单；同组合并；不同链/代币/类目/方向不误合并。
4. 售罄/下架/过期项不可付并给出原因。
5. 并发结算下库存/名额不为负（不超卖）。
6. 抽成：三类目独立；两方向计算与展示正确；改费率只影响新支付单；封顶 20%；仅总管理员可改；**活动社区为收款方时社区费为 0**。
7. `direct` 下费率 0，买家全额直付卖家，1 笔 gas。
8. **reorg**：已确认 tx 被重组 → 系统冻结 + 补偿队列。
9. **少付/多付/付错**：固定金额页后正常路径不出现；构造异常被识别入队。
10. **重复付款**：第二笔 tx 被记录并进队列。
11. **remark 缺失**：能被发现并进队列。
12. **TTL 过期后付款**：预占被延长或触发 `needs_refund` + 通知。
13. **活动名额超卖**：并发报名下名额不为负。
14. **SKU 库存**：多规格商品各规格库存独立正确。
15. **退款**：防重复；`fee_accruals` 正确冲销；库存/名额回滚规则生效；退款 tx 经锚点验证。
16. **权限**：非本人无法查看账单；非管理员无法改费率/代币配置；verify 限流生效。
17. **月结**：费用按 (chain, token, payout_address) 分组可对平。
18. **对平脚本**：每日校验 `bill.total = Σorders = Σsplits = Σtx`，不平入队。

---

## 19. 待定项（转 issue tracker，不阻塞开工）

1. `escrow_split` 合约地址与分账执行细节（质押阶段）。
2. 退款审批规则与 `direct` 下是否垫付（当前：仅协调）。
3. 社区费率是否按月限改（当前：不限，仅审计）。
4. 确认数阈值具体数值（由 `chain_confirmation_config` 配置）。
5. 活动报名表单/核销完整功能（当前仅生成报名凭证）。
6. 异常队列处理 SLA 与运营规则。

---

## 20. 外部审查吸纳记录

### 20.1 v1.1 吸纳（第一轮）
✅ 采纳：SEMI 固定金额页、任务推迟 P7、`payment_split_transactions`、`variant_id`、`inventory_reservations`、两态最终性、精确金额校验、分组键、快照、代币白名单、幂等键、扫链 checkpoint、付款人校验、退款单、异常队列、收据、限购。
⚖️ 轻量：月结（`fee_accruals`，不做复式记账）、灰度（单开关）、地址变更（审计+通知）、回跳（白名单+限流，不做签名 state）。
❌ 不采纳：KYC/AML/税务、复式记账总账、争议仲裁、独立监控平台、代付。

### 20.2 v1.2 吸纳（第二轮，7 项真漏洞）
1. ✅ **通用库存模型**：库存下沉 `listing_variants` / `event_ticket_types`；`inventory_reservations` 改为 `(item_type, ref_id, variant_id)`，商城与活动共用预占引擎。
2. ✅ **部分唯一索引**：`UNIQUE(bill_item_id) WHERE status IN ('reserved','confirmed')`，修复「释放后无法再预占」。
3. ✅ **order 中间态**：新增 `partially_confirmed` + 明确级联规则（§10.5）。
4. ✅ **多规格 SKU**：`listing_variants`，无规格用默认 variant。
5. ✅ **reorg 检测机制**：`block_hash` + `reorg_checks` 定期复查最近 N 块（§10.6）。
6. ✅ **SEMI 签名验证**：HMAC(`client_secret`) + `state` 防重放 + `user_wallet_bindings` 地址映射（§11.3）。
7. ✅ **退款闭环**：`fee_accruals` 反向冲销 + 库存/名额回滚 + 退款 tx 走锚点对账（§6.4、§12.7）。

**轻量约定（两行写清，不扩写）**：每社区单链单代币（§8）、立即付款走 `direct=true` 同一引擎（§15）、`fulfillment_status` 轻量（§12.8）、API 权限标准中间件（§4）、金额用最小单位整数字符串（§6.1）、活动社区为收款方时社区费强制 0（§6.1）。

**P2 细节已写入但不展开**：`variant_id NOT NULL DEFAULT 0`、`paid_amount_wei/remaining_amount_wei`、`chain_scan_checkpoints` 按链+代理、对平脚本、异常队列 SLA、旧数据迁移、前端轮询约定、`tax` 仅预留不启用。

### 20.3 v1.2-final 定稿（第三轮，P0 前置 7 项冻结）

**业务事实澄清**：三种场景资金流**都是托管式**（详见 §5.4）。

| # | 定稿项 | 落点 |
|---|---|---|
| 1 | escrow_split 改为**每 order 恒 1 笔（付款方→合约）**，合约内部分账，费用留合约月提 | §5.2、§5.4 |
| 2 | `payment_splits.role` 冻结为 **`escrow_in` \| `payout` \| `refund`**；删除 `platform_fee` / `community_fee`（费用只走 `fee_accruals`） | §9 |
| 3 | 月结资金来源 = 合约内累计余额；合约须 emit **`FeeAccrued`**；活动取消特例（社区费照退、平台费留存） | §6.4 |
| 4 | `payment_orders` / `bills` 增 **`confirming`** 中间态 + 级联表 + UI 映射 | §9、§10.5、§12.3 |
| 5 | 对账引擎**多 Transfer 匹配规则写死**（0 / 1 / ≥2 条 + `remark_missing`） | §10.2 |
| 6 | `ref_id` / `variant_id` **跨类目映射冻结**（含 `occurrence_id` 场次级、默认 variant） | §7.4 |
| 7 | 合并 `status` 与 `finality_status` → **保留单一 `status`** | §9 |

> **本版为最终版。** 其余项（新用户首次 binding 细节、异常队列人工确认、活动表单核销、异常 SLA）转 issue tracker，不阻塞 P0/P1。

### 20.4 P0 建表期间的事实修正（3 处，均为核对代码后发现的写错，非新决策）

| # | 原写法（错） | 修正 | 依据 |
|---|---|---|---|
| 1 | 传给 SEMI 的 `amount` 是「最小单位整数字符串」 | SEMI `amount` 是**十进制代币单位字符串**；DB 侧才是最小单位整数，转换由 BAI 负责 | `semi/utils/SafeSmartAccount/operation.ts#L45`、`#L63-L71`（`parseEther` / `parseUnits(amount, decimals)`）；现有前端 `String(listing.price)` 也是十进制 |
| 2 | `fee_accruals` 只有 `scope`，无法区分平台费/社区费 | 补 `fee_type(platform\|community)` + `payout_address`；`scope` 明确为类目 | §6.1 两类费用、§12.5 分开展示、附录 B `FeeAccrued(…, scope, payee, …)` |
| 3 | `bill_items.variant_id NOT NULL DEFAULT 0` | `UUID NOT NULL DEFAULT 零 UUID`（UUID 类型不能直接写 `0`） | Postgres UUID 输入不接受 `"0"` |

**建表时补充的约定（已写入 §9）**：`bill_items.status(active\|checked_out\|cancelled)`；`settlement_batches.tx_hash`；`payment_splits.tx_hash` 部分唯一；`payment_orders` 活跃分组唯一索引。

**迁移文件**：`mycoseed-backend/db/migrations/034_billing_config.sql`、`035_billing_core.sql`、`036_billing_alter_existing.sql`；回滚见 `db/migrations/rollback/`（执行顺序 034 → 035 → 036，回滚反向）。

---

# 附录 A：SEMI 侧改动说明（可直接交付 SEMI 开发）

> 目标文件：`semi/semi-app/pages/transfer.client.vue`（核心）
> 关联：`utils/config.ts`（`REMARK_PROXY_ADDRESS`）、`utils/oauth.ts`、`pages/oauth/apps.client.vue`（`redirect_uris`）、`utils/semi_api.ts`
> 改动量：约 3 处逻辑 + 1 组新参数 + 1 处模板只读控制。**全部向后兼容。**

## A.1 现状（基线事实）

| 项 | 现状 | 位置 |
|---|---|---|
| URL 参数解析 | `to / amount / chain_id / token_address / metadata / pool_uuid / task_uuid / memo / receiver_remark`（`task_id` 旧名兼容） | `initForm()` L594–L678 |
| 锚点写链 | 有 `pool_uuid+task_uuid` → `poolId=taskId=keccak256(uuid)`；否则有备注则随机 uuid | `handleTokenTransfer()` L521–L549 |
| remark 条件 | `proxyAddress && poolId && taskId && hasAnyRemark` → `optionalCalls: saveRemark(...)` | L540–L549 |
| 转账 / 上传 | `transfer()`/`transferErc20()`；`uploadTransactionWithGasCredits()`/`uploadTransaction()` | L552–L578 |
| **付款后跳转** | **`router.push("/")`** ← 替换点 | **L585** |
| 多签 | `isMultisigMode`，走提案 | L289、L700+ |
| 金额/地址可改 | **可改** | L46–L103、L364–L369 |

## A.2 新增查询参数

| 参数 | 类型 | 说明 |
|---|---|---|
| `fixed_amount` | `"true"` \| 缺省 | 固定金额模式：锁定 `to/amount/token_address/chain_id`，UI 只读 |
| `return_url` | URL | 付款后回跳，**必须命中白名单** |
| `order_ref` | string | 业务单号（`payment_split.id`），原样回传 |
| `state` | string | 随机串（防重放/串单），原样回传 |

> `pool_uuid`/`task_uuid`/`memo` 沿用：BAI 传 `pool_uuid = task_uuid = split.id`，`memo` 非空。

## A.3 改动点 1：固定金额模式

1. `FormState` 增 `fixedAmount: boolean`（L242–L258）。
2. `initForm()`：`formState.fixedAmount = route.query.fixed_amount === "true"`。
3. 固定模式下**强校验** `to` 合法、`amount>0`、`token_address` 命中 `getTokenClass()`、`chain_id ∈ chainMap`；任一不满足 → **不进入付款步骤**。
   - ★ `amount` 语义沿用现状：**十进制代币单位字符串**，由 `parseUnits(amount, decimals)` 换算为链上最小单位；固定模式只是**锁定不可编辑**，不改变单位。
   - ★ 建议在固定模式下同时锁定 `decimals` 来源（`token_address` 对应 `getTokenClass()`），避免金额被按错误精度换算。
4. 模板只读（L46–L103）：金额/地址输入加 `:disabled="formState.fixedAmount"`；代币 `USelect` 加 `:disabled`；隐藏切链入口。
5. 按钮：主「确认付款」，副「取消」。

## A.4 改动点 2：回跳

替换 L585 `router.push("/")`：

```
# 成功
{return_url}?status=success&tx_hash={hash}&chain_id={id}&order_ref={ref}&state={s}&payer_address={smartAccount}&semi_user_id={uid}&sig={hmac}
# 失败
{return_url}?status=failed&order_ref={ref}&state={s}&error={enc(msg)}&sig={hmac}
# 取消（handleBack）
{return_url}?status=cancelled&order_ref={ref}&state={s}&sig={hmac}
# 多签（提案创建后）
{return_url}?status=proposed&proposal_id={id}&order_ref={ref}&state={s}&sig={hmac}
```
兜底：不传 `return_url` 时保持 `router.push("/")`。

## A.5 改动点 3：白名单与签名

- **白名单**：`return_url` 的 origin 必须命中调用方 OAuth app 的 `redirect_uris`（`pages/oauth/apps.client.vue`、`utils/oauth.ts`）；不匹配 → 拒绝跳转。
- **签名**：`sig = HMAC_SHA256(client_secret, 除 sig 外按 key 升序拼接的 query)`。BAI 用同一 secret 验签；失败即忽略回跳。
- BAI 仍**不信任**回跳参数，最终以链上锚点校验为准。

## A.6 示例 URL

```
https://semi.im/transfer
  ?chain_id=10
  &token_address=0x<NTToken>
  &to=0x<SellerAddress>
  &amount=200                          # ★ 十进制代币单位字符串（非最小单位）；SEMI 内部 parseUnits(amount, decimals)
  &pool_uuid=<split.id>&task_uuid=<split.id>
  &memo=BILL:<bill.id>
  &metadata=%7B%22bill_id%22%3A%22...%22%2C%22order_id%22%3A%22...%22%7D
  &fixed_amount=true&order_ref=<split.id>&state=<random>
  &return_url=https%3A%2F%2Fbai.example.com%2Fbilling%2Freturn
```

## A.7 兼容性清单

- [ ] 新参数全可选；不传时行为与现状一致。
- [ ] `pool_uuid/task_uuid/memo/receiver_remark/metadata` 语义不变。
- [ ] 非固定模式仍可编辑金额与地址。
- [ ] 其它 DApp 调用方不受影响。

## A.8 联调前置（BAI 侧）

- [ ] NT 代币已在 SEMI `getTokenClass()` 白名单。
- [ ] `REMARK_PROXY_ADDRESS[chain_id]` 已配置。
- [ ] OAuth app 已注册 BAI 回跳 origin 到 `redirect_uris`。
- [ ] BAI 生成并保存 `state`、`order_ref`，回跳时校验匹配。
- [ ] BAI 配置 `client_secret`（支持轮换双读）。

## A.9 SEMI 侧验收测试点

1. `fixed_amount=true` 时金额/地址/代币**不可编辑**，只能付款或取消。
2. `fixed_amount=true` 且参数非法 → **拒绝进入付款**并报错。
3. 成功 → 回跳带 `status=success` 与正确 `tx_hash`。
4. 失败 → `status=failed` + `error`。
5. 取消 → `status=cancelled`（或 BAI 超时兜底）。
6. `return_url` 不在白名单 → 拒绝跳转。
7. 多签 → `status=proposed` + `proposal_id`，无 `tx_hash`。
8. 不传 `return_url` → 行为同现状。
9. `pool_uuid/task_uuid` 存在时链上 `poolId/taskId == keccak256(split.id)`。
10. 回跳 `sig` 可用 `client_secret` 验签通过。

---

# 附录 B：托管合约事件约定（P7 落地，P0 仅冻结 `role` 枚举）

> `payment_splits.role` 枚举必须在 **P0** 冻结（见 §9）；合约实现与事件索引在 **P7** 落地。
> 托管模式下 `escrow_in` 走 SEMI 锚点对账；`payout` / `refund` 是合约内部转账，**只能靠合约事件对账**。

| 事件 | 触发 | 参数 | BAI 用途 |
|---|---|---|---|
| `EscrowIn` | 付款方 → 合约 | `orderId, payer, token, amount, ref` | 与 SEMI 锚点**双重确认** `escrow_in` split |
| `Payout` | 合约 → 收款方 | `orderId, payee, token, amount` | 对账 `payout` split |
| `Refund` | 合约 → 付款方 | `orderId, payer, token, amount` | 对账 `refund` split |
| `FeeAccrued` | 费用计提 | `orderId, scope, payee, token, amount` | 对账 `fee_accruals` |
| `SettlementWithdrawn` | 月度提取 | `batchId, token, amount, to` | 对账 `settlement_batches` |

**放款触发条件**：商城 = 买家确认收货；活动 = 可取消截止后；任务 = 发布者验收通过。

**取消 / 退款**：
- 商城：未发货前按业务规则。
- 活动：截止前可取消，退款额 = 买家实付 − 平台费（社区费照退、平台费留存）；截止后不可取消。
- 任务：未验收前按业务规则；**未完全发放部分按比例返还给发布者**。

**合约是唯一资金入口**：所有放款/退款均为合约内部转账；平台费/社区费留合约累计，按月批量提取（`SettlementWithdrawn`）。
