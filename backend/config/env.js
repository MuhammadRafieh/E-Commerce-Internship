import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))

/* Load repo-root `.env.local` (written by `neon deploy` / `neon env pull`)
   before `backend/.env`. Existing `process.env` values always win, so
   platform env vars (Vercel) and explicit shell overrides (e.g. test runs
   using `DATABASE_URL=pglite://memory`) take precedence. */
dotenv.config({ path: resolve(HERE, '..', '..', '.env.local') })
dotenv.config({ path: resolve(HERE, '..', '.env') })

const isProd = process.env.NODE_ENV === 'production'

/**
 * Never fall back to a hardcoded secret in production. This file is public,
 * so any literal default is a publicly known signing key — anyone could
 * mint `{ role: 'admin' }` tokens and bypass `protect` / `adminOnly`.
 * Fail at boot instead of silently trusting a guessable value.
 */
if (isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set when NODE_ENV=production')
}

export const env = {
  PORT: process.env.PORT || 5000,
  DATABASE_URL: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/ecommerce',
  DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED || '',
  NEON_BRANCH: process.env.NEON_BRANCH || '',
  NEON_AUTH_BASE_URL: process.env.NEON_AUTH_BASE_URL || '',
  NEON_AUTH_JWKS_URL: process.env.NEON_AUTH_JWKS_URL || '',
  // Dev-only convenience default. Unreachable in production — see guard above.
  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-insecure-secret',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
}
