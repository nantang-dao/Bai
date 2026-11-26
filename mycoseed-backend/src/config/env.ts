// 环境变量配置
// 必须在所有其他模块导入之前执行
import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'

const nodeEnv = process.env.NODE_ENV || 'development'
const root = process.cwd()

// 先加载通用 `.env`（本地常见做法），再让 `.env.development` 覆盖同名键
const envFile = path.join(root, '.env')
if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile })
}

if (nodeEnv === 'development') {
  const devFile = path.join(root, '.env.development')
  if (fs.existsSync(devFile)) {
    dotenv.config({ path: devFile, override: true })
  }
  console.log(
    `📝 开发环境：已加载 ${fs.existsSync(envFile) ? '.env' : '(无 .env)'}${fs.existsSync(devFile) ? ' + .env.development' : ''}`
  )
} else {
  // 生产环境：通常由 Fly.io 等平台注入；若容器内需文件可再放 `.env`
  console.log(`🚀 生产环境：优先使用平台环境变量`)
}

// Node fetch/undici 默认不读系统代理；本机有 HTTP(S)_PROXY 时挂上，否则连不上外网 Supabase。
// EnvHttpProxyAgent 会尊重 NO_PROXY（localhost 直连）。
const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.ALL_PROXY
if (proxyUrl) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const undici = require('undici') as typeof import('undici') & {
      EnvHttpProxyAgent?: new (opts?: { httpProxy?: string; httpsProxy?: string; noProxy?: string }) => unknown
    }
    if (undici.EnvHttpProxyAgent) {
      undici.setGlobalDispatcher(
        new undici.EnvHttpProxyAgent({
          httpProxy: process.env.HTTP_PROXY || process.env.ALL_PROXY,
          httpsProxy: process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.ALL_PROXY,
          noProxy: process.env.NO_PROXY || 'localhost,127.0.0.1',
        }) as any
      )
    } else {
      undici.setGlobalDispatcher(new undici.ProxyAgent(proxyUrl))
    }
    console.log(`🌐 已启用 HTTP 代理: ${proxyUrl}`)
  } catch (err) {
    console.warn('Failed to enable HTTP proxy for undici:', err)
  }
}

export const NODE_ENV = nodeEnv

export const DEV_BYPASS_AUTH = process.env.DEV_BYPASS_AUTH === 'true' && nodeEnv !== 'production'
