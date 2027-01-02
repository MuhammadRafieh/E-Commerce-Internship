import 'express-async-errors'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import Stripe from 'stripe'
import path from 'path'
import { fileURLToPath } from 'url'

import { corsOptions } from '../backend/config/cors.js'
import { initSchema, pingDatabase } from '../backend/config/db.js'
import { errorHandler } from '../backend/middleware/errorHandler.js'
import { tenantResolver } from '../backend/middleware/tenant.js'
import { nosqlSanitize, securityHeaders } from '../backend/middleware/security.js'
import { updateOrder } from '../backend/repositories/orders.js'
import authRoutes from '../backend/routes/authRoutes.js'
import productRoutes from '../backend/routes/productRoutes.js'
import cartRoutes from '../backend/routes/cartRoutes.js'
import orderRoutes from '../backend/routes/orderRoutes.js'
import categoryRoutes from '../backend/routes/categoryRoutes.js'
import paymentRoutes from '../backend/routes/paymentRoutes.js'
import uploadRoutes from '../backend/routes/uploadRoutes.js'
import aiRoutes from '../backend/routes/aiRoutes.js'
import couponRoutes from '../backend/routes/couponRoutes.js'
import adminRoutes from '../backend/routes/adminRoutes.js'
import healthRoutes from '../backend/routes/healthRoutes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null

/* On serverless, warm instances reuse the module-level pool. The schema DDL
   is idempotent and applied once per cold start; a failed attempt is cleared
   so the next invocation can recover instead of caching the rejection. */
let readyPromise = null

async function ensureDatabase() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await initSchema()
      if (!(await pingDatabase())) throw new Error('PostgreSQL ping failed')
    })().catch((err) => {
      readyPromise = null
      throw err
    })
  }
  return readyPromise
}

const app = express()
app.set('trust proxy', 1)

/* Stripe webhook — raw body BEFORE json middleware */
if (stripe) {
  app.post('/api/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature']
    let event
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET)
    } catch (err) {
      return res.status(400).send(`Webhook Error: ${err.message}`)
    }
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object
      const orderId = session.metadata?.orderId
      if (orderId) {
        await updateOrder(orderId, { isPaid: true, paidAt: new Date() })
      }
    }
    res.json({ received: true })
  })
}

app.use(cors(corsOptions))
/* Required for the HttpOnly auth cookie to be readable by `protect`. Without
   it every authenticated request falls through to the Bearer branch, which
   the browser never sends, so login appears to succeed and then 401s. */
app.use(cookieParser())
app.use(express.json())
app.use('/uploads', express.static(path.join(__dirname, '..', 'backend', 'uploads')))

/* Keep in sync with backend/server.js — a route mounted in one but not the
   other is a 404 in production only. */
app.use(nosqlSanitize)
app.use(securityHeaders)
app.use(tenantResolver)

app.use('/api/auth', authRoutes)
app.use('/api/products', productRoutes)
app.use('/api/cart', cartRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/upload', uploadRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api', paymentRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/coupons', couponRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/health', healthRoutes)

app.use(errorHandler)

export default async function handler(req, res) {
  try {
    await ensureDatabase()
  } catch (err) {
    console.error('PostgreSQL connection error:', err.message)
    return res.status(500).json({ message: 'Database connection failed' })
  }
  return app(req, res)
}
