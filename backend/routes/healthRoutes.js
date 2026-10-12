import { Router } from 'express'
import mongoose from 'mongoose'

/**
 * System readiness.
 *
 * Distinct from `/api/ai/health`, which reports the assistant. This one answers
 * "is the deployable actually working?", which is what a hosting platform's
 * readiness probe calls and what you check before walking into a demo.
 *
 * Unauthenticated and deliberately cheap: a readiness probe must not depend on
 * the thing it is probing. No database query per collection, no external calls.
 */
const router = Router()

const startedAt = Date.now()

router.get('/', (req, res) => {
  /* connection.readyState: 1 connected, 0 disconnected, 2 connecting,
     3 disconnecting, 99 uninitialised. */
  const dbReady = mongoose.connection.readyState === 1

  const checks = {
    database: dbReady ? 'ok' : 'disconnected',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
  }

  /* A database that is down makes the deploy not ready. Anything else is
     degraded but serving — the assistant falls back to local retrieval, so it
     must not take the whole service down with it. */
  const ready = dbReady

  res.status(ready ? 200 : 503).json({
    ok: ready,
    service: 'ecommerce-api',
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    node: process.version,
    checks,
  })
})

export default router