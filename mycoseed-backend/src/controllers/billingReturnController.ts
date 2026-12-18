import { Request, Response } from 'express'
import { handleSemiReturn, renderReturnPage } from '../services/billing/semiReturn'

// ===============================================================
// SEMI 回跳入口（PRD §11.2、附录 A.4）
//
// ★ 无鉴权：由 SEMI 重定向浏览器发起，无法携带 BAI 的 Authorization。
//   安全性由 HMAC 验签 + state 防重放保证；回跳本身不产生资金效果。
// ===============================================================

export const semiReturn = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await handleSemiReturn((req.query ?? {}) as Record<string, unknown>)
    res.status(result.ok ? 200 : 400).type('html').send(renderReturnPage(result))
  } catch (error) {
    console.error('[semiReturn] error:', error)
    res
      .status(500)
      .type('html')
      .send(
        renderReturnPage({
          ok: false,
          reason: 'bad_params',
          status: null,
          message: '回跳处理异常，请以账单页状态为准',
        })
      )
  }
}
