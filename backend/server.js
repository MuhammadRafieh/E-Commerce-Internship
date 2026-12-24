import 'express-async-errors'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import Stripe from 'stripe'
import { connectDB } from './config/db.js'
import { corsOptions } from './config/cors.js'
import { errorHandler } from './middleware/errorHandler.js'
import { tenantResolver } from './middleware/tenant.js'
import { nosqlSanitize, securityHeaders } from './middleware/security.js'
import authRoutes from './routes/authRoutes.js'
import productRoutes from './routes/productRoutes.js'
import cartRoutes from './routes/cartRoutes.js'
import orderRoutes from './routes/orderRoutes.js'
import uploadRoutes from './routes/uploadRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import aiRoutes from './routes/aiRoutes.js'
import couponRoutes from './routes/couponRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import Order from './models/Order.js'
import Product from './models/Product.js'
import { warmIndex } from './utils/nlp/engine.js'

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null

const app = express()

/* Stripe webhook — needs raw body BEFORE express.json */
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
        const order = await Order.findById(orderId)
        if (order) {
          order.isPaid = true
          order.paidAt = new Date()
          /* Stock is deducted when admin confirms the order */
          await order.save()
        }
      }
    }

    res.json({ received: true })
  })
}

app.use(cors(corsOptions))
app.use(cookieParser())
app.use(express.json())
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

/* OWASP-aligned sanitization and security headers — before every route. */
app.use(nosqlSanitize)
app.use(securityHeaders)

/* No-op unless MULTI_TENANT=true. Mounted before the routes so every handler
   can read req.tenant. */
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

/* Readiness probe. Unauthenticated and mounted last so it reports the state of
   a fully-configured app. */
app.use('/api/health', healthRoutes)

app.use(errorHandler)

const PORT = process.env.PORT || 5000

connectDB().then(() => {
  const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`))

  /* Warm the assistant's catalogue index so /api/ai/health reports truthfully
     instead of `indexed: false` until the first question happens to arrive. */
  warmIndex()

  /* Without this, a port clash throws an unhandled 'error' event and prints a
     raw stack trace — which under `node --watch` surfaces as the useless
     "Failed running 'server.js'", with the real cause buried above it. A
     second instance is the common case during development, so name it. */
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use. Another copy of the server is probably ` +
          'still running — stop it, or set a different PORT in backend/.env.',
      )
    } else {
      console.error('Server failed to start:', err.message)
    }
    process.exit(1)
  })
})
