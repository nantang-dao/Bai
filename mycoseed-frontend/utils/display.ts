/**
 * 将 wei 值（字符串或数字）转换为人类可读的 token 数量
 * 链上 ERC20 的 amount 是 18 位精度的 wei 值，如 "120000000000000000000" 表示 120
 * @param wei  wei 值（字符串或数字）
 * @param decimals token 精度，默认 18
 * @returns 人类可读的 token 数量字符串，如 "120" 或 "120.5"
 */
export const weiToToken = (wei: string | number | undefined | null, decimals = 18): string => {
  if (wei === undefined || wei === null || wei === '') return '0'
  const str = String(wei)
  if (!str || str === '0') return '0'

  // 处理负数
  const isNeg = str.startsWith('-')
  const abs = isNeg ? str.slice(1) : str

  // 补零到至少 decimals+1 位
  const padded = abs.padStart(decimals + 1, '0')
  const intPart = padded.slice(0, padded.length - decimals)
  const fracPart = padded.slice(padded.length - decimals)

  // 去掉尾部多余的零
  const trimmedFrac = fracPart.replace(/0+$/, '')
  const result = trimmedFrac ? `${intPart}.${trimmedFrac}` : intPart
  return isNeg ? `-${result}` : result
}

// Mock 显示工具函数
export const formatAddress = (address: string) => {
  if (!address) return ''
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

export const displayBalance = (balance: bigint, decimals = 4, tokenDecimals = 18) => {
  const divisor = BigInt(10 ** tokenDecimals)
  const integerPart = balance / divisor
  const fractionalPart = balance % divisor
  
  if (fractionalPart === 0n) {
    return integerPart.toString()
  }
  
  const fractionalStr = fractionalPart.toString().padStart(tokenDecimals, '0')
  const trimmedFractional = fractionalStr.slice(0, decimals).replace(/0+$/, '')
  
  if (trimmedFractional === '') {
    return integerPart.toString()
  }
  
  return `${integerPart}.${trimmedFractional}`
}

export type RewardDisplayTask = {
  reward?: number | null
  transferredAt?: string | null
  rewardMode?: 'fixed' | 'range' | null
  rewardMin?: number | null
  rewardMax?: number | null
  taskInfo?: {
    rewardMode?: 'fixed' | 'range' | null
    rewardMin?: number | null
    rewardMax?: number | null
  } | null
}

/**
 * 任务积分展示：未发放的区间任务显示 min~max；已发放或固定显示最终/固定整数
 */
export const formatTaskRewardDisplay = (task: RewardDisplayTask | null | undefined): string => {
  if (!task) return '0'
  const mode = task.rewardMode || task.taskInfo?.rewardMode || 'fixed'
  const min = task.rewardMin ?? task.taskInfo?.rewardMin
  const max = task.rewardMax ?? task.taskInfo?.rewardMax
  const settled = Boolean(task.transferredAt)
  if (mode === 'range' && !settled && min != null && max != null) {
    return `${min}~${max}`
  }
  const reward = task.reward
  if (reward == null || Number.isNaN(Number(reward))) return '0'
  const n = Number(reward)
  return Number.isInteger(n) ? String(n) : String(n)
}

/**
 * 根据积分名称获取缩写
 */
export const getPointAbbr = (pointName: string | undefined): string => {
  if (!pointName) return 'PTS'
  if (pointName === '零废弃积分') return 'ZWP'
  if (pointName === '南塘豆') return 'NTD'
  if (pointName === '共学点') return '共学点'
  return pointName || 'PTS'
}

/**
 * 根据任务获取对应的积分符号
 * 优先用任务所属社区（communityId / taskInfo.communityId），再回退创建者社区
 */
export const getTaskRewardSymbol = async (
  task: any,
  communities?: any[],
  baseUrl?: string,
  memberCache?: Map<string, Promise<any>>
): Promise<string> => {
  try {
    const { getMemberById, getCommunities, getCommunityById, getApiBaseUrl } = await import('./api')

    if (!baseUrl) {
      baseUrl = getApiBaseUrl()
    }

    const communityId = task?.communityId || task?.taskInfo?.communityId || null
    if (communityId) {
      try {
        const communityList = communities || (await getCommunities())
        const fromList = communityList?.find((c: any) => String(c.id) === String(communityId))
        if (fromList?.pointName) return getPointLabel(fromList.pointName)
        const byId = await getCommunityById(String(communityId), baseUrl)
        if (byId?.pointName) return getPointLabel(byId.pointName)
      } catch (_) {}
    }

    if (!task?.creatorId) {
      return task?.currency === 'PTS' ? 'PTS' : '积分'
    }

    let creatorPromise = memberCache?.get(task.creatorId)
    if (!creatorPromise) {
      creatorPromise = getMemberById(task.creatorId, baseUrl)
      memberCache?.set(task.creatorId, creatorPromise)
    }
    const creator = await creatorPromise
    if (!creator || !creator.communities || creator.communities.length === 0) {
      return task?.currency === 'PTS' ? 'PTS' : '积分'
    }

    let communityList = communities
    if (!communityList) {
      communityList = await getCommunities()
    }

    const community = communityList.find((c: any) => creator.communities.includes(c.id))
    if (community && community.pointName) {
      return getPointLabel(community.pointName)
    }

    return task?.currency === 'PTS' ? 'PTS' : '积分'
  } catch (error) {
    console.error('Failed to get task reward symbol:', error)
    return task?.currency === 'PTS' ? 'PTS' : '积分'
  }
}

/**
 * 社区积分名称规范化：优先使用社区自定义名称，空值或通用占位统一回退为“积分”
 */
export const getPointLabel = (pointName?: string | null): string => {
  const name = typeof pointName === 'string' ? pointName.trim() : ''
  if (!name || name === '社区积分') return '积分'
  return name
}

/**
 * 积分价格展示：保留原有数字格式（千分位、最多两位小数），单位使用社区积分名称
 * 例：formatPointsPrice(12.5, 'NT') => '12.5 NT'；formatPointsPrice(0, '') => '0 积分'
 */
export const formatPointsPrice = (
  amount: number | string | null | undefined,
  pointName?: string | null,
  options?: { minFractionDigits?: number; maxFractionDigits?: number }
): string => {
  const label = getPointLabel(pointName)
  if (amount === null || amount === undefined || amount === '') return `0 ${label}`
  const n = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(n)) {
    const raw = String(amount).trim()
    return `${raw || '0'} ${label}`
  }
  const formatted = n.toLocaleString('zh-CN', {
    minimumFractionDigits: options?.minFractionDigits ?? 0,
    maximumFractionDigits: options?.maxFractionDigits ?? 2
  })
  return `${formatted} ${label}`
}
