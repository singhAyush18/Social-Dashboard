import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true })

export const env = {
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 4001),
  origin: new URL(process.env.CLIENT_ORIGIN || 'http://localhost:5174').origin,
  mongo: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/commonroom',
  secret: process.env.JWT_SECRET || '',
  secure: process.env.COOKIE_SECURE === 'true',
  redis: process.env.REDIS_URL || '',
  uploads: fileURLToPath(new URL('../../uploads/', import.meta.url)),
  dist: fileURLToPath(new URL('../../../client/dist/', import.meta.url)),
}

export function validateConfig() {
  if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) throw new Error('PORT must be a valid TCP port.')
  if (Buffer.byteLength(env.secret) < 32) throw new Error('Set a random JWT_SECRET of at least 32 bytes in server/.env.')
}
