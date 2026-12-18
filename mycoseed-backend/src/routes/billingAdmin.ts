import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { requireSystemAdmin } from '../middleware/communityAdmin'
import * as billingAdminController from '../controllers/billingAdminController'

// 平台超管：代币白名单 / 异常队列 / 手动重验（PRD §4、§12.9、§15）
const router = Router()

router.use(authenticate, requireSystemAdmin)

router.get('/token-whitelist', billingAdminController.getTokenWhitelist)
router.put('/token-whitelist', billingAdminController.updateTokenWhitelist)
router.get('/anomalies', billingAdminController.listAnomalies)
router.post('/splits/:id/reverify', billingAdminController.reverifySplit)

export default router
