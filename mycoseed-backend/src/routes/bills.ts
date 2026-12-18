import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import * as billingController from '../controllers/billingController'

// 账单 / 购物车 / 结算 / 履约 / 退款（PRD §15）
const router = Router()

router.use(authenticate)

router.get('/current', billingController.getCurrentBill)
router.get('/', billingController.listMyBills)
router.get('/:id', billingController.getBill)

router.post('/:id/items', billingController.addItem)
router.delete('/:id/items/:itemId', billingController.removeItem)
router.post('/:id/items/:itemId/fulfillment', billingController.updateFulfillment)

router.post('/:id/checkout', billingController.checkout)
router.post('/:id/hold', billingController.hold)
router.post('/:id/cancel', billingController.cancel)
router.post('/:id/refund-request', billingController.refundRequest)

export default router
