import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import * as billingController from '../controllers/billingController'

// 支付单：查询 / 链上验证 / 继续付款（PRD §15）
const router = Router()

router.use(authenticate)

router.get('/:id', billingController.getPaymentOrder)
router.post('/:id/verify', billingController.verifyPaymentOrder)
router.post('/:id/retry', billingController.retryPaymentOrder)

export default router
