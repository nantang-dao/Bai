import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { requireSuperAdmin } from '../middleware/communityAdmin'
import * as billingAdminController from '../controllers/billingAdminController'

// 社区抽成设置 / 代币配置（仅社区总管理员，PRD §6.2、§8、§15）
// 挂在 /api/communities 下，与 communitiesRouter 共存（路径更长者优先匹配）
const router = Router()

router.get('/:id/fee-settings', authenticate, requireSuperAdmin, billingAdminController.getFeeSettings)
router.put('/:id/fee-settings', authenticate, requireSuperAdmin, billingAdminController.updateFeeSettings)
router.get(
  '/:id/fee-rate-changes',
  authenticate,
  requireSuperAdmin,
  billingAdminController.getFeeRateChanges
)
router.put('/:id/token-settings', authenticate, requireSuperAdmin, billingAdminController.updateTokenSettings)

export default router
