import z from 'zod'
import fs from 'fs'
import path from 'path'
import { config } from 'dotenv'

const envPath = path.resolve('.env')
if (fs.existsSync(envPath)) {
  config({
    path: envPath,
  })
}

const configSchema = z.object({
  DATABASE_URL: z.string(),
  ACCESS_TOKEN_SECRET: z.string(),
  ACCESS_TOKEN_EXPIRES_IN: z.string(),
  REFRESH_TOKEN_SECRET: z.string(),
  REFRESH_TOKEN_EXPIRES_IN: z.string(),
  PAYMENT_API_KEY: z.string(),
  ADMIN_NAME: z.string(),
  ADMIN_PASSWORD: z.string(),
  ADMIN_EMAIL: z.string(),
  ADMIN_PHONE_NUMBER: z.string(),
  OTP_EXPIRES_IN: z.string(),
  RESEND_API_KEY: z.string(),
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
  GOOGLE_REDIRECT_URI: z.string(),
  GOOGLE_CLIENT_REDIRECT_URI: z.string(),
  APP_NAME: z.string(),
  PREFIX_STATIC_ENPOINT: z.string(),
  S3_REGION: z.string(),
  S3_ACCESS_KEY: z.string(),
  S3_SECRET_KEY: z.string(),
  S3_BUCKET_NAME: z.string(),
  S3_ENPOINT: z.string(),
  REDIS_URL: z.string(),
  CORS_ORIGIN: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  TRUST_PROXY: z.string().optional(),
  LOG_TO_FILE: z.enum(['true', 'false']).optional(),
  ENABLE_SWAGGER: z.enum(['true', 'false']).optional(),
  SWAGGER_SERVER_URL: z.string().optional(),
})

const configServer = configSchema.safeParse(process.env)

if (!configServer.success) {
  console.log('Các giá trị khai báo trong file .env không hợp lệ')
  console.error(configServer.error)
  process.exit(1)
}

const envConfig = configServer.data

export function getCorsOrigins(): string[] {
  if (envConfig.CORS_ORIGIN) {
    return Array.from(
      new Set(
        envConfig.CORS_ORIGIN.split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),
    )
  }
  return Array.from(
    new Set([new URL(envConfig.GOOGLE_CLIENT_REDIRECT_URI).origin, 'http://localhost:3000', 'http://localhost:3300']),
  )
}

export function getTrustProxy(): boolean | number | string {
  const raw = envConfig.TRUST_PROXY?.trim()
  if (!raw) return 'loopback'
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (/^\d+$/.test(raw)) return Number(raw)
  return raw
}

export default envConfig
