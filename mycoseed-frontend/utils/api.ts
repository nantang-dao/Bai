import { apiUrl, resolvePublicApiBase } from './publicApiBase'

// ==================== 常量定义 ====================

// 默认社区 UUID（南塘，与后端迁移一致）
export const DEFAULT_COMMUNITY_UUID = '00000000-0000-0000-0000-000000000002'

// ==================== 数据类型定义 ====================

export interface ProofFile
{
  url: string
  hash:string
  name:string
  size:number
  type:string
}

export interface GPSData
{
  latitude:number
  longitude:number
  accuracy?:number  // 精度字段改为可选，不再使用
  timestamp:string
}

export interface ProofData
{
  description:string
  files:ProofFile[]
  gps?:GPSData
  submittedAt:string
}

/**
 * 活动数据结构
 */
export interface Activity {
  id: number
  name: string                    // 活动名称
  location: string                // 活动地点
  startTime: string              // 活动开始时间 (ISO 8601 格式)
  endTime: string                // 活动结束时间 (ISO 8601 格式)
  description: string            // 活动描述
  image: string                  // 活动封面图片 URL
  organizer: string              // 主办方
  participants: number           // 当前参与人数
  maxParticipants: number        // 最大参与人数
  status: 'upcoming' | 'ongoing' | 'ended'  // 活动状态
  tags: string[]                 // 活动标签
}

/**
 * 创建活动参数
 */
export interface CreateActivityParams {
  name: string
  description: string
  startTime: string
  endTime: string
  location?: string
  reward?: number
  maxParticipants?: number
  organizer?: string
  tags?: string[]
}

/**
 * 任务数据结构
 */
/**
 * 任务时间线状态项（记录所有状态变化）
 */
export interface TimelineStatus {
  status: 'unclaimed' | 'claimed' | 'unsubmit' | 'submitted' | 'under_review' | 'completed' | 'rejected' | 'resubmit' | 'reclaim'  // 状态值
  actorId?: string                              // 操作者ID
  actorName?: string                            // 操作者名称
  action?: string                               // 操作选项（如 '审核驳回'、'重新提交'、'重新发布' 等）
  reason?: string                               // 操作理由（如驳回原因、审核意见等）
  timestamp: string                             // 状态变化时间
}

export interface Task {
  id: string                     // 任务ID (UUID)
  activityId: number             // 所属活动ID
  title: string                  // 任务标题
  description: string            // 任务描述
  reward: number                 // 奖金（ETH）
  rewardMode?: 'fixed' | 'range'
  rewardMin?: number | null
  rewardMax?: number | null
  pointsMode?: 'db' | 'chain'
  communityId?: string | null
  participantLimit?: number | null // 参与人数上限（null 表示不限）
  rewardDistributionMode?: 'per_person' | 'total' // 奖励分配模式：每人积分或总积分
  proof?: string                 // 完成凭证
  proofConfig?: any              // 证明配置（提交要求）
  submissionInstructions?: string // 提交说明（备注）
  status: 'unclaimed' | 'claimed' | 'unsubmit' | 'submitted' | 'under_review' | 'completed' | 'rejected'  // 任务状态
  rejectReason?: string          // 驳回理由
  rejectOption?: 'resubmit' | 'reclaim' | 'rejected'  // 驳回选项（用于区分驳回类型）
  discount?: number              // 打折百分数
  discountReason?: string        // 打折理由
  creatorId?: string             // 创建者ID (UUID)
  creatorName?: string           // 创建者名称
  claimerId?: string             // 接单者ID (UUID)（单人任务）
  claimerName?: string           // 接单者名称（单人任务）
  assignedUserId?: string        // 指定参与人员ID（可选，如果指定，则只有该用户可以领取）
  participantsList?: Array<{    // 参与者列表（多人任务）
    id: string
    name: string
    claimedAt: string
    submittedAt?: string
    proof?: string
    status?: string
    transferredAt?: string     // 转账完成时间
  }>
  timeline?: TimelineStatus[]     // 任务时间线（状态数组，仅追加写入，通过最后一个元素获取最新状态）
  createdAt?: string             // 创建时间
  updatedAt?: string             // 更新时间
  startDate?: string             // 报名开始日期
  deadline?: string              // 报名截止日期
  submitDeadline?: string        // 提交截止日期
  claimedAt?: string             // 领取时间（单人任务）
  submittedAt?: string           // 提交时间（单人任务）
  completedAt?: string           // 完成时间
  transferredAt?: string        // 转账完成时间
  claimedCount?: number         // 多人任务已认领名额（列表页轻量字段）
  tags?: { id: string; name: string; colorHex: string }[]  // 任务标签
}

export interface TaskPlazaPage {
  items: Task[]
  nextCursor: string | null
  hasMore: boolean
}

// ==================== Mock 数据 ====================

const mockActivities: Activity[] = [
  {
    id: 1,
    name: 'ETH 上海黑客松 2025',
    location: '上海市浦东新区世纪大道 8 号',
    startTime: '2025-10-25T09:00:00+08:00',
    endTime: '2025-10-27T18:00:00+08:00',
    description: '为期三天的以太坊黑客松活动，汇聚全球优秀开发者，共同探索 Web3 的未来。',
    image: '/images/eth_logo.png',
    organizer: 'ETH 上海社区',
    participants: 156,
    maxParticipants: 300,
    status: 'upcoming',
    tags: ['区块链', '黑客松', 'Web3', 'DeFi']
  },
  {
    id: 2,
    name: '区块链技术分享会',
    location: '北京市朝阳区建国门外大街 1 号',
    startTime: '2025-10-20T14:00:00+08:00',
    endTime: '2025-10-20T17:00:00+08:00',
    description: '深入探讨区块链技术的最新发展，包括 Layer2、零知识证明等前沿技术。',
    image: '/images/eth_logo.png',
    organizer: '北京区块链协会',
    participants: 89,
    maxParticipants: 150,
    status: 'ongoing',
    tags: ['技术分享', 'Layer2', '零知识证明']
  },
  {
    id: 3,
    name: 'DeFi 开发者 Workshop',
    location: '深圳市南山区科技园南区',
    startTime: '2025-11-05T10:00:00+08:00',
    endTime: '2025-11-05T16:00:00+08:00',
    description: '手把手教你开发 DeFi 应用，从智能合约到前端开发全流程讲解。',
    image: '/images/eth_logo.png',
    organizer: '深圳 Web3 开发者社区',
    participants: 45,
    maxParticipants: 80,
    status: 'upcoming',
    tags: ['DeFi', 'Workshop', '智能合约', 'Solidity']
  },
  {
    id: 4,
    name: 'NFT 艺术展览',
    location: '杭州市西湖区文三路 138 号',
    startTime: '2025-09-15T10:00:00+08:00',
    endTime: '2025-09-17T20:00:00+08:00',
    description: '展示优秀的 NFT 艺术作品，探讨数字艺术与区块链的结合。',
    image: '/images/eth_logo.png',
    organizer: '杭州数字艺术馆',
    participants: 234,
    maxParticipants: 500,
    status: 'ended',
    tags: ['NFT', '艺术', '展览']
  },
  {
    id: 5,
    name: 'Web3 创业路演',
    location: '成都市高新区天府大道',
    startTime: '2025-11-12T13:00:00+08:00',
    endTime: '2025-11-12T18:00:00+08:00',
    description: '为 Web3 创业项目提供展示机会，与投资人面对面交流。',
    image: '/images/eth_logo.png',
    organizer: '成都创投联盟',
    participants: 67,
    maxParticipants: 120,
    status: 'upcoming',
    tags: ['创业', 'Web3', '投资', '路演']
  }
]

// 任务数据（从 localStorage 加载，不包含 mock 数据）
let tasks: Task[] = []

// 用户已领取的任务ID列表
let claimedTaskIds: number[] = []

// 从 localStorage 加载任务
const loadTasks = (): Task[] => {
  if (typeof window === 'undefined') {
    return []
  }
  
  try {
    const savedTasks = localStorage.getItem('tasks')
    if (savedTasks) {
      return JSON.parse(savedTasks) as Task[]
    }
  } catch (e) {
    console.warn('Failed to load tasks from localStorage:', e)
  }
  
  return []
}

// 初始化任务列表（从 localStorage 加载）
tasks = loadTasks()

// 将任务列表持久化到 localStorage，保持状态同步
const persistTasks = () => {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('tasks', JSON.stringify(tasks))
    } catch (e) {
      console.warn('Failed to save tasks to localStorage:', e)
    }
  }
}

// ==================== 交易记录和积分存储 ====================

// 交易记录存储（按用户ID存储）
const getTransactionsKey = (userId: number | string) => `transactions_${userId}`

/**
 * 获取用户的交易记录
 * @param userId 用户ID (string | number)
 */
export const getTransactions = async (userId: number | string): Promise<Transaction[]> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  
  if (typeof window === 'undefined') {
    return []
  }
  
  try {
    const key = getTransactionsKey(userId)
    const saved = localStorage.getItem(key)
    if (saved) {
      const transactions = JSON.parse(saved) as Transaction[]
      // 按时间倒序排列（最新的在前）
      return transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }
  } catch (e) {
    console.warn('Failed to load transactions from localStorage:', e)
  }
  
  return []
}

/**
 * 添加交易记录
 * @param userId 用户ID (string | number)
 * @param transaction 交易记录
 */
export const addTransaction = async (userId: number | string, transaction: Transaction): Promise<void> => {
  if (typeof window === 'undefined') {
    return
  }
  
  try {
    const key = getTransactionsKey(userId)
    const existing = await getTransactions(userId)
    
    // 生成新ID（使用当前最大ID + 1）
    const newId = existing.length > 0 
      ? Math.max(...existing.map(t => t.id)) + 1 
      : 1
    
    const newTransaction: Transaction = {
      ...transaction,
      id: newId
    }
    
    existing.unshift(newTransaction) // 添加到最前面
    
    localStorage.setItem(key, JSON.stringify(existing))
  } catch (e) {
    console.warn('Failed to save transaction to localStorage:', e)
  }
}

// 用户积分存储（按用户ID存储）
const getUserPointsKey = (userId: number | string) => `user_points_${userId}`

/**
 * 获取用户的社区积分
 * @param userId 用户ID (string | number)
 * @param communityId 社区ID
 */
export const getUserCommunityPoints = async (userId: string | number, communityId: number): Promise<number> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  
  if (typeof window === 'undefined') {
    return 0
  }
  
  try {
    const key = getUserPointsKey(String(userId))
    const saved = localStorage.getItem(key)
    if (saved) {
      const points = JSON.parse(saved) as Record<number, number>
      return points[communityId] || 0
    }
  } catch (e) {
    console.warn('Failed to load user points from localStorage:', e)
  }
  
  return 0
}

/**
 * 更新用户的社区积分
 * @param userId 用户ID (string | number)
 * @param communityId 社区ID
 * @param points 积分数量（正数表示增加，负数表示减少）
 */
export const updateUserCommunityPoints = async (userId: number | string, communityId: number, points: number): Promise<number> => {
  if (typeof window === 'undefined') {
    return 0
  }
  
  try {
    const key = getUserPointsKey(String(userId))
    let userPoints: Record<number, number> = {}
    
    const saved = localStorage.getItem(key)
    if (saved) {
      userPoints = JSON.parse(saved)
    }
    
    const currentPoints = userPoints[communityId] || 0
    const newPoints = Math.max(0, currentPoints + points) // 确保积分不为负数
    userPoints[communityId] = newPoints
    
    localStorage.setItem(key, JSON.stringify(userPoints))
    return newPoints
  } catch (e) {
    console.warn('Failed to update user points in localStorage:', e)
    return 0
  }
}

/**
 * 获取用户的所有积分（所有社区）
 * @param userId 用户ID (string | number)
 */
export const getUserPoints = async (userId: number | string): Promise<Record<number, number>> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  
  if (typeof window === 'undefined') {
    return {}
  }
  
  try {
    const key = getUserPointsKey(String(userId))
    const saved = localStorage.getItem(key)
    if (saved) {
      return JSON.parse(saved) as Record<number, number>
    }
  } catch (e) {
    console.warn('Failed to load user points from localStorage:', e)
  }
  
  return {}
}

// ==================== 辅助函数 ====================

/**
 * 计算任务的最终奖金
 * @param task 任务
 * @returns 最终奖金
 */
export const getFinalReward = (task: Task): number => {
  if (task.discount && task.discount > 0 && task.discount <= 100) {
    return task.reward * (task.discount / 100)
  }
  return task.reward
}

// IMPORTANT: use HttpOnly session cookie for auth.
// Nuxt dev uses different ports (3003 frontend, 3001 backend) which is cross-origin,
// so we must always send credentials for backend API calls.
const rawFetch: typeof fetch = globalThis.fetch.bind(globalThis)
const fetchWithCreds = (input: RequestInfo | URL, init?: RequestInit) =>
  rawFetch(input, { ...(init || {}), credentials: 'include' })
// Shadow global fetch in this module so every call includes credentials.
// eslint-disable-next-line @typescript-eslint/no-shadow
const fetch: typeof globalThis.fetch = fetchWithCreds as any

const getAuthHeaders = (): Record<string, string> => {
  return { 'Content-Type': 'application/json' }
}

/**
 * 浏览器侧 API 基址：未配置 NUXT_PUBLIC_API_URL 时返回 ''，请求走同源 /api/*（经 Nuxt 反代）。
 */
export const getApiBaseUrl = (): string => {
  if (typeof window !== 'undefined') {
    try {
      const nuxtApp = (window as any).__NUXT__
      const fromConfig = nuxtApp?.config?.public?.apiUrl as string | undefined
      if (fromConfig?.trim()) {
        return fromConfig.replace(/\/+$/, '')
      }
    } catch {
      // ignore
    }
    const env = (import.meta as any).env
    if (env?.NUXT_PUBLIC_API_URL?.trim()) {
      return String(env.NUXT_PUBLIC_API_URL).replace(/\/+$/, '')
    }
    return ''
  }

  const processEnv = (globalThis as any).process?.env || {}
  if (processEnv.NUXT_PUBLIC_API_URL?.trim()) {
    return String(processEnv.NUXT_PUBLIC_API_URL).replace(/\/+$/, '')
  }
  return ''
}

// ==================== 活动相关 API ====================

/**
 * 获取所有活动列表
 * @param status 可选：按状态筛选活动
 * TODO: 等待后端实现活动 API
 */
export const getActivities = async (status?: Activity['status']): Promise<Activity[]> => {
  console.warn('活动 API 暂未实现，返回空数组')
  return []
}

/**
 * 根据 ID 获取单个活动详情
 * @param id 活动 ID
 * TODO: 等待后端实现活动 API
 */
export const getActivityById = async (id: number): Promise<Activity | null> => {
  console.warn('活动 API 暂未实现，返回 null')
  return null
}

/**
 * 报名参加活动
 * @param id 活动 ID
 * TODO: 等待后端实现活动 API
 */
export const joinActivity = async (id: number): Promise<{ success: boolean; message: string }> => {
  console.warn('活动 API 暂未实现，返回错误消息')
  return { success: false, message: '活动功能暂未实现，等待后端开发' }
}

/**
 * 创建活动
 * @param params 活动参数
 * TODO: 等待后端实现活动 API
 */
export const createActivity = async (params: CreateActivityParams): Promise<Activity> => {
  // 模拟网络延迟
  await new Promise(resolve => setTimeout(resolve, 500))
  
  console.warn('Activities API not implemented yet')
  
  // 返回Mock数据，让页面可以正常渲染
  return {
    id: Date.now(), // 临时ID
    name: params.name,
    description: params.description,
    location: params.location || '',
    startTime: params.startTime,
    endTime: params.endTime,
    image: '',
    organizer: params.organizer || '',
    participants: 0,
    maxParticipants: params.maxParticipants || 0,
    status: 'upcoming',
    tags: params.tags || []
  }
}

// ==================== 任务相关 API ====================

export interface GetPlazaTasksParams {
  communityId?: string | null
  limit?: number
  cursor?: string | null
  sort?: 'createdAt' | 'deadline' | 'reward'
  status?: 'all' | 'pending' | 'unsubmit' | 'completed' | 'expired'
  tagId?: string | null
  search?: string | null
}

function buildPlazaTasksQuery(params: GetPlazaTasksParams & { all?: boolean }): string {
  const sp = new URLSearchParams()
  if (params.communityId) sp.set('communityId', params.communityId)
  if (params.all) sp.set('all', '1')
  if (params.limit != null) sp.set('limit', String(params.limit))
  if (params.cursor) sp.set('cursor', params.cursor)
  if (params.sort) sp.set('sort', params.sort)
  if (params.status && params.status !== 'all') sp.set('status', params.status)
  if (params.tagId) sp.set('tagId', params.tagId)
  if (params.search?.trim()) sp.set('search', params.search.trim())
  const q = sp.toString()
  return q ? `?${q}` : ''
}

/** 任务广场分页（默认每页 20） */
export const getPlazaTasksPage = async (
  baseUrl: string,
  params: GetPlazaTasksParams = {}
): Promise<TaskPlazaPage> => {
  const query = buildPlazaTasksQuery(params)
  const response = await fetch(`${baseUrl}/api/tasks${query}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error((error as { error?: string }).error || '获取任务列表失败')
  }
  const data = await response.json()
  if (Array.isArray(data)) {
    return { items: data as Task[], nextCursor: null, hasMore: false }
  }
  return {
    items: (data.items || []) as Task[],
    nextCursor: data.nextCursor ?? null,
    hasMore: !!data.hasMore,
  }
}

/** 拉取全部广场任务（分页管道拼接，避免 1000 行截断） */
export const fetchAllPlazaTasks = async (
  baseUrl: string,
  params: Omit<GetPlazaTasksParams, 'limit' | 'cursor'> = {}
): Promise<Task[]> => {
  const all: Task[] = []
  let cursor: string | null = null
  let hasMore = true
  while (hasMore) {
    const page = await getPlazaTasksPage(baseUrl, { ...params, limit: 100, cursor })
    all.push(...page.items)
    cursor = page.nextCursor
    hasMore = page.hasMore
    if (!page.items.length) break
  }
  return all
}

/**
 * 获取活动的任务列表
 */
export const getTasks = async (activityId: number, baseUrl: string): Promise<Task[]> => {
  try {
    const allTasks = await fetchAllPlazaTasks(baseUrl)
    return allTasks.filter(task => task.activityId === activityId)
  } catch (error: any) {
    console.error('Get tasks error:', error)
    throw error
  }
}

/**
 * 根据 ID 获取单个任务详情（带缓存）
 * @param id 任务 ID (UUID string)
 * @param baseUrl API 基础 URL
 * @param useCache 是否使用缓存，默认 true
 * @param cacheTTL 缓存时间（毫秒），默认 5000ms
 */
export const getTaskById = async (
  id: string, 
  baseUrl: string, 
  useCache: boolean = true,
  cacheTTL: number = 5000
): Promise<Task | null> => {
  try {
    // 检查缓存
    if (useCache) {
      const { responseCache } = await import('./cache')
      const cached = responseCache.get<Task>(`task:${id}`)
      if (cached) {
        return cached
      }
    }

    const response = await fetch(`${baseUrl}/api/tasks/${id}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      if (response.status === 404) {
        return null
      }
      const error = await response.json()
      throw new Error(error.error || '获取任务失败')
    }

    const data = await response.json()
    
    // 处理单个任务格式
    return data as Task
  } catch (error: any) {
    console.error('Get task by id error:', error)
    throw error
  }
}

/** 获取任务列表（全量，内部分页拼接）；传入 communityId 时仅返回该社区任务 */
export const getAllTasks = async (baseUrl: string, communityId?: string | null): Promise<Task[]> => {
  try {
    return await fetchAllPlazaTasks(baseUrl, { communityId })
  } catch (error: any) {
    console.error('Get all tasks error:', error)
    throw error
  }
}

/**
 * 创建新任务
 */
export interface CreateTaskParams {
  title: string
  description: string
  reward: number
  startDate: string
  deadline: string  // 报名截止日期
  submitDeadline?: string  // 提交截止日期
  proofConfig?: any
  participantLimit?: number | null
  rewardDistributionMode?: 'per_person' | 'total'
  submissionInstructions?: string
  assignedUserId?: string  // 指定参与人员ID（可选，向后兼容）
  assignedUserIds?: string[]  // 指定参与人员ID列表（多人任务）
  communityId?: string  // 所属社区 ID，不传则任务不归属任何社区
  tagIds?: string[]  // 标签ID列表
  pointsMode?: 'db' | 'chain'  // 任务级积分结算；覆盖社区默认
  rewardMode?: 'fixed' | 'range'
  rewardMin?: number
  rewardMax?: number
}

/**
 * 创建新任务
 * @param params 任务参数
 * @param baseUrl API 基础 URL
 */
export const createTask = async (params: CreateTaskParams, baseUrl: string): Promise<Task> => {
  try {
    console.log('[API] createTask - 请求参数:', params)
    console.log('[API] createTask - Base URL:', baseUrl)
    
    const requestBody = {
      title: params.title,
      description: params.description,
      reward: params.reward,
      startDate: params.startDate,
      deadline: params.deadline,
      submitDeadline: params.submitDeadline,
      proofConfig: params.proofConfig || null,
      participantLimit: params.participantLimit ?? null,
      rewardDistributionMode: params.rewardDistributionMode || 'per_person',
      submissionInstructions: params.submissionInstructions,
      assignedUserId: params.assignedUserId || undefined,
      assignedUserIds: params.assignedUserIds || undefined,
      communityId: params.communityId || undefined,
      tagIds: params.tagIds || undefined,
      pointsMode: params.pointsMode || undefined,
      rewardMode: params.rewardMode || 'fixed',
      rewardMin: params.rewardMin,
      rewardMax: params.rewardMax,
    }
    
    console.log('[API] createTask - 请求体:', requestBody)
    console.log('[API] createTask - Auth headers:', getAuthHeaders())
    
    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(requestBody),
    })

    console.log('[API] createTask - 响应状态:', response.status, response.statusText)
    console.log('[API] createTask - 响应头:', Object.fromEntries(response.headers.entries()))

    if (!response.ok) {
      let errorMessage = '创建任务失败'
      let errorCode: string | undefined
      try {
        const errorData = await response.json()
        console.error('[API] createTask - 错误响应:', errorData)
        errorMessage = errorData.error || errorData.message || errorMessage
        errorCode = errorData.code
      } catch (e) {
        const text = await response.text()
        console.error('[API] createTask - 错误响应文本:', text)
        errorMessage = text || errorMessage
      }
      const err: any = new Error(errorMessage)
      err.code = errorCode
      err.status = response.status
      throw err
    }

    const task: Task = await response.json()
    console.log('[API] createTask - 成功，返回任务:', task)
    return task
  } catch (error: any) {
    console.error('[API] createTask - 捕获错误:', error)
    console.error('[API] createTask - 错误类型:', typeof error)
    console.error('[API] createTask - 错误消息:', error?.message)
    console.error('[API] createTask - 错误堆栈:', error?.stack)
    throw error
  }
}

/**
 * 撤回任务（仅发布者；未被任何人领取）
 * 撤回会删除任务，并返回草稿数据用于重新编辑
 */
export const withdrawTask = async (
  taskId: string,
  baseUrl: string
): Promise<{ success: boolean; draft: any }> => {
  const res = await fetch(`${baseUrl}/api/tasks/${encodeURIComponent(taskId)}/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 撤回提交（仅领取者；submitted → unsubmit，保留凭证）
 */
export const withdrawSubmission = async (
  taskId: string,
  baseUrl: string
): Promise<{ success: boolean; message: string }> => {
  const res = await fetch(`${baseUrl}/api/tasks/${encodeURIComponent(taskId)}/withdraw-submission`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((body as { message?: string }).message || res.statusText)
  }
  return body as { success: boolean; message: string }
}

/**
 * 删除任务（仅发布者；未被任何人领取）
 */
export const deleteTask = async (
  taskId: string,
  baseUrl: string
): Promise<{ success: boolean; message?: string }> => {
  const res = await fetch(`${baseUrl}/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 领取任务
 * @param taskId 任务 ID (UUID string)
 * @param baseUrl API 基础 URL
 * @param userIdentifier 用户标识（可选，如果已登录则从 getMe 获取用户ID）
 */
export const claimTask = async (taskId: string, baseUrl: string, userIdentifier?: string): Promise<{ success: boolean; message: string }> => {
  try {
    // 如果没有提供 userIdentifier，尝试从当前登录用户获取
    let userId = userIdentifier
    if (!userId) {
      try {
        const user = await getMe(baseUrl)
        userId = user.id
      } catch (e) {
        // 如果未登录，使用临时标识符（从 localStorage 获取）
        if (typeof window !== 'undefined') {
          userId = localStorage.getItem('current_identifier') || undefined
        }
      }
    }

    const response = await fetch(`${baseUrl}/api/tasks/${taskId}/claim`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        userIdentifier: userId,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      return {
        success: false,
        message: error.message || '领取任务失败',
        code: error.code,
      } as any
    }

    const result = await response.json()
    return result
  } catch (error: any) {
    console.error('Claim task error:', error)
    return { success: false, message: error.message || '领取任务失败' }
  }
}

/**
 * 获取我的任务列表（仅当前用户发布或领取的任务行）
 * @param baseUrl API 基础 URL
 */
export const getMyTasks = async (baseUrl: string): Promise<Task[]> => {
  const response = await fetch(`${baseUrl}/api/tasks/mine`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error((error as { error?: string }).error || '获取我的任务失败')
  }

  return response.json()
}

// 查询任务的链上转账记录
export const getTaskTransactions = async (taskId: string, baseUrl: string) => {
  const response = await fetch(`${baseUrl}/api/transactions?task_id=${taskId}`)
  if (!response.ok) throw new Error('Failed to fetch transactions')
  return response.json()
}

// 批量查询多个任务的链上转账记录，返回 taskId -> records[]
export const getTasksTransactions = async (
  taskIds: string[],
  baseUrl: string
): Promise<Record<string, any[]>> => {
  if (!taskIds.length) return {}
  const response = await fetch(
    `${baseUrl}/api/transactions?task_ids=${encodeURIComponent(taskIds.join(','))}`
  )
  if (!response.ok) throw new Error('Failed to fetch transactions')
  return response.json()
}

// 查询活动的链上付款记录
export const getEventTransactions = async (eventId: string, baseUrl: string) => {
  const response = await fetch(`${baseUrl}/api/transactions?event_id=${eventId}`)
  if (!response.ok) throw new Error('Failed to fetch event transactions')
  return response.json()
}

/**
 * 提交任务完成凭证
 * @param taskId 任务 ID (UUID string)
 * @param proof 凭证数据
 * @param baseUrl API 基础 URL
 * @param receiverRemark 可选：任务感想（上链备注，最多32字）
 */
export const submitProof = async (
  taskId: string,
  proof: ProofData,
  baseUrl: string,
  receiverRemark?: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const response = await fetch(`${baseUrl}/api/tasks/${taskId}/submit`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        proof: proof, // 直接传递对象，后端会序列化
        receiver_remark: receiverRemark?.trim().slice(0, 32) || undefined,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      return { success: false, message: error.message || '提交凭证失败' }
    }

    const result = await response.json()
    return result
  } catch (error: any) {
    console.error('Submit proof error:', error)
    return { success: false, message: error.message || '提交凭证失败' }
  }
}

/**
 * 获取审核中的任务列表
 * @param baseUrl API 基础 URL
 */
export const getReviewTasks = async (baseUrl: string, communityId?: string | null): Promise<Task[]> => {
  try {
    const sp = new URLSearchParams()
    if (communityId) sp.set('communityId', communityId)
    const q = sp.toString()
    const response = await fetch(`${baseUrl}/api/tasks/review${q ? `?${q}` : ''}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })
    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error((error as { error?: string }).error || '获取审核任务失败')
    }
    return (await response.json()) as Task[]
  } catch (error) {
    console.error('Get review tasks error:', error)
    return []
  }
}

/**
 * 审核通过任务
 * @param taskId 任务 ID (UUID string)
 * @param baseUrl API 基础 URL
 * @param comments 可选的审核评语
 */
export const approveTask = async (taskId: string, baseUrl: string, comments?: string): Promise<{ 
  success: boolean; 
  message: string;
  data?: {
    claimerId: string;
    reward: number;
    creatorId: string;
  }
}> =>
{
  try
  {
    const response = await fetch(`${baseUrl}/api/tasks/${taskId}/approve`,
      {
        method: 'PATCH',
        headers: 
        {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: comments ? JSON.stringify({ comments }) : undefined,
      }
    )

    if (!response.ok)
    {
      const error = await response.json()
      return {
        success: false,
        message: error.message || '审核失败'
      }
    }

    const result = await response.json()
    return result
  } catch (error: any)
  {
    console.error('Approve task error:', error)
    return { success: false, message: error.message || '审核失败'}
  }
}

/**
 * 标记转账完成
 * @param taskId 任务 ID (UUID string)
 * @param baseUrl API 基础 URL
 */
export const markTransferCompleted = async (
  taskId: string,
  baseUrl: string,
  options?: { amount?: number }
): Promise<{ 
  success: boolean; 
  message: string;
  data?: {
    transferredAt: string;
    reward?: number;
    pointsMode?: string;
  }
}> => {
  try {
    const body =
      options?.amount != null ? JSON.stringify({ amount: options.amount }) : undefined
    const response = await fetch(`${baseUrl}/api/tasks/${taskId}/mark-transfer-completed`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body,
      }
    )

    if (!response.ok) {
      const error = await response.json()
      return {
        success: false,
        message: error.message || '标记转账失败'
      }
    }

    const result = await response.json()
    return result
  } catch (error: any) {
    console.error('Mark transfer completed error:', error)
    return { success: false, message: error.message || '标记转账失败' }
  }
}

export const unmarkTransferCompleted = async (taskId: string, baseUrl: string): Promise<{ 
  success: boolean; 
  message: string;
  data?: {
    transferredAt: null;
  }
}> => {
  try {
    const response = await fetch(`${baseUrl}/api/tasks/${taskId}/unmark-transfer-completed`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      }
    )

    if (!response.ok) {
      const error = await response.json()
      return {
        success: false,
        message: error.message || '取消转账标记失败'
      }
    }

    const result = await response.json()
    return {
      success: result.success,
      message: result.message,
      data: result.data
    }
  } catch (error: any) {
    console.error('Unmark transfer completed error:', error)
    return { success: false, message: error.message || '取消转账标记失败' }
  }
}

/**
 * 驳回任务
 * @param taskId 任务 ID (UUID string)
 * @param reason 驳回理由
 * @param baseUrl API 基础 URL
 * @param rejectOption 驳回选项：
 *   - 'resubmit': 重新提交证明（状态回到 unsubmit）
 *   - 'reclaim': 重新发布任务（状态回到 unclaimed）
 *   - 'rejected': 终止任务（状态变为 rejected，任务关闭并放入已失效）
 */
export const rejectTask = async (taskId: string, reason: string, baseUrl: string, rejectOption?: 'resubmit' | 'reclaim' | 'rejected'): Promise<{ success: boolean; message: string }> =>
{
  try
  {
    // 构建请求体，确保 rejectOption 总是被包含（如果存在）
    const body: any = { reason }
    if (rejectOption) {
      body.rejectOption = rejectOption
    }
    
    console.log('[API] rejectTask 调用 - taskId:', taskId)
    console.log('[API] rejectTask 调用 - reason:', reason)
    console.log('[API] rejectTask 调用 - rejectOption:', rejectOption)
    console.log('[API] rejectTask 调用 - body:', JSON.stringify(body, null, 2))
    
    const response = await fetch(`${baseUrl}/api/tasks/${taskId}/reject`,
      {
        method: 'PATCH',
        headers:
        {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(body),
      }
    )

    console.log('[API] rejectTask 响应 - status:', response.status, response.statusText)

    if (!response.ok)
    {
      const error = await response.json()
      console.error('[API] rejectTask 错误响应:', error)
      return { success: false, message: error.message || '审核失败'}
    }

    const result = await response.json()
    console.log('[API] rejectTask 成功响应:', result)
    return result
  } catch (error: any)
  {
    console.error('[API] rejectTask 异常:', error)
    return { success: false, message: error.message || '审核失败' }
  }
}

/**
 * 打折审核任务
 * @param taskId 任务 ID (number 或 string)
 * @param discount 打折百分数
 * @param reason 打折理由
 * TODO: 等待后端实现打折 API
 */
export const discountTask = async (
  taskId: number | string,
  discount: number,
  reason: string
): Promise<{ success: boolean; message: string }> => {
  console.warn('打折功能暂未实现')
  return { success: false, message: '打折功能暂未实现，请使用审核功能' }
}

// ==================== 用户相关 API ====================

// 注意：钱包相关功能保留，但钱包地址应从后端数据库的 evm_chain_address 字段获取
// 钱包地址由外部身份系统同步到本地数据库，不再使用硬编码映射表

// Mock API 函数
/**
 * 发送短信验证码
 * @param phone 手机号
 * @param baseUrl API 基础 URL
 */
export const sendSMS = async (phone: string, baseUrl: string): Promise<{ result: string }> => {
  const response = await fetch(`${baseUrl}/api/auth/send-sms`,
    {
      method:'POST',
      headers:
      {
        'Content-Type':'application/json',
      },
      body:JSON.stringify({phone}),
    }
  )

  if(!response.ok)
  {
    const error= await response.json()
    throw new Error(error.message||'Failed to send SMS')
  }
  return response.json()
}

/**
 * 发送邮箱验证码
 */
export const sendEmailCode = async (
  email: string,
  baseUrl: string
): Promise<{ result: string; code?: string }> => {
  const response = await fetchWithCreds(`${baseUrl}/api/auth/send-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.message || 'Failed to send email code')
  }
  return response.json()
}

/**
 * [DEV_BYPASS] 开发者免验登录
 * @param userIndex 0=开发者A（发包方）, 1=开发者B（接包方）
 * @param baseUrl API 基础 URL
 */
export const devLogin = async (userIndex: number, baseUrl: string): Promise<{ result: string; auth_token?: string; user?: any }> => {
  const url = apiUrl('/api/auth/dev-login', resolvePublicApiBase(baseUrl))
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userIndex, return_origin: returnOrigin }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || '开发者登录失败')
  }

  const data = await response.json()

  return data
}

/**
 * 登录
 * @param identifier 手机号或邮箱
 * @param code 验证码
 * @param baseUrl API 基础 URL
 */
export const signIn = async (identifier: string, code: string, baseUrl: string): Promise<{ result: string; auth_token?:string }> => {
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined
  const response = await fetchWithCreds(`${baseUrl}/api/auth/signin`,
    {
      method:'POST',
      headers:
      {
        'Content-Type':'application/json',
      },
      body:JSON.stringify({phone: identifier, code, return_origin: returnOrigin}),
    }
  )

  if(!response.ok)
  {
    const error = await response.json()
    throw new Error(error.message || 'Failed to sign in')
  }

  const data = await response.json()

  return data
}

/**
 * 使用邮箱验证码登录
 */
export const signInWithEmail = async (
  email: string,
  code: string,
  baseUrl: string,
  _userType?: 'member' | 'community'
): Promise<{ result: string; auth_token?: string; id?: string }> => {
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined
  const response = await fetchWithCreds(`${baseUrl}/api/auth/signin-with-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code, return_origin: returnOrigin }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.message || 'Failed to sign in with email')
  }
  return response.json()
}

/**
 * 获取当前用户信息
 * @param baseUrl API 基础 URL
 */
export const getMe = async (baseUrl: string): Promise<any> => {
  const response = await fetchWithCreds(`${baseUrl}/api/auth/me`,
    {
      method:'GET',
      headers: getAuthHeaders(),
    }
  )

  if(!response.ok)
  {
    if(response.status===401)
    {
      if (typeof window !== 'undefined') {
        document.cookie = 'mycoseed_sid=; Path=/; Max-Age=0'
      }
    }
    throw new Error('Failed to get user info')
  }
  const userData = await response.json()
  
  // 统一字段名：确保 avatar 字段存在（后端已处理，这里做双重保险）
  if (userData && !userData.avatar && userData.image_url) {
    userData.avatar = userData.image_url
  }
  
  return userData
}

/** 用户列表项（用于搜索/选择） */
export interface UserListItem {
  id: string
  name?: string
  phone?: string
  email?: string
}

/** 获取所有用户列表（用于搜索/选择，需登录） */
export const getAllUsers = async (baseUrl?: string): Promise<UserListItem[]> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/auth/users`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (!res.ok) throw new Error('获取用户列表失败')
  const data = await res.json()
  return (data.users || []).map((u: any) => ({
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
  }))
}

export const setEncryptedKeys = async (keys: string): Promise<{ result: string }> => {
  await new Promise(resolve => setTimeout(resolve, 500))
  console.log('[Mock] 设置加密密钥')
  return { result: 'ok' }
}

export async function logout(baseUrl: string): Promise<void> {
  const res = await fetchWithCreds(`${baseUrl}/api/auth/logout`, { method: 'POST' })
  if (!res.ok) throw new Error('logout failed')
}

async function parseAuthJson(res: Response) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err: any = new Error(data.message || `Request failed (${res.status})`)
    err.status = res.status
    err.code = data.code
    err.data = data
    throw err
  }
  return data
}

/** 绑定手机：发验证码 */
export const linkSendSms = async (phone: string, baseUrl: string) => {
  const res = await fetchWithCreds(`${baseUrl}/api/auth/link/send-sms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  })
  return parseAuthJson(res)
}

/** 绑定手机：验码 */
export const linkPhone = async (phone: string, code: string, baseUrl: string) => {
  const res = await fetchWithCreds(`${baseUrl}/api/auth/link/phone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  })
  return parseAuthJson(res)
}

/** 绑定邮箱：发验证码 */
export const linkSendEmail = async (email: string, baseUrl: string) => {
  const res = await fetchWithCreds(`${baseUrl}/api/auth/link/send-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  return parseAuthJson(res)
}

/** 绑定邮箱：验码 */
export const linkEmail = async (email: string, code: string, baseUrl: string) => {
  const res = await fetchWithCreds(`${baseUrl}/api/auth/link/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  })
  return parseAuthJson(res)
}

/** 解绑 phone | email | semi */
export const unlinkLoginMethod = async (
  method: 'phone' | 'email' | 'semi',
  baseUrl: string
) => {
  const res = await fetchWithCreds(`${baseUrl}/api/auth/unlink`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method }),
  })
  return parseAuthJson(res)
}

export type PointsSummaryOffchain = {
  communityId: string
  communityName: string
  pointName: string
  balance: number
}

export type PointsSummary = {
  offchain: PointsSummaryOffchain[]
  nt: string | null
}

/** 当前登录用户积分汇总（链下非 0 + NT） */
export const getMyPointsSummary = async (baseUrl?: string): Promise<PointsSummary> => {
  const url = baseUrl || getApiBaseUrl()
  const res = await fetchWithCreds(`${url}/api/auth/me/points-summary`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `points-summary failed: ${res.status}`)
  }
  const data = await res.json()
  return {
    offchain: Array.isArray(data.offchain) ? data.offchain : [],
    nt: data.nt != null && data.nt !== '' ? String(data.nt) : null,
  }
}

/** 软注销当前账号 */
export const softDeleteAccount = async (baseUrl: string) => {
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined
  const res = await fetchWithCreds(`${baseUrl}/api/auth/me`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ return_origin: returnOrigin }),
  })
  return parseAuthJson(res)
}

// 保存当前登录标识符
export const setCurrentIdentifier = (identifier: string): void => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('current_identifier', identifier)
  }
}

/**
 * 上传头像
 * @param file 头像文件
 * @param baseUrl API 基础 URL
 */
export const uploadAvatar = async (file: File, baseUrl: string): Promise<{ url: string; hash: string }> => {
  try {
    const formData = new FormData()
    formData.append('file', file)

    const headers = getAuthHeaders()
    // 移除 content-type,让浏览器自动设置（包含boundary）
    delete (headers as any)['Content-Type']

    const response = await fetch(`${baseUrl}/api/upload/avatar`, {
      method: 'POST',
      headers,
      body: formData
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || '上传头像失败')
    }

    const result = await response.json()
    return { url: result.url, hash: result.hash }
  } catch (error: any) {
    console.error('Upload avatar error:', error)
    throw error
  }
}

// 更新用户信息
export interface UserProfile {
  name: string
  bio?: string
  avatar?: string
}

export const updateUserProfile = async (userId: string | number, profile: UserProfile, baseUrl: string): Promise<{ success: boolean; message: string }> => {
  try {
    const headers = getAuthHeaders()

    const response = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(profile)
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || '更新用户信息失败')
    }

    const result = await response.json()

    if (result.result === 'ok') {
      return { success: true, message: '用户信息更新成功'}
    } else {
      throw new Error(result.message || '更新用户信息失败')
    }
  } catch (error: any) {
    console.error('Update user profile error:', error)
    throw error
  }
}

/**
 * 上传任务凭证照片
 * @param files 照片数组
 * @param taskId 任务 ID
 * @param baseUrl API 基础 URL
 */
export const uploadProofFile = async (
  files: File[],
  taskId: string,
  baseUrl: string
): Promise<ProofFile[]> => {
  try {
    const formData = new FormData()
    files.forEach(file => {
      formData.append('files', file)
    })
    formData.append('taskId', taskId)

    const headers = getAuthHeaders()
    // 移除 content-type,让浏览器自动设置（包含boundary）
    delete (headers as any)['Content-Type']

    const response = await fetch(`${baseUrl}/api/upload/proof`, {
      method: 'POST',
      headers,
      body: formData
    })

    if (!response.ok) {
      // 检查响应内容类型
      const contentType = response.headers.get('content-type')
      if (contentType && contentType.includes('application/json')) {
        const error = await response.json()
        throw new Error(error.message || error.error || '上传文件失败')
      } else {
        // 如果不是 JSON，可能是 HTML 错误页面（如 404）
        if (response.status === 404) {
          throw new Error('上传接口不存在，请检查后端服务是否正常运行')
        }
        throw new Error(`上传文件失败 (${response.status}): ${response.statusText}`)
      }
    }

    const result = await response.json()
    return result.files
  } catch (error: any) {
    console.error('Upload proof file error:', error)
    throw error
  }
}

// 更新社区信息
export interface CommunityProfile {
  name: string
  description?: string
  avatar?: string
}

export const updateCommunityProfile = async (communityId: number, profile: CommunityProfile): Promise<{ success: boolean; message: string }> => {
  // TODO: 等待后端实现社区资料更新 API
  await new Promise(resolve => setTimeout(resolve, 500))
  console.log('[Mock] 更新社区信息:', communityId, profile)
  
  // 注意：社区数据库已移除，此功能需要后端 API 支持
  // 社区信息应存储在数据库中，通过后端 API 更新
  
  return { success: true, message: '社区信息更新成功' }
}

// ==================== 社群相关 API ====================

/**
 * 社群数据结构
 */
export interface Community {
  id: string                     // 社群ID (UUID)
  name: string                    // 社群名称
  description: string            // 社群描述
  memberCount: number            // 成员数量
  activityCount?: number         // 活动数量（可选）
  totalPoints?: number           // 总积分（可选）
  markdownIntro?: string         // 多行社区介绍
  category?: string              // 社群类别
  location?: string              // 社群位置
  pointName?: string             // 社区积分名称
  pointsMode?: 'db' | 'chain'    // 积分结算：db=链下账本；chain=Semi
  myPoints?: number              // 当前登录用户在该社区的余额（getById）
  createdAt: string              // 创建时间
  slug?: string                  // 邀请码（英文/拼音）
  isPublic?: boolean             // 是否公开
  superAdminId?: string | null   // 总管理员 user_id
  avatarUrl?: string | null      // 社区头像 URL
  backgroundImages?: string[]    // 背景图 URL 数组，最多 3 张
  myRole?: 'member' | 'sub_admin' | 'super_admin'  // 当前用户在该社区的角色（仅 getById 返回）
  billingEnabled?: boolean       // 是否开启账单/收银台系统
}

/**
 * 成员数据结构
 */
export interface Member {
  id: number
  name: string                   // 成员名称
  title?: string                 // 头衔
  bio?: string                   // 个人简介
  avatar?: string                 // 头像URL
  reputation: number             // 声誉值
  totalContributions: number     // 总贡献数
  completedTasks: number         // 完成任务数
  totalReward: number            // 总奖励
  skills: string[]               // 技能标签
  communities: number[]          // 所属社群ID列表
  participationScore: number    // 参与度分数 (0-100)
  activityScore: number          // 活跃度分数 (0-100)
  avatarSeed?: string            // 头像种子
}

/**
 * 网络节点数据结构
 */
export interface NetworkNode {
  id: string
  name: string
  type: 'COMMUNITY' | 'USER'
  value: number                  // 用于显示的权重值
  participationScore?: number   // 参与度
  activityScore?: number         // 活跃度
  communityId?: number           // 如果是成员，所属社群ID
  location?: string              // 节点位置（针对社群）
}

/**
 * 网络连接数据结构
 */
export interface NetworkLink {
  source: string                 // 源节点ID
  target: string                 // 目标节点ID
  weight: number                 // 连接权重（基于参与度和活跃度）
}

// ==================== 社区圈相关类型定义 ====================

/**
 * 社区动态（Post）数据结构
 */
export interface Post {
  id: string                                    // 动态ID (UUID)
  communityId?: string | number | null         // 所属社区ID（预留字段，暂时允许NULL）
  authorId: string                             // 发布者ID (UUID)
  content: string                              // 动态内容（纯文本）
  images: string[]                             // 图片URL数组，最多9张
  taskId?: string | null                       // 关联的任务ID
  isPinned: boolean                            // 是否置顶
  createdAt: string                            // 创建时间
  updatedAt: string

  /** 关联数据（列表/详情接口可能返回） */
  author?: { id: string; name?: string; avatar?: string }
  taskInfo?: { id: string; title: string }
  likesCount?: number
  commentsCount?: number
  isLiked?: boolean
}

/**
 * 评论（Comment）数据结构
 */
export interface Comment {
  id: string
  postId: string
  authorId: string
  content: string
  createdAt: string
  updatedAt: string
  author?: { id: string; name?: string; avatar?: string }
  /** 回复某人（平面、朋友圈式） */
  replyToUserId?: string
  replyTo?: { id: string; name?: string }
}

/**
 * 点赞（Like）数据结构
 */
export interface Like {
  id: string
  postId: string
  userId: string
  createdAt: string
  user?: { id: string; name?: string; avatar?: string }
}

/**
 * 创建动态参数（前端可传 postId 用于预生成 UUID 流程）
 */
export interface CreatePostParams {
  communityId: string | null
  content: string
  images?: string[]
  taskId?: string | null
  postId?: string
}

/**
 * 创建评论参数
 */
export interface CreateCommentParams {
  postId: string
  content: string
  /** 被回复用户ID（可选，展示「回复 某人」） */
  replyToUserId?: string
}

/**
 * 获取社区动态列表参数
 */
export interface GetCommunityPostsParams {
  communityId: string
  page?: number
  limit?: number
}

/**
 * 获取社区动态列表响应
 */
export interface GetCommunityPostsResponse {
  posts: Post[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}

/**
 * 获取评论列表响应
 */
export interface GetCommentsResponse {
  comments: Comment[]
  total: number
}

/**
 * 点赞接口响应
 */
export interface LikeResponse {
  liked: boolean
  message: string
}

/**
 * 获取点赞列表响应
 */
export interface GetLikesResponse {
  likes: Like[]
  total: number
}

// ==================== FAQ / 帮助 ====================
export type GetFaqsParams = {
  q?: string
  limit?: number
}

export type FaqItem = {
  id: string | number
  question: string
  answer: string
  created_at?: string
  updated_at?: string
}

/**
 * 获取 FAQ 列表（支持关键字搜索）
 */
export async function getFaqs (params?: GetFaqsParams, baseUrl?: string): Promise<FaqItem[]> {
  const url = baseUrl ?? getApiBaseUrl()
  const query = new URLSearchParams()
  if (params?.q) query.set('q', params.q)
  if (params?.limit) query.set('limit', String(params.limit))

  const res = await fetch(`${url}/api/faq?${query.toString()}`, { method: 'GET' })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  const data = await res.json()
  return (data as { faqs?: FaqItem[] }).faqs ?? []
}

/**
 * 获取 FAQ 详情
 */
export async function getFaqById (id: string, baseUrl?: string): Promise<FaqItem> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/faq/${encodeURIComponent(id)}`, { method: 'GET' })
  if (!res.ok) {
    if (res.status === 404) throw new Error('FAQ 不存在')
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  const data = await res.json()
  return (data as { faq: FaqItem }).faq
}

// ==================== 社区圈 API（调用后端） ====================
/**
 * 获取社区动态列表（分页）
 */
export async function getCommunityPosts (
  params: GetCommunityPostsParams,
  baseUrl?: string
): Promise<GetCommunityPostsResponse> {
  const url = baseUrl ?? getApiBaseUrl()
  const { communityId, page = 1, limit = 20 } = params
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })
  const res = await fetch(
    `${url}/api/communities/${communityId}/posts?${query}`,
    { method: 'GET', headers: getAuthHeaders() }
  )
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 发布动态（可选传 postId，用于先上传图片再发帖的流程）
 */
export async function createPost (
  params: CreatePostParams,
  baseUrl?: string
): Promise<Post> {
  const url = baseUrl ?? getApiBaseUrl()
  const communityId = params.communityId
  if (!communityId) throw new Error('请先通过社区广场或左上角选择社区再发帖')
  const body: Record<string, unknown> = {
    communityId,
    content: params.content,
    images: params.images ?? [],
    taskId: params.taskId ?? null
  }
  if (params.postId) body.postId = params.postId
  const res = await fetch(`${url}/api/communities/${communityId}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 获取动态详情
 */
export async function getPostById (postId: string, baseUrl?: string): Promise<Post> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}`, {
    method: 'GET',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    if (res.status === 404) throw new Error('动态不存在')
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 删除动态
 */
export async function deletePost (postId: string, baseUrl?: string): Promise<void> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
}

/**
 * 撤回动态（无评论时允许撤回）：删除并返回草稿用于重新编辑
 */
export async function withdrawPost (
  postId: string,
  baseUrl?: string
): Promise<{ success: boolean; draft: { communityId: string | null; content: string; images: string[] } }> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${encodeURIComponent(postId)}/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

// ==================== 通知 / 消息 ====================
export type NotificationCategory = 'community' | 'task' | 'due'

export type NotificationItem = {
  id: string
  user_id: string
  community_id: string | null
  category: NotificationCategory
  type: string
  title: string
  body?: string | null
  data?: any
  dedupe_key?: string | null
  read_at?: string | null
  created_at: string
}

export type NotificationSummary = {
  hasUnread: boolean
  unreadTotal: number
  unreadByCategory: { community: number; task: number; due: number }
}

export async function getNotificationSummary (
  params: { communityId?: string | null } = {},
  baseUrl?: string
): Promise<NotificationSummary> {
  const url = baseUrl ?? getApiBaseUrl()
  const query = new URLSearchParams()
  if (params.communityId) query.set('communityId', params.communityId)
  const res = await fetch(`${url}/api/notifications/summary?${query.toString()}`, {
    method: 'GET',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

export async function listNotifications (
  params: { communityId?: string | null; category?: NotificationCategory; limit?: number; offset?: number } = {},
  baseUrl?: string
): Promise<{ notifications: NotificationItem[] }> {
  const url = baseUrl ?? getApiBaseUrl()
  const query = new URLSearchParams()
  if (params.communityId) query.set('communityId', params.communityId)
  if (params.category) query.set('category', params.category)
  if (typeof params.limit === 'number') query.set('limit', String(params.limit))
  if (typeof params.offset === 'number') query.set('offset', String(params.offset))
  const res = await fetch(`${url}/api/notifications?${query.toString()}`, {
    method: 'GET',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

export async function markNotificationsRead (
  body: { ids?: string[]; category?: NotificationCategory; communityId?: string | null } = {},
  baseUrl?: string
): Promise<{ success: boolean }> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/notifications/mark-read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

// ==================== 我的待付款款项 ====================

export type PendingPaymentItem = {
  type: 'task_payout' | 'event_registration'
  id: string
  title: string
  amount: string
  status: 'pending_transfer' | 'pending' | 'partial'
  sourceUrl: string
  communityId?: string
  sortAt: string
}

export type MyPaymentsPendingResponse = {
  counts: { asPublisher: number; asParticipant: number }
  asPublisher: PendingPaymentItem[]
  asParticipant: PendingPaymentItem[]
}

export async function getMyPaymentsPending(baseUrl?: string): Promise<MyPaymentsPendingResponse> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/my-payments/pending`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

// ==================== 我报名 / 我发布的活动 ====================

export type EventParticipationItem = {
  participationId: string
  eventId: string
  communityId: string
  title: string
  registeredAt: string
  amount: string | null
  paymentStatus: 'free' | 'paid' | 'partial' | 'pending'
  sourceUrl: string
  sortAt: string
}

export type EventPublicationItem = {
  eventId: string
  communityId: string
  title: string
  createdAt: string
  sourceUrl: string
  sortAt: string
}

export async function getMyParticipatedEvents(baseUrl?: string): Promise<{ events: EventParticipationItem[]; total: number }> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/my-participations/events`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

export async function getMyPublishedEvents(baseUrl?: string): Promise<{ events: EventPublicationItem[]; total: number }> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/my-publications/events`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

export type NotificationSettings = {
  user_id: string
  push_sms_enabled: boolean
  push_email_enabled: boolean
  community_enabled: boolean
  task_enabled: boolean
  due_enabled: boolean
}

export async function getNotificationSettings (baseUrl?: string): Promise<{ settings: NotificationSettings }> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/notifications/settings`, {
    method: 'GET',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

export async function updateNotificationSettings (
  patch: Partial<Omit<NotificationSettings, 'user_id'>>,
  baseUrl?: string
): Promise<{ success: boolean; settings: NotificationSettings }> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/notifications/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(patch)
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 获取动态评论列表
 */
export async function getPostComments (
  postId: string,
  baseUrl?: string
): Promise<GetCommentsResponse> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}/comments`, {
    method: 'GET',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 发表评论
 */
export async function createComment (
  params: CreateCommentParams,
  baseUrl?: string
): Promise<Comment> {
  const url = baseUrl ?? getApiBaseUrl()
  const body: { content: string; replyToUserId?: string } = { content: params.content }
  if (params.replyToUserId) body.replyToUserId = params.replyToUserId
  const res = await fetch(`${url}/api/posts/${params.postId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 删除评论
 */
export async function deleteComment (commentId: string, baseUrl?: string): Promise<void> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/comments/${commentId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
}

/**
 * 点赞/取消点赞
 */
export async function togglePostLike (
  postId: string,
  baseUrl?: string
): Promise<LikeResponse> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}/like`, {
    method: 'POST',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 获取动态点赞列表
 */
export async function getPostLikes (
  postId: string,
  baseUrl?: string
): Promise<GetLikesResponse> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}/likes`, {
    method: 'GET',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 置顶动态
 */
export async function pinPost (postId: string, baseUrl?: string): Promise<Post> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}/pin`, {
    method: 'POST',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 取消置顶
 */
export async function unpinPost (postId: string, baseUrl?: string): Promise<Post> {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/posts/${postId}/unpin`, {
    method: 'POST',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

/**
 * 上传社区动态图片（多图，最多 9 张）
 * 用于「先传图再发帖」流程：先调此接口拿到 urls，再在 createPost 的 images 里传这些 url，并传 postId 与后端一致。
 */
export async function uploadPostImage (params: {
  postId: string
  communityId: string | null
  files: File[]
  baseUrl?: string
}): Promise<{ success: boolean; files: { url: string; hash?: string; name?: string; size?: number; type?: string }[] }> {
  console.log('uploadPostImage params.baseUrl:', params.baseUrl)
  const url = params.baseUrl ?? getApiBaseUrl()
  const communityId = params.communityId || DEFAULT_COMMUNITY_UUID
  const form = new FormData()
  form.append('postId', params.postId)
  form.append('communityId', communityId)
  params.files.forEach((file) => form.append('files', file))

  const headers = getAuthHeaders()
  delete (headers as any)['Content-Type']

  const res = await fetch(`${url}/api/upload/post-image`, {
    method: 'POST',
    headers,
    body: form
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message || '上传图片失败')
  }
  return res.json()
}

export async function uploadMarketplaceImages(params: {
  communityId: string
  listingId: string
  files: File[]
  baseUrl?: string
}): Promise<{ success: boolean; files: { url: string; hash?: string; name?: string; size?: number; type?: string }[] }> {
  const url = params.baseUrl ?? getApiBaseUrl()
  const form = new FormData()
  form.append('communityId', params.communityId)
  form.append('listingId', params.listingId)
  params.files.forEach((file) => form.append('files', file))
  const headers = getAuthHeaders()
  delete (headers as Record<string, string>)['Content-Type']
  const res = await fetch(`${url}/api/upload/marketplace-image`, {
    method: 'POST',
    headers,
    body: form
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message || '上传图片失败')
  }
  return res.json()
}

// Mock 社群数据（两个社区）
const mockCommunities: Community[] = [
  {
    id: DEFAULT_COMMUNITY_UUID,
    name: '有种行动队',
    description: '社区种菜志愿者组织，一起种植、收获、分享绿色生活。',
    memberCount: 68,
    activityCount: 18,
    totalPoints: 18900,
    category: '园艺',
    location: '上海',
    pointName: '零废弃积分',
    createdAt: '2024-02-01T00:00:00Z',
    markdownIntro: `有种行动队

欢迎加入我们的社区种菜志愿者组织！一起体验种植的乐趣，践行零废弃生活。

我们的目标：
- 推广绿色生活理念
- 学习有机种植技术
- 分享收获的喜悦
- 践行零废弃生活方式

活动安排：
- 每周六上午：集体种植
- 每月一次：收获分享会
- 不定期：种植技术讲座
- 零废弃积分奖励机制
    `
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    name: '南塘',
    description: '素舍提供乡村村民宿餐饮，体验乡村生活，感受自然之美。',
    memberCount: 45,
    activityCount: 12,
    totalPoints: 12500,
    category: '乡村生活',
    location: '安徽',
    pointName: '南塘豆',
    createdAt: '2024-03-15T00:00:00Z',
    markdownIntro: `南塘

欢迎来到南塘，素舍提供乡村村民宿餐饮服务。

我们的特色：
- 乡村民宿体验
- 地道乡村餐饮
- 自然生态体验
- 南塘豆积分奖励

服务内容：
- 民宿住宿服务
- 乡村特色餐饮
- 农事体验活动
- 乡村文化体验
    `
  }
]

// Mock 成员数据（关联到两个社区）
const mockMembers: Member[] = [
  { id: 1, name: '赵园丁', title: '资深园丁', reputation: 920, totalContributions: 30, completedTasks: 22, totalReward: 4.0, skills: ['有机种植', '土壤管理', '病虫害防治'], communities: [1], participationScore: 98, activityScore: 95, avatarSeed: 'gardener1' },
  { id: 2, name: '钱农夫', title: '种植专家', reputation: 780, totalContributions: 22, completedTasks: 18, totalReward: 3.0, skills: ['蔬菜种植', '堆肥制作'], communities: [1], participationScore: 88, activityScore: 85, avatarSeed: 'farmer1' },
  { id: 3, name: '孙绿手指', title: '园艺爱好者', reputation: 650, totalContributions: 16, completedTasks: 13, totalReward: 2.2, skills: ['花卉种植', '园艺设计'], communities: [1], participationScore: 75, activityScore: 72, avatarSeed: 'green1' },
  { id: 4, name: '周菜农', title: '菜园管理员', reputation: 580, totalContributions: 12, completedTasks: 10, totalReward: 1.8, skills: ['菜园管理', '收获分享'], communities: [1], participationScore: 68, activityScore: 65, avatarSeed: 'veggie1' },
  { id: 5, name: '吴新手', title: '种植新手', reputation: 420, totalContributions: 8, completedTasks: 6, totalReward: 1.0, skills: ['基础种植'], communities: [1], participationScore: 58, activityScore: 55, avatarSeed: 'newbie1' },
  { id: 6, name: '李素舍', title: '民宿主人', reputation: 850, totalContributions: 25, completedTasks: 20, totalReward: 3.5, skills: ['民宿管理', '乡村餐饮', '文化体验'], communities: [2], participationScore: 92, activityScore: 88, avatarSeed: 'host1' },
  { id: 7, name: '王乡村', title: '乡村体验师', reputation: 720, totalContributions: 18, completedTasks: 15, totalReward: 2.8, skills: ['农事体验', '乡村导览'], communities: [2], participationScore: 82, activityScore: 78, avatarSeed: 'rural1' },
  { id: 8, name: '张田园', title: '田园生活家', reputation: 600, totalContributions: 14, completedTasks: 11, totalReward: 2.0, skills: ['田园生活', '自然体验'], communities: [2], participationScore: 70, activityScore: 68, avatarSeed: 'field1' }
]

/**
 * 获取社群列表（公开列表或我加入的）
 * @param options.mine 为 true 时返回当前用户已加入的社区（需登录）
 * @param options.q 搜索关键词
 */
export const getCommunities = async (
  options?: { mine?: boolean; q?: string },
  baseUrl?: string
): Promise<Community[]> => {
  const url = baseUrl ?? getApiBaseUrl()
  const params = new URLSearchParams()
  if (options?.mine) params.set('mine', '1')
  if (options?.q) params.set('q', options.q)
  const res = await fetch(`${url}/api/communities?${params}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || '获取社区列表失败')
  }
  const list = await res.json()
  return (list || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    description: c.description || '',
    memberCount: c.memberCount ?? 0,
    totalPoints: 0,
    pointName: c.pointName || '积分',
    pointsMode: c.pointsMode === 'chain' ? 'chain' : 'db',
    markdownIntro: c.markdownIntro,
    slug: c.slug,
    isPublic: c.isPublic,
    superAdminId: c.superAdminId,
    avatarUrl: c.avatarUrl ?? c.avatar_url ?? null,
    createdAt: c.createdAt || '',
  }))
}

/**
 * 根据 ID 获取单个社群详情（可选传 slug 查看私有社区基础信息）
 */
export const getCommunityById = async (
  id: string,
  baseUrl?: string,
  options?: { slug?: string }
): Promise<Community | null> => {
  const url = baseUrl ?? getApiBaseUrl()
  const params = options?.slug ? `?slug=${encodeURIComponent(options.slug)}` : ''
  const res = await fetch(`${url}/api/communities/${id}${params}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (res.status === 404) return null
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || '获取社区详情失败')
  }
  const c = await res.json()
  const bg = c.backgroundImages ?? c.background_images
  const backgroundImages = Array.isArray(bg) ? bg.filter((u: any) => typeof u === 'string').slice(0, 3) : []
  return {
    id: c.id,
    name: c.name,
    description: c.description || '',
    memberCount: c.memberCount ?? 0,
    totalPoints: c.totalPoints ?? 0,
    pointName: c.pointName || '积分',
    pointsMode: c.pointsMode === 'chain' ? 'chain' : 'db',
    billingEnabled: c.billingEnabled === true,
    myPoints: typeof c.myPoints === 'number' ? c.myPoints : Number(c.myPoints || 0) || 0,
    markdownIntro: c.markdownIntro,
    slug: c.slug,
    isPublic: c.isPublic,
    superAdminId: c.superAdminId,
    avatarUrl: c.avatarUrl ?? c.avatar_url ?? null,
    backgroundImages,
    myRole: c.myRole,
    createdAt: c.createdAt || '',
  }
}

/** 社区成员项（后端返回） */
export interface CommunityMemberItem {
  userId: string
  name?: string
  avatar?: string
  role: 'member' | 'sub_admin' | 'super_admin'
  joinedAt: string
}

/**
 * 获取社群成员列表（需登录且为成员）
 * 返回格式兼容首页村民展示：id(userId)、name、avatar、avatarSeed、role、joinedAt
 */
export const getCommunityMembers = async (
  communityId: string,
  baseUrl?: string
): Promise<(CommunityMemberItem & { id: string; avatarSeed?: string })[]> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/members`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || '获取成员列表失败')
  }
  const list = await res.json() as CommunityMemberItem[]
  return (list || []).map(m => ({
    ...m,
    id: m.userId,
    avatarSeed: m.avatar || m.name || m.userId,
  }))
}

/** 发布权限范围：admins=仅管理员；everyone=全体成员；custom=管理员+指定成员 */
export type PublishScope = 'admins' | 'everyone' | 'custom'

export interface CommunityPublishPermissions {
  taskScope: PublishScope
  eventScope: PublishScope
  taskUserIds: string[]
  eventUserIds: string[]
  myRole?: 'member' | 'sub_admin' | 'super_admin'
  canPublishTask?: boolean
  canPublishEvent?: boolean
}

/** 读取社区发布权限（需为社区成员） */
export const getCommunityPublishPermissions = async (
  communityId: string,
  baseUrl?: string
): Promise<CommunityPublishPermissions> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/publish-permissions`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '获取发布权限失败')
  return {
    taskScope: data.taskScope === 'admins' || data.taskScope === 'custom' ? data.taskScope : 'everyone',
    eventScope: data.eventScope === 'everyone' || data.eventScope === 'custom' ? data.eventScope : 'admins',
    taskUserIds: Array.isArray(data.taskUserIds) ? data.taskUserIds : [],
    eventUserIds: Array.isArray(data.eventUserIds) ? data.eventUserIds : [],
    myRole: data.myRole,
    canPublishTask: data.canPublishTask === true,
    canPublishEvent: data.canPublishEvent === true,
  }
}

/** 保存社区发布权限（仅总管理员） */
export const updateCommunityPublishPermissions = async (
  communityId: string,
  payload: Pick<CommunityPublishPermissions, 'taskScope' | 'eventScope' | 'taskUserIds' | 'eventUserIds'>,
  baseUrl?: string
): Promise<CommunityPublishPermissions> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/publish-permissions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '保存发布权限失败')
  return data
}

/** 加入社区（公开直接加入，私有传 slug 后提交申请） */
export const joinCommunity = async (
  communityId: string,
  baseUrl: string,
  body?: { slug?: string }
): Promise<{ result: string; message?: string }> => {
  const res = await fetch(`${baseUrl}/api/communities/${communityId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body || {}),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '加入失败')
  return data
}

/** 凭邀请码加入（仅传 slug，后端查社区并加入或提交申请） */
export const joinCommunityByInviteCode = async (
  slug: string,
  baseUrl?: string
): Promise<{ result: string; message?: string; communityId?: string }> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/join-by-invite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ slug: slug.trim().toLowerCase().replace(/\s+/g, '-') }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '加入失败')
  return data
}

/** 退出社区 */
export const leaveCommunity = async (communityId: string, baseUrl: string): Promise<void> => {
  const res = await fetch(`${baseUrl}/api/communities/${communityId}/leave`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '退出失败')
}

/** 公告项（按社区） */
export interface Announcement {
  id: string
  communityId: string
  authorId: string
  title: string
  content?: string
  isPinned: boolean
  createdAt: string
  updatedAt: string
}

/** 获取社区公告列表 */
export const getCommunityAnnouncements = async (
  communityId: string,
  baseUrl?: string
): Promise<Announcement[]> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/announcements`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (!res.ok) throw new Error('获取公告失败')
  const list = await res.json()
  return list || []
}

/** 创建社区公告（仅社区管理员） */
export const createCommunityAnnouncement = async (
  communityId: string,
  payload: { title: string; content?: string; isPinned?: boolean },
  baseUrl?: string
): Promise<Announcement> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/announcements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({
      title: payload.title,
      content: payload.content ?? '',
      is_pinned: !!payload.isPinned,
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '发布公告失败')
  return data
}

/** 更新社区公告（仅社区管理员） */
export const updateCommunityAnnouncement = async (
  communityId: string,
  announcementId: string,
  payload: { title?: string; content?: string; isPinned?: boolean },
  baseUrl?: string
): Promise<Announcement> => {
  const url = baseUrl ?? getApiBaseUrl()
  const body: Record<string, any> = {}
  if (payload.title !== undefined) body.title = payload.title
  if (payload.content !== undefined) body.content = payload.content
  if (payload.isPinned !== undefined) body.is_pinned = !!payload.isPinned
  const res = await fetch(`${url}/api/communities/${communityId}/announcements/${announcementId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '更新公告失败')
  return data
}

/** 删除社区公告（仅社区管理员） */
export const deleteCommunityAnnouncement = async (
  communityId: string,
  announcementId: string,
  baseUrl?: string
): Promise<void> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/announcements/${announcementId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '删除公告失败')
}

/** 创建社区（仅系统管理员） */
export const createCommunity = async (
  payload: {
    name: string
    slug: string
    description?: string
    markdownIntro?: string
    isPublic?: boolean
    pointName?: string
    superAdminId?: string
    avatarUrl?: string
  },
  baseUrl?: string
): Promise<Community> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({
      name: payload.name,
      slug: payload.slug,
      description: payload.description,
      markdown_intro: payload.markdownIntro,
      is_public: payload.isPublic !== false,
      point_name: payload.pointName || '积分',
      super_admin_id: payload.superAdminId || null,
      avatar_url: payload.avatarUrl || null,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || '创建失败')
  }
  const c = await res.json()
  return {
    id: c.id,
    name: c.name,
    description: c.description || '',
    memberCount: c.memberCount ?? 0,
    pointName: c.pointName || '积分',
    markdownIntro: c.markdownIntro,
    slug: c.slug,
    isPublic: c.isPublic,
    superAdminId: c.superAdminId,
    avatarUrl: c.avatarUrl ?? c.avatar_url ?? null,
    createdAt: c.createdAt || '',
  }
}

/** 更新社区（名称、简介、公开性、头像等，需总管理员或系统管理员） */
export const updateCommunity = async (
  communityId: string,
  payload: {
    name?: string
    description?: string
    markdownIntro?: string
    isPublic?: boolean
    pointName?: string
    avatarUrl?: string | null
    backgroundImages?: string[]
  },
  baseUrl?: string
): Promise<Community> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || '更新失败')
  }
  const c = await res.json()
  const bg = c.backgroundImages ?? c.background_images
  const backgroundImages = Array.isArray(bg)
    ? bg.filter((u: any) => typeof u === 'string' && u.trim()).slice(0, 3)
    : []
  return {
    id: c.id,
    name: c.name,
    description: c.description || '',
    memberCount: c.memberCount ?? 0,
    pointName: c.pointName || '积分',
    markdownIntro: c.markdownIntro,
    slug: c.slug,
    isPublic: c.isPublic,
    avatarUrl: c.avatarUrl ?? c.avatar_url ?? null,
    backgroundImages,
    myRole: c.myRole,
    createdAt: c.createdAt || '',
  }
}

/** 转让总管理员 */
export const transferSuperAdmin = async (
  communityId: string,
  body: { targetUserId: string; demoteTo: 'member' | 'sub_admin' },
  baseUrl?: string
): Promise<void> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/transfer-super-admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '转让失败')
}

/** 添加成员（管理员直接添加，无需审批） */
export const addCommunityMember = async (
  communityId: string,
  body: { userId: string; role?: 'member' | 'sub_admin' },
  baseUrl?: string
): Promise<void> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '添加失败')
}

/** 更新成员角色或移除成员 */
export const patchCommunityMember = async (
  communityId: string,
  userId: string,
  body: { action: 'remove' } | { role: 'member' | 'sub_admin' },
  baseUrl?: string
): Promise<void> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/members/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || '操作失败')
}

/** 入群申请项 */
export interface JoinRequestItem {
  id: string
  userId: string
  name?: string
  avatar?: string
  status: string
  createdAt: string
}

/** 待审批入群申请列表 */
export const getCommunityJoinRequests = async (communityId: string, baseUrl?: string): Promise<JoinRequestItem[]> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/join-requests`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (!res.ok) throw new Error('获取申请列表失败')
  return res.json()
}

/** 通过/拒绝入群申请 */
export const approveJoinRequest = async (communityId: string, requestId: string, baseUrl?: string): Promise<void> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/join-requests/${requestId}/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() } })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || '操作失败')
}
export const rejectJoinRequest = async (communityId: string, requestId: string, baseUrl?: string): Promise<void> => {
  const url = baseUrl ?? getApiBaseUrl()
  const res = await fetch(`${url}/api/communities/${communityId}/join-requests/${requestId}/reject`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() } })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || '操作失败')
}

/**
 * 获取所有成员列表
 */
export const getMembers = async (): Promise<Member[]> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  return mockMembers
}

/**
 * 根据 ID 获取单个成员详情
 * 调用后端 API 获取用户信息，并转换为 Member 格式
 * 
 * @param id 用户ID（UUID 字符串或数字）
 * @param baseUrl API 基础 URL（可选，如果不提供会从环境变量读取）
 */
export const getMemberById = async (id: number | string, baseUrl?: string): Promise<Member | null> => {
  try {
    // 如果没有提供 baseUrl，从环境变量读取
    if (!baseUrl) {
      baseUrl = getApiBaseUrl()
    }
    
    const userId = String(id) // 确保是字符串类型（UUID）
    
    const response = await fetch(`${baseUrl}/api/auth/users/${userId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      if (response.status === 404) {
        // 用户不存在，返回 null
        console.error(`User not found.`,response.statusText);
        return null;
      }
      console.error(`Failed to get member: ${response.statusText}`)
      throw new Error(`Failed to get member: ${response.statusText}`)
    }

    const data = await response.json()
    
    if (data.result !== 'ok' || !data.user) {
      return null
    }

    const user = data.user

    // 将后端 User 格式转换为前端 Member 格式
    // 注意：部分字段（如 reputation, totalContributions 等）暂时使用默认值
    // 等后续实现了这些功能后再从数据库获取
    const member: Member = {
      id: typeof id === 'number' ? id : parseInt(user.id.slice(0, 8), 16) || 0, // 将 UUID 转换为数字 ID（临时方案，用于兼容前端）
      name: user.name || '未知用户',
      bio: user.bio || undefined,
      avatar: user.avatar || undefined,
      title: undefined, // 暂时没有头衔字段
      reputation: 0, // 暂时使用默认值，后续可以从任务完成数等计算
      totalContributions: 0, // 暂时使用默认值
      completedTasks: 0, // 暂时使用默认值，后续可以从任务表统计
      totalReward: 0, // 暂时使用默认值，后续可以从任务表统计
      skills: [], // 暂时使用空数组
      communities: [], // 暂时使用空数组（数据库中没有社区表）
      participationScore: 0, // 暂时使用默认值
      activityScore: 0, // 暂时使用默认值
      avatarSeed: user.id, // 使用用户 ID 作为头像种子
    }

    return member
  } catch (error) {
    console.error('Failed to get member by ID:', error)
    return null
  }
}

/**
 * 根据成员ID获取钱包地址
 * 从后端 API 获取真实的钱包地址（evm_chain_address)
 */
export const getWalletAddressByMemberId = async (id: number | string): Promise<string> => {
  try {
    const baseUrl = getApiBaseUrl()
    const userId = String(id) // 确保是字符串类型（UUID）

    const response = await fetch(`${baseUrl}/api/auth/users/${userId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      console.error('Failed to get wallet address:', response.statusText)
      return ''
    }

    const data = await response.json()

    // 返回真实的钱包地址，如果没有则返回空字符串
    return data.user?.evm_chain_address || ''

  } catch (error) {
    console.error('Failed to get wallet address by member ID:', error)
    return ''
  }
}

/**
 * 获取网络图数据（包含节点和连接）
 * 根据参与度和活跃度进行加权
 */
export const getNetworkData = async (): Promise<{ nodes: NetworkNode[], links: NetworkLink[] }> => {
  await new Promise(resolve => setTimeout(resolve, 300))
  
  const nodes: NetworkNode[] = []
  const links: NetworkLink[] = []
  
  // 添加社群节点
  mockCommunities.forEach(comm => {
    // 将 UUID 转换为数字 ID 用于 mock 数据兼容性（临时处理）
    const commIdNum = comm.id === DEFAULT_COMMUNITY_UUID ? 1 : 
                      comm.id === '00000000-0000-0000-0000-000000000002' ? 2 : null
    if (commIdNum === null) return
    
    // 社群的价值基于成员数量和活跃度
    const memberCount = mockMembers.filter(m => m.communities.includes(commIdNum)).length
    const avgParticipation = mockMembers
      .filter(m => m.communities.includes(commIdNum))
      .reduce((sum, m) => sum + m.participationScore, 0) / memberCount || 0
    const avgActivity = mockMembers
      .filter(m => m.communities.includes(commIdNum))
      .reduce((sum, m) => sum + m.activityScore, 0) / memberCount || 0
    
    // 综合权重 = 成员数 * (参与度 + 活跃度) / 2
    const value = Math.round(memberCount * (avgParticipation + avgActivity) / 2)
    
    nodes.push({
      id: `comm${comm.id}`,
      name: comm.name,
      type: 'COMMUNITY',
      value: value,
      participationScore: avgParticipation,
      activityScore: avgActivity,
      location: comm.location
    })
  })
  
  // 添加成员节点
  mockMembers.forEach(member => {
    // 成员的价值基于参与度和活跃度的加权平均
    const value = Math.round((member.participationScore * 0.6 + member.activityScore * 0.4) * 10)
    
    nodes.push({
      id: `user${member.id}`,
      name: member.name,
      type: 'USER',
      value: value,
      participationScore: member.participationScore,
      activityScore: member.activityScore,
      communityId: member.communities[0] // 主要社群
    })
    
    // 创建成员与社群的连接
    member.communities.forEach(commId => {
      // 连接权重基于成员的参与度和活跃度
      const weight = Math.round((member.participationScore + member.activityScore) / 20)
      links.push({
        source: `user${member.id}`,
        target: `comm${commId}`,
        weight: Math.max(1, weight) // 最小权重为1
      })
    })
    
    // 创建成员之间的连接（同一社群的成员）
    member.communities.forEach(commId => {
      const sameCommunityMembers = mockMembers.filter(
        m => m.id !== member.id && m.communities.includes(commId)
      )
      
      // 只连接活跃度相近的成员（避免连接过多）
      sameCommunityMembers.forEach(otherMember => {
        const activityDiff = Math.abs(member.activityScore - otherMember.activityScore)
        if (activityDiff < 20 && Math.random() > 0.7) { // 30%概率连接
          const weight = Math.round((100 - activityDiff) / 10)
          // 检查是否已存在反向连接
          if (!links.find(l => 
            (l.source === `user${otherMember.id}` && l.target === `user${member.id}`) ||
            (l.source === `user${member.id}` && l.target === `user${otherMember.id}`)
          )) {
            links.push({
              source: `user${member.id}`,
              target: `user${otherMember.id}`,
              weight: Math.max(1, weight)
            })
          }
        }
      })
    })
  })
  
  return { nodes, links }
}

/**
 * 活动日志数据结构
 */
export interface ActivityLog {
  id: number
  type: 'join' | 'complete_task' | 'create_proposal' | 'new_community'
  userId?: number
  userName?: string
  targetId: number // communityId or taskId
  targetName: string
  timestamp: string
}

/**
 * 交易记录数据结构
 */
export interface Transaction {
  id: number
  type: 'in' | 'out'
  title: string
  date: string
  amount: number
  currency: string  // 'CP', 'ETH', 'ZWP', 'NTD' 等
  taskId?: number   // 关联的任务ID
  taskTitle?: string // 任务标题
}

/**
 * 社区交易记录数据结构（包含用户信息）
 */
export interface CommunityTransaction {
  id: number
  userId: number
  userName: string
  userAvatarSeed?: string
  type: 'in' | 'out'
  title: string
  date: string
  amount: number
  currency: string
  taskId?: number
  taskTitle?: string
}

/**
 * 获取活动日志（Live Feed）
 */
export const getActivityFeed = async (): Promise<ActivityLog[]> => {
  await new Promise(resolve => setTimeout(resolve, 100))
  
  // Mock 一些动态数据
  const logs: ActivityLog[] = [
    { id: 1, type: 'join', userId: 5, userName: '吴新手', targetId: 1, targetName: '有种行动队', timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString() },
    { id: 2, type: 'complete_task', userId: 1, userName: '赵园丁', targetId: 101, targetName: '修剪灌木', timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString() },
    { id: 3, type: 'join', userId: 8, userName: '张田园', targetId: 2, targetName: '南塘', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString() },
    { id: 4, type: 'complete_task', userId: 6, userName: '李素舍', targetId: 102, targetName: '民宿接待', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString() },
    { id: 5, type: 'create_proposal', userId: 2, userName: '钱农夫', targetId: 1, targetName: '增加堆肥箱', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString() },
    { id: 6, type: 'join', userId: 7, userName: '王乡村', targetId: 2, targetName: '南塘', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString() }
  ]
  
  return logs
}

/**
 * 获取社区所有成员的交易记录
 * @param communityId 社区ID
 */
export const getCommunityTransactions = async (communityId: number): Promise<CommunityTransaction[]> => {
  await new Promise(resolve => setTimeout(resolve, 300))
  
  try {
    // 获取该社区的所有成员
    const members = mockMembers.filter(m => m.communities.includes(communityId))
    
    // 获取所有成员的交易记录
    const allTransactions: CommunityTransaction[] = []
    
    for (const member of members) {
      const userTransactions = await getTransactions(member.id)
      
      // 转换为社区交易记录格式
      for (const tx of userTransactions) {
        allTransactions.push({
          id: tx.id,
          userId: member.id,
          userName: member.name,
          userAvatarSeed: member.avatarSeed,
          type: tx.type,
          title: tx.title,
          date: tx.date,
          amount: tx.amount,
          currency: tx.currency,
          taskId: tx.taskId,
          taskTitle: tx.taskTitle
        })
      }
    }
    
    // 按时间倒序排列（最新的在前）
    return allTransactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  } catch (error) {
    console.error('Failed to load community transactions:', error)
    return []
  }
}

// ==================== Semi转账跳转相关 ====================

/**
 * 构造跳转到Semi-app转账页面的链接
 * @param receiverAddress 接收方钱包地址（参与者的钱包地址）
 * @param amount 转账金额（字符串格式，如 "100"）
 * @param opts 可选参数：链/代币/跳转基址及备注信息
 * @returns Semi-app转账页面URL
 */
export function buildSemiTransferUrl(
  receiverAddress: string,
  amount: string,
  opts?: {
    semiAppUrl: string
    tokenAddress?: string
    chainId?: number
    /** backward compat: old param name used by semi */
    task_id?: string
    /** scheme A: task_info_id UUID */
    pool_uuid?: string
    /** scheme A: task row UUID */
    task_uuid?: string
    memo?: string
    receiver_remark?: string
    metadata?: string
  }
): string {
  const semiAppBaseUrl = (opts?.semiAppUrl || '').replace(/\/+$/, '')
  const tokenAddress = opts?.tokenAddress || '0x7563cb33148cD2b929ed85e69F697be13b515Bd0' // NT代币
  const chainId = opts?.chainId ?? 10 // Optimism

  const params = new URLSearchParams({
    chain_id: chainId.toString(),
    token_address: tokenAddress,
    to: receiverAddress,
    amount: amount,
  })

  if (opts?.task_id) params.set('task_id', opts.task_id)
  if (opts?.pool_uuid) params.set('pool_uuid', opts.pool_uuid)
  if (opts?.task_uuid) params.set('task_uuid', opts.task_uuid)
  if (opts?.memo) params.set('memo', opts.memo.trim().slice(0, 32))
  if (opts?.receiver_remark) params.set('receiver_remark', opts.receiver_remark.trim().slice(0, 32))
  if (opts?.metadata) params.set('metadata', opts.metadata)

  return `${semiAppBaseUrl}/transfer?${params.toString()}`
}

/**
 * 根据用户ID获取钱包地址
 * @param userId 用户ID
 * @param baseUrl API基础URL
 * @returns 钱包地址或null
 */
export async function getWalletAddressByUserId(
  userId: string,
  baseUrl: string
): Promise<string | null> {
  try {
    const response = await fetch(`${baseUrl}/api/auth/users/${userId}`)
    if (!response.ok) return null
    const data = await response.json()
    return data.user?.evm_chain_address || null
  } catch (error) {
    console.error('Get wallet address error:', error)
    return null
  }
}

/** 社区圈长按打赏：打开 Semi 向指定用户转 1 NT */
export async function openTipToSemi(
  receiverUserId: string,
  getBaseUrl: () => string,
  semiAppUrl?: string
): Promise<boolean> {
  const baseUrl = getBaseUrl()
  const address = await getWalletAddressByUserId(receiverUserId, baseUrl)
  if (!address) return false

  const url = buildSemiTransferUrl(address, '1', {
    semiAppUrl: semiAppUrl || 'https://www.semi.im',
  })
  window.open(url, '_blank')
  return true
}

// ==================== 社区商城 API ====================

export interface MarketplaceTag {
  id: string
  name: string
  colorHex: string
  sortOrder?: number
  createdAt?: string
  archived?: boolean
}

export interface MarketplaceSeller {
  id: string
  name: string | null
  avatar: string | null
  semiId?: string | null
  handle?: string | null
}

export interface MarketplaceListing {
  id: string
  communityId: string
  sellerId: string
  title: string
  description: string
  price: number
  status: 'active' | 'locked' | 'sold' | 'withdrawn'
  buyerId: string | null
  lockedAt: string | null
  soldAt: string | null
  createdAt: string
  imageUrls: string[]
  tags: MarketplaceTag[]
  seller: MarketplaceSeller | null
  buyer?: MarketplaceSeller | null
}

export interface MarketplaceReviewItem {
  id: string
  listingId: string
  rating: number
  content: string
  createdAt: string
  productTitle: string
  buyer: { id: string; name: string | null; avatar: string | null } | null
  seller: { id: string; name: string | null; avatar: string | null } | null
}

async function marketplaceFetch<T>(
  baseUrl: string,
  communityId: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${baseUrl}/api/marketplace/${communityId}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...options.headers }
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const d = data as { message?: string; result?: string }
    throw new Error(d.message || `请求失败 ${res.status}`)
  }
  return data as T
}

export async function getMarketplaceTags(communityId: string, baseUrl: string): Promise<MarketplaceTag[]> {
  const data = await marketplaceFetch<{ tags: MarketplaceTag[] }>(baseUrl, communityId, '/tags')
  return data.tags || []
}

export async function createMarketplaceTag(
  communityId: string,
  body: { name: string; colorHex?: string },
  baseUrl: string
): Promise<MarketplaceTag> {
  const data = await marketplaceFetch<{ tag: MarketplaceTag }>(baseUrl, communityId, '/tags', {
    method: 'POST',
    body: JSON.stringify(body)
  })
  return data.tag
}

export async function updateMarketplaceTag(
  communityId: string,
  tagId: string,
  body: { name?: string; colorHex?: string },
  baseUrl: string
): Promise<MarketplaceTag> {
  const data = await marketplaceFetch<{ tag: MarketplaceTag }>(baseUrl, communityId, `/tags/${tagId}`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  })
  return data.tag
}

export async function deleteMarketplaceTag(communityId: string, tagId: string, baseUrl: string): Promise<void> {
  await marketplaceFetch(baseUrl, communityId, `/tags/${tagId}`, { method: 'DELETE' })
}

export async function listMarketplaceListings(
  communityId: string,
  params: { q?: string; tagId?: string; limit?: number; offset?: number },
  baseUrl: string
): Promise<{ listings: MarketplaceListing[]; total: number }> {
  const sp = new URLSearchParams()
  if (params.q) sp.set('q', params.q)
  if (params.tagId) sp.set('tagId', params.tagId)
  if (params.limit != null) sp.set('limit', String(params.limit))
  if (params.offset != null) sp.set('offset', String(params.offset))
  const q = sp.toString()
  return marketplaceFetch(baseUrl, communityId, `/listings${q ? `?${q}` : ''}`)
}

export async function getMarketplaceListing(
  communityId: string,
  listingId: string,
  baseUrl: string
): Promise<{ listing: MarketplaceListing; review: any | null }> {
  return marketplaceFetch(baseUrl, communityId, `/listings/${listingId}`)
}

export async function createMarketplaceListing(
  communityId: string,
  body: {
    id?: string
    title: string
    description: string
    price: number
    imageUrls: string[]
    tagIds: string[]
  },
  baseUrl: string
): Promise<MarketplaceListing> {
  const data = await marketplaceFetch<{ listing: MarketplaceListing }>(baseUrl, communityId, '/listings', {
    method: 'POST',
    body: JSON.stringify(body)
  })
  return data.listing
}

export async function updateMarketplaceListing(
  communityId: string,
  listingId: string,
  body: Partial<{ title: string; description: string; price: number; imageUrls: string[]; tagIds: string[] }>,
  baseUrl: string
): Promise<MarketplaceListing> {
  const data = await marketplaceFetch<{ listing: MarketplaceListing }>(
    baseUrl,
    communityId,
    `/listings/${listingId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body)
    }
  )
  return data.listing
}

export async function withdrawMarketplaceListing(communityId: string, listingId: string, baseUrl: string): Promise<void> {
  await marketplaceFetch(baseUrl, communityId, `/listings/${listingId}/withdraw`, { method: 'POST' })
}

export async function cancelMarketplaceLock(communityId: string, listingId: string, baseUrl: string): Promise<void> {
  await marketplaceFetch(baseUrl, communityId, `/listings/${listingId}/cancel-lock`, { method: 'POST' })
}

export async function submitMarketplaceReview(
  communityId: string,
  listingId: string,
  body: { rating: number; content?: string },
  baseUrl: string
): Promise<void> {
  await marketplaceFetch(baseUrl, communityId, `/listings/${listingId}/review`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export async function listMarketplaceCommunityReviews(
  communityId: string,
  params: { limit?: number; offset?: number },
  baseUrl: string
): Promise<{ reviews: MarketplaceReviewItem[]; total: number }> {
  const sp = new URLSearchParams()
  if (params.limit != null) sp.set('limit', String(params.limit))
  if (params.offset != null) sp.set('offset', String(params.offset))
  const q = sp.toString()
  return marketplaceFetch(baseUrl, communityId, `/reviews${q ? `?${q}` : ''}`)
}

// ==================== 社区活动 API ====================

export interface CalendarTag {
  id: string
  name: string
  colorHex: string
  sortOrder?: number
  archived?: boolean
}

export interface CommunityEventOccurrence {
  id: string
  sequenceNo: number
  activityStart: string
  activityEnd: string
}

export interface CommunityEventOption {
  id: string
  title: string
  price: number
}

export interface CommunityEventListItem {
  id: string
  communityId: string
  creatorId: string
  kind: 'single' | 'composite' | 'pack'
  title: string
  description: string
  noteEnabled: boolean
  isPinned?: boolean
  registrationStart: string
  registrationEnd: string
  /** 付费时 Semi 转账目标地址（非发布人个人钱包时由发布方填写） */
  paymentAddress: string
  /** 活动地点文字地址 */
  locationText?: string
  /** 活动地点纬度（可选，配合 locationLng 使用） */
  locationLat?: number | null
  /** 活动地点经度（可选） */
  locationLng?: number | null
  /** 报名人数上限，null 或未设置表示不限 */
  maxCapacity?: number | null
  /** 已报名去重人数 */
  participantUserCount?: number
  tag: { id: string; name: string; colorHex: string } | null
  packFrequency?: string | null
  packRangeStart?: string | null
  packRangeEnd?: string | null
  options: CommunityEventOption[]
  occurrences: CommunityEventOccurrence[]
  participantCount: number
  myOccIds: string[]
}

async function communityEventsFetch<T>(
  baseUrl: string,
  communityId: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${baseUrl}/api/community-events/${communityId}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...options.headers }
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const d = data as { message?: string }
    throw new Error(d.message || `请求失败 ${res.status}`)
  }
  return data as T
}

export async function listCalendarTags(communityId: string, baseUrl: string): Promise<CalendarTag[]> {
  const data = await communityEventsFetch<{ tags: CalendarTag[] }>(baseUrl, communityId, '/calendar-tags')
  return data.tags || []
}

export async function createCalendarTag(
  communityId: string,
  body: { name: string; colorHex?: string },
  baseUrl: string
): Promise<CalendarTag> {
  const data = await communityEventsFetch<{ tag: CalendarTag }>(baseUrl, communityId, '/calendar-tags', {
    method: 'POST',
    body: JSON.stringify(body)
  })
  return data.tag
}

export async function updateCalendarTag(
  communityId: string,
  tagId: string,
  body: { name?: string; colorHex?: string },
  baseUrl: string
): Promise<CalendarTag> {
  const data = await communityEventsFetch<{ tag: CalendarTag }>(baseUrl, communityId, `/calendar-tags/${tagId}`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  })
  return data.tag
}

export async function deleteCalendarTag(communityId: string, tagId: string, baseUrl: string): Promise<void> {
  await communityEventsFetch(baseUrl, communityId, `/calendar-tags/${tagId}`, { method: 'DELETE' })
}

// ==================== 任务标签 API ====================

export interface TaskTag {
  id: string
  name: string
  colorHex: string
  sortOrder?: number
  archived?: boolean
}

async function taskTagsFetch<T>(
  baseUrl: string,
  communityId: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${baseUrl}/api/tasks/tags/${communityId}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...options.headers }
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const d = data as { message?: string }
    throw new Error(d.message || `请求失败 ${res.status}`)
  }
  return data as T
}

export async function listTaskTags(communityId: string, baseUrl: string): Promise<TaskTag[]> {
  const data = await taskTagsFetch<{ tags: TaskTag[] }>(baseUrl, communityId, '')
  return data.tags || []
}

export async function createTaskTag(
  communityId: string,
  body: { name: string; colorHex?: string },
  baseUrl: string
): Promise<TaskTag> {
  const data = await taskTagsFetch<{ tag: TaskTag }>(baseUrl, communityId, '', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  return data.tag
}

export async function updateTaskTag(
  communityId: string,
  tagId: string,
  body: { name?: string; colorHex?: string },
  baseUrl: string
): Promise<TaskTag> {
  const data = await taskTagsFetch<{ tag: TaskTag }>(baseUrl, communityId, `/${tagId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  return data.tag
}

export async function deleteTaskTag(communityId: string, tagId: string, baseUrl: string): Promise<void> {
  await taskTagsFetch(baseUrl, communityId, `/${tagId}`, { method: 'DELETE' })
}

export async function listCommunityEvents(
  communityId: string,
  params: { tagId?: string; mine?: boolean; limit?: number; offset?: number },
  baseUrl: string
): Promise<{ events: CommunityEventListItem[]; total: number }> {
  const sp = new URLSearchParams()
  if (params.tagId) sp.set('tagId', params.tagId)
  if (params.mine) sp.set('mine', '1')
  if (params.limit != null) sp.set('limit', String(params.limit))
  if (params.offset != null) sp.set('offset', String(params.offset))
  const q = sp.toString()
  return communityEventsFetch(baseUrl, communityId, `/events${q ? `?${q}` : ''}`)
}

/** 日历视图：按本地区间加载与该时间段有场次交集的活动（月/周/日切换时调用） */
export async function listCommunityEventsCalendar(
  communityId: string,
  params: { from: string; to: string; tagId?: string; mine?: boolean },
  baseUrl: string
): Promise<{ events: CommunityEventListItem[]; total: number }> {
  const sp = new URLSearchParams()
  sp.set('from', params.from)
  sp.set('to', params.to)
  if (params.tagId) sp.set('tagId', params.tagId)
  if (params.mine) sp.set('mine', '1')
  return communityEventsFetch(baseUrl, communityId, `/events/calendar?${sp.toString()}`)
}

export async function getCommunityEvent(
  communityId: string,
  eventId: string,
  baseUrl: string
): Promise<{
  event: CommunityEventListItem
  participations: Array<{
    id: string
    occurrenceId: string
    userId: string
    user: { id: string; name: string | null; avatar: string | null } | null
    optionTitle: string
    remark: string
    createdAt: string
    /** P6：付款态由链上对账写入 */
    paymentStatus: 'unpaid' | 'paid' | 'refunded'
    paidAt: string | null
  }>
  matrixUsers: Array<{
    user: any
    cells: Record<string, { optionTitle: string; remark: string; price: number; paymentStatus: 'unpaid' | 'paid' | 'refunded' }>
  }>
  currentOccurrenceId: string | null
  registrationOpen: boolean
}> {
  return communityEventsFetch(baseUrl, communityId, `/events/${eventId}`)
}

export async function createCommunityEvent(
  communityId: string,
  body: Record<string, unknown>,
  baseUrl: string
): Promise<{ event: CommunityEventListItem }> {
  return communityEventsFetch(baseUrl, communityId, '/events', {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export async function deleteCommunityEvent(
  communityId: string,
  eventId: string,
  baseUrl: string
): Promise<{ ok: boolean; draft?: Record<string, unknown> }> {
  return communityEventsFetch(baseUrl, communityId, `/events/${eventId}`, { method: 'DELETE' })
}

export async function pinCommunityEvent(
  communityId: string,
  eventId: string,
  isPinned: boolean,
  baseUrl: string
): Promise<void> {
  await communityEventsFetch(baseUrl, communityId, `/events/${eventId}/pin`, {
    method: 'PATCH',
    body: JSON.stringify({ isPinned })
  })
}

export async function registerCommunityEvent(
  communityId: string,
  eventId: string,
  body: { occurrenceId: string; optionId?: string; remark?: string },
  baseUrl: string
): Promise<{ ok: boolean; price: number; billId: string | null; optionTitle: string }> {
  return communityEventsFetch(baseUrl, communityId, `/events/${eventId}/register`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export async function cancelCommunityEventRegistration(
  communityId: string,
  eventId: string,
  occurrenceId: string,
  baseUrl: string
): Promise<void> {
  await communityEventsFetch(
    baseUrl,
    communityId,
    `/events/${eventId}/occurrences/${occurrenceId}/register`,
    { method: 'DELETE' }
  )
}

// ==================== 日历任务卡片 API ====================

/** 日历任务卡片标签类型 */
export type CalendarTaskLabelType = 'start' | 'deadline' | 'submit_deadline'

/** 日历任务卡片（后端返回的结构） */
export interface CalendarTaskCard {
  taskInfoId: string
  taskId: string
  title: string
  dateKey: string          // YYYY-MM-DD
  dateLabel: string        // 如 "开始日 06.05"
  labelType: CalendarTaskLabelType
  borderColor: string      // 预留可配置边框颜色，默认 #E53935
  sortTime: string         // ISO 时间戳，用于排序
  userStatus?: 'claimed' | 'submitted' | 'completed' | null  // 用户任务状态
}

/** 获取日历任务卡片（仅多人任务） */
export async function getTaskCalendarCards(
  communityId: string,
  params: { from: string; to: string; mine?: boolean },
  baseUrl: string
): Promise<{ cards: CalendarTaskCard[] }> {
  const sp = new URLSearchParams()
  sp.set('communityId', communityId)
  sp.set('from', params.from)
  sp.set('to', params.to)
  if (params.mine) sp.set('mine', '1')
  const res = await fetch(`${baseUrl}/api/tasks/calendar-cards?${sp.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json()
}

// ==================== 账单系统 API（PRD §12、§15） ====================
//
// 单位约定：所有金额均为「代币最小单位整数字符串」，展示时用 weiToToken(amount, decimals)。
// 带 _text 后缀的字段已是字符串，直接使用。

export type BillStatus = 'open' | 'checkout' | 'cancelled' | 'refunded'
export type BillItemType = 'marketplace_listing' | 'event_registration' | 'task_escrow'
export type BillItemStatus = 'active' | 'checked_out' | 'cancelled'
export type BillItemValidity =
  | 'valid'
  | 'invalid_sold'
  | 'invalid_expired'
  | 'invalid_removed'
  | 'invalid_price_changed'
  | 'unavailable'
export type FulfillmentStatus = 'pending_shipment' | 'shipped' | 'completed'
export type PaymentOrderStatus =
  | 'created'
  | 'awaiting'
  | 'confirming'
  | 'partially_confirmed'
  | 'confirmed'
  | 'cancelled'
  | 'expired'
  | 'refunded'
  | 'reorged'
export type PaymentScope = 'marketplace' | 'event' | 'task'
export type PaymentBearer = 'payee_bears' | 'payer_gross_up'
/** payment_splits.role（PRD §9，P0 冻结）：费用只走 fee_accruals，不单独上链 */
export type PaymentSplitRole = 'escrow_in' | 'payout' | 'refund'

export interface FeeSnapshot {
  scope: PaymentScope
  bearer: PaymentBearer
  platform_rate_bps: number
  community_rate_bps: number
  platform_payout_address: string
  community_payout_address: string
  gross_amount: string
  net_amount: string
  platform_fee: string
  community_fee: string
  payee_amount: string
  captured_at: string
}

export interface BillRow {
  id: string
  community_id: string
  buyer_id: string
  payment_mode_snapshot: 'direct' | 'escrow_split'
  chain_id: number
  token_address: string
  decimals: number
  status: BillStatus
  total_amount: string | number
  /** 精确总额（后端 ::text 别名，优先使用） */
  total_amount_text?: string
  currency: string
  expires_at: string | null
  created_at: string
}

export interface BillItemRow {
  id: string
  item_type: BillItemType
  ref_id: string
  variant_id: string | null
  title_snapshot: string
  unit_price_text: string
  quantity: number
  amount_text: string
  validity: BillItemValidity
  status: BillItemStatus
  fulfillment_status: FulfillmentStatus | null
  seller_id: string | null
  payment_order_id: string | null
  snapshot: Record<string, unknown> | null
  created_at: string
}

export interface PaymentOrderRow {
  id: string
  bill_id: string
  buyer_id: string
  payee_user_id: string | null
  payee_address: string
  scope: PaymentScope
  bearer: PaymentBearer
  chain_id: number
  token_address: string
  decimals: number
  amount_text: string
  fee_snapshot: FeeSnapshot | null
  status: PaymentOrderStatus
  expires_at: string | null
  created_at: string
}

export interface PaymentSplitRow {
  id: string
  payment_order_id: string
  role: PaymentSplitRole
  to_address: string
  amount_text: string
  chain_id: number
  token_address: string
  decimals: number
  status: string
  tx_hash: string | null
  sender_address: string | null
  is_payer_match: boolean | null
  confirmations: number | null
  paid_text: string | null
  remaining_text: string | null
  confirmed_at: string | null
}

export interface BillDetail {
  bill: BillRow
  items: BillItemRow[]
  orders: PaymentOrderRow[]
  splits: PaymentSplitRow[]
}

export interface BillingInvalidItem {
  itemId: string
  title?: string
  validity: BillItemValidity
  reason?: string
}

export interface BillingPaymentLink {
  splitId: string
  url: string
  state: string
  /** 十进制代币单位字符串（展示核对用） */
  amountDisplay: string
}

export interface CheckoutOrderSplit {
  id: string
  role: PaymentSplitRole
  toAddress: string
  amount: string
}

export interface CheckoutOrder {
  orderId: string
  scope: PaymentScope
  bearer: PaymentBearer
  payeeUserId: string | null
  payeeAddress: string
  chainId: number
  tokenAddress: string
  decimals: number
  amount: string
  feeSnapshot: FeeSnapshot | null
  itemIds: string[]
  splits: CheckoutOrderSplit[]
  reused: boolean
  paymentLinks: BillingPaymentLink[]
}

export interface CheckoutResult {
  ok: true
  billId: string
  immediate: boolean
  expiresAt: string
  orders: CheckoutOrder[]
  invalidItems: BillingInvalidItem[]
}

export interface RefundRequestResult {
  ok: boolean
  reason?: string
  refunds: Array<{ id: string; orderId: string; amount: string }>
}

/** 账单 API 错误：携带 code / invalidItems，便于结算失败时逐项提示（PRD §12.1） */
export class BillingApiError extends Error {
  status: number
  code?: string
  invalidItems?: BillingInvalidItem[]

  constructor(message: string, status: number, code?: string, invalidItems?: BillingInvalidItem[]) {
    super(message)
    this.name = 'BillingApiError'
    this.status = status
    this.code = code
    this.invalidItems = invalidItems
  }
}

async function billingFetch<T>(baseUrl: string, path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${baseUrl}/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders(), ...(options.headers || {}) }
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const d = data as {
      error?: string
      message?: string
      code?: string
      invalidItems?: BillingInvalidItem[]
    }
    throw new BillingApiError(
      d.error || d.message || `请求失败 ${res.status}`,
      res.status,
      d.code,
      d.invalidItems
    )
  }
  return data as T
}

/** 当前社区购物车账单（不存在则创建） */
export async function getCurrentBill(communityId: string, baseUrl: string): Promise<BillDetail> {
  return billingFetch(baseUrl, `/bills/current?communityId=${encodeURIComponent(communityId)}`)
}

export async function listMyBills(
  params: { communityId?: string; limit?: number; offset?: number } | undefined,
  baseUrl: string
): Promise<{ bills: BillRow[] }> {
  const p = params ?? {}
  const sp = new URLSearchParams()
  if (p.communityId) sp.set('communityId', p.communityId)
  if (p.limit != null) sp.set('limit', String(p.limit))
  if (p.offset != null) sp.set('offset', String(p.offset))
  const q = sp.toString()
  return billingFetch(baseUrl, `/bills${q ? `?${q}` : ''}`)
}

export async function getBillDetail(billId: string, baseUrl: string): Promise<BillDetail> {
  return billingFetch(baseUrl, `/bills/${billId}`)
}

export async function addBillItem(
  billId: string,
  body: { itemType: BillItemType; refId: string; variantId?: string; quantity?: number },
  baseUrl: string
): Promise<{ itemId: string; total: string }> {
  return billingFetch(baseUrl, `/bills/${billId}/items`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export async function removeBillItem(
  billId: string,
  itemId: string,
  baseUrl: string
): Promise<{ ok: boolean; total: string }> {
  return billingFetch(baseUrl, `/bills/${billId}/items/${itemId}`, { method: 'DELETE' })
}

/** 商城履约：pending_shipment → shipped → completed（PRD §12.8） */
export async function setBillItemFulfillment(
  billId: string,
  itemId: string,
  status: FulfillmentStatus,
  baseUrl: string
): Promise<{ ok: boolean; status?: FulfillmentStatus; reason?: string }> {
  return billingFetch(baseUrl, `/bills/${billId}/items/${itemId}/fulfillment`, {
    method: 'POST',
    body: JSON.stringify({ status })
  })
}

/** 结算：生成支付单与 SEMI 固定金额付款链接（PRD §12.2） */
export async function checkoutBill(
  billId: string,
  body: { direct?: boolean },
  baseUrl: string,
  idempotencyKey?: string
): Promise<CheckoutResult> {
  const headers: Record<string, string> = {}
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  return billingFetch(baseUrl, `/bills/${billId}/checkout`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  })
}

/** 挂回购物车：释放预占、账单回 open（PRD §12.3） */
export async function holdBill(billId: string, baseUrl: string): Promise<BillDetail & { ok: boolean }> {
  return billingFetch(baseUrl, `/bills/${billId}/hold`, { method: 'POST' })
}

export async function cancelBill(billId: string, baseUrl: string): Promise<{ ok: boolean }> {
  return billingFetch(baseUrl, `/bills/${billId}/cancel`, { method: 'POST' })
}

/** 发起退款申请（仅已确认支付单；PRD §12.7） */
export async function requestBillRefund(
  billId: string,
  body: { orderId?: string; reason?: string; evidence?: Record<string, unknown> },
  baseUrl: string,
  idempotencyKey?: string
): Promise<RefundRequestResult> {
  const headers: Record<string, string> = {}
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  return billingFetch(baseUrl, `/bills/${billId}/refund-request`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  })
}

export async function getPaymentOrder(
  orderId: string,
  baseUrl: string
): Promise<{ order: PaymentOrderRow; splits: PaymentSplitRow[]; items: BillItemRow[] }> {
  return billingFetch(baseUrl, `/payment-orders/${orderId}`)
}

/** 链上验证（轮询用，3–5s；429 = 限流） */
export async function verifyPaymentOrder(
  orderId: string,
  body: { txHash?: string } | undefined,
  baseUrl: string
): Promise<{
  order: PaymentOrderRow
  results: Array<{ splitId: string; status: string; changed: boolean; reason?: string }>
}> {
  return billingFetch(baseUrl, `/payment-orders/${orderId}/verify`, {
    method: 'POST',
    body: JSON.stringify(body ?? {})
  })
}

/** 继续付款：重新生成待付 split 的固定金额链接（PRD §12.4） */
export async function retryPaymentOrder(
  orderId: string,
  baseUrl: string
): Promise<{ ok: boolean; orderId: string; paymentLinks: BillingPaymentLink[] }> {
  return billingFetch(baseUrl, `/payment-orders/${orderId}/retry`, { method: 'POST' })
}

// -------------------- 社区抽成设置（仅社区总管理员，§12.6） --------------------

export interface CommunityFeeSettings {
  communityId: string
  capBps: number
  community: {
    enabled: boolean
    marketplace_rate_bps: number
    event_rate_bps: number
    task_rate_bps: number
    payout_address: string
    updated_at?: string
  }
  platform: {
    marketplace_rate_bps: number
    event_rate_bps: number
    task_rate_bps: number
    payout_address: string
  }
}

export interface FeeRateChange {
  id: string
  scope: 'marketplace' | 'event' | 'task'
  old_rate_bps: number
  new_rate_bps: number
  changed_by: string | null
  created_at: string
}

export async function getCommunityFeeSettings(
  communityId: string,
  baseUrl: string
): Promise<CommunityFeeSettings> {
  return billingFetch(baseUrl, `/communities/${communityId}/fee-settings`)
}

export async function updateCommunityFeeSettings(
  communityId: string,
  body: {
    enabled?: boolean
    marketplaceRateBps?: number
    eventRateBps?: number
    taskRateBps?: number
    payoutAddress?: string
  },
  baseUrl: string
): Promise<{ ok: boolean; community: CommunityFeeSettings['community'] }> {
  return billingFetch(baseUrl, `/communities/${communityId}/fee-settings`, {
    method: 'PUT',
    body: JSON.stringify(body)
  })
}

export async function getCommunityFeeRateChanges(
  communityId: string,
  limit: number | undefined,
  baseUrl: string
): Promise<{ changes: FeeRateChange[] }> {
  const q = limit != null ? `?limit=${limit}` : ''
  return billingFetch(baseUrl, `/communities/${communityId}/fee-rate-changes${q}`)
}

export async function updateCommunityTokenSettings(
  communityId: string,
  body: { chainId: number; tokenAddress: string },
  baseUrl: string
): Promise<{ ok: boolean; tokenSettings: Record<string, unknown> }> {
  return billingFetch(baseUrl, `/communities/${communityId}/token-settings`, {
    method: 'PUT',
    body: JSON.stringify(body)
  })
}

// -------------------- 平台超管：代币白名单 / 异常队列（§12.9） --------------------

export interface TokenWhitelistEntry {
  chain_id: number
  token_address: string
  symbol: string
  decimals: number
  enabled: boolean
  created_at?: string
  updated_at?: string
}

export interface PaymentAnomaly {
  id: string
  entity_type: string
  entity_id: string
  reason: string
  severity: string
  detail: Record<string, unknown> | null
  status: 'open' | 'resolved' | 'ignored'
  resolved_by: string | null
  resolved_at: string | null
  resolution_note: string | null
  created_at: string
}

export async function getTokenWhitelist(baseUrl: string): Promise<{ tokens: TokenWhitelistEntry[] }> {
  return billingFetch(baseUrl, `/admin/token-whitelist`)
}

export async function updateTokenWhitelist(
  body: { chainId: number; tokenAddress: string; symbol?: string; decimals: number; enabled?: boolean },
  baseUrl: string
): Promise<{ ok: boolean }> {
  return billingFetch(baseUrl, `/admin/token-whitelist`, {
    method: 'PUT',
    body: JSON.stringify(body)
  })
}

export async function listBillingAnomalies(
  params: { status?: 'open' | 'resolved' | 'ignored'; limit?: number } | undefined,
  baseUrl: string
): Promise<{ anomalies: PaymentAnomaly[] }> {
  const p = params ?? {}
  const sp = new URLSearchParams()
  if (p.status) sp.set('status', p.status)
  if (p.limit != null) sp.set('limit', String(p.limit))
  const q = sp.toString()
  return billingFetch(baseUrl, `/admin/anomalies${q ? `?${q}` : ''}`)
}

/** 超管手动重验 split（写审计） */
export async function reverifySplit(
  splitId: string,
  baseUrl: string
): Promise<{ ok: boolean; result: { splitId?: string; status: string; changed?: boolean; reason?: string } }> {
  return billingFetch(baseUrl, `/admin/splits/${splitId}/reverify`, { method: 'POST' })
}
