import { Router } from 'express'
import * as billingReturnController from '../controllers/billingReturnController'

// SEMI 回跳（PRD §11.2）：无鉴权，靠 HMAC 验签 + state 防重放
const router = Router()

router.get('/semi-return', billingReturnController.semiReturn)

export default router
