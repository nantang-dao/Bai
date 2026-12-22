<template>
  <div class="rounded-2xl border border-border bg-input-bg/60 p-3 text-sm">
    <div class="font-medium text-text-title mb-2">金额明细</div>

    <!-- direct 模式：点对点直付，费率恒为 0（结构保留，PRD §12.5） -->
    <template v-if="isDirect || !fee">
      <div class="flex justify-between text-text-body">
        <span>{{ isDirect ? '无服务费' : '待结算' }}</span>
        <span class="font-medium text-text-title">{{ fmt(gross) }} {{ symbol }}</span>
      </div>
      <p class="text-xs text-text-placeholder mt-1">
        {{ isDirect ? '点对点直付，平台与社区不收取服务费。' : '服务费将在结算时按社区费率计算。' }}
      </p>
    </template>

    <template v-else>
      <div
        v-for="row in rows"
        :key="row.label"
        :class="[
          'flex justify-between py-0.5',
          row.strong ? 'text-text-title' : 'text-text-body',
          row.divider ? 'border-t border-border mt-2 pt-2' : ''
        ]"
      >
        <span>{{ row.label }}</span>
        <span :class="row.strong ? 'font-bold' : 'font-medium'">
          {{ row.sign }}{{ fmt(row.value) }} {{ symbol }}
        </span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { FeeSnapshot } from '~/utils/api'
import { weiToToken } from '~/utils/display'

// 金额明细（PRD §12.5）：
//   payee_bears  → 买家支付 / 平台服务费 / 社区服务费 / 实际入账
//   payer_gross_up → 领取人到手 / 平台服务费 / 社区服务费 / 需支付
//   direct → 显示「无服务费」
const props = withDefaults(
  defineProps<{
    fee: FeeSnapshot | null
    mode?: 'direct' | 'escrow_split'
    decimals: number
    symbol?: string
    /** 当前用户是否是该笔的收款方（决定「你实际入账」/「卖家实际入账」） */
    isPayee?: boolean
    /** 无 fee 快照时的兜底总额（代币最小单位整数字符串） */
    grossFallback?: string
  }>(),
  {
    mode: 'direct',
    symbol: 'NT',
    isPayee: false,
    grossFallback: '0',
  }
)

const isDirect = computed(() => props.mode === 'direct')
const gross = computed(() => props.fee?.gross_amount ?? props.grossFallback)

const fmt = (v: string | number | null | undefined) => weiToToken(v, props.decimals)

interface AmountRow {
  label: string
  value: string
  sign: string
  strong?: boolean
  divider?: boolean
}

const rows = computed<AmountRow[]>(() => {
  const fee = props.fee
  if (!fee) return []
  if (fee.bearer === 'payee_bears') {
    return [
      { label: '买家支付', value: fee.gross_amount, sign: '' },
      { label: '平台服务费', value: fee.platform_fee, sign: '− ' },
      { label: '社区服务费', value: fee.community_fee, sign: '− ' },
      {
        label: props.isPayee ? '你实际入账' : '卖家实际入账',
        value: fee.payee_amount,
        sign: '',
        strong: true,
        divider: true,
      },
    ]
  }
  return [
    { label: props.isPayee ? '你到手' : '领取人到手', value: fee.net_amount, sign: '' },
    { label: '平台服务费', value: fee.platform_fee, sign: '+ ' },
    { label: '社区服务费', value: fee.community_fee, sign: '+ ' },
    {
      label: props.isPayee ? '付款方需支付' : '你需支付',
      value: fee.gross_amount,
      sign: '',
      strong: true,
      divider: true,
    },
  ]
})
</script>
