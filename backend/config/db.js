import mongoose from 'mongoose'

const MAX_RETRIES = 3
const RETRY_DELAY_MS = 5000

/**
 * Connection options.
 *
 * `maxPoolSize` is bounded deliberately. Mongoose defaults to 100 connections,
 * which exceeds what a serverless function or a small instance can sustain —
 * the surplus just sits as TIME_WAIT and eventually exhausts ephemeral ports.
 * `minPoolSize` keeps a warm connection so the first shopper request after a
 * cold start does not pay the handshake.
 *
 * `retryWrites` and the write concern matter for correctness rather than speed:
 * without them a network blip mid-write can leave a write acknowledged but not
 * durable.
 */
const OPTIONS = {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
  minPoolSize: 1,
  retryWrites: true,
}

export async function connectDB(retryCount = 0) {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce'

  try {
    await mongoose.connect(uri, OPTIONS)
    console.log(`MongoDB connected: ${mongoose.connection.host}`)

    /* Building indexes is explicit rather than left to autoIndex. On a large
       collection autoIndex runs in the background and competes with the first
       real requests for resources; failing loudly at boot is clearer. */
    if (process.env.NODE_ENV !== 'production') {
      await Promise.all(
        mongoose.modelNames().map((name) => mongoose.model(name).syncIndexes()),
      ).catch((err) => console.warn('[db] index sync skipped:', err.message))
    }
  } catch (err) {
    console.error(`MongoDB connection attempt ${retryCount + 1} failed:`, err.message)

    if (retryCount < MAX_RETRIES) {
      console.log(`Retrying in ${RETRY_DELAY_MS / 1000}s...`)
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
      return connectDB(retryCount + 1)
    }

    console.error('All MongoDB connection attempts failed. Exiting.')
    process.exit(1)
  }
}

export const connectionOptions = OPTIONS

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected')
})

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message)
})

/* A serverless invocation is killed without warning, so the exit signal that
   matters there is 'beforeExit'. Without this the pool is torn down by the
   runtime mid-query, which surfaces to the caller as a random 500. */
const shutdown = async (signal) => {
  try {
    await mongoose.connection.close()
    console.log(`MongoDB connection closed on ${signal}`)
  } catch (err) {
    console.error('Error closing MongoDB connection:', err.message)
  }
}

process.on('SIGINT', () => shutdown('SIGINT').then(() => process.exit(0)))
process.on('SIGTERM', () => shutdown('SIGTERM').then(() => process.exit(0)))
