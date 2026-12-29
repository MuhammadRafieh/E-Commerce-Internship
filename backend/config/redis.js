import { Redis as IoRedis } from 'ioredis'
import { Redis as UpstashRedis } from '@upstash/redis'
import './env.js'

const MEMORY_MAX_ENTRIES = 200
const memoryCache = new Map()

let upstashClient = null
let ioRedisClient = null
let ioRedisHealthy = false
let backendName = 'memory'

/* Priority:
   1. Upstash Redis REST (recommended for Vercel serverless + Neon)
   2. Standard Redis via REDIS_URL (local / Docker / managed TCP Redis)
   3. In-memory TTL fallback (keeps caching fast with zero crashes if unconfigured) */
if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  try {
    upstashClient = new UpstashRedis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
    backendName = 'upstash'
    console.log('[Cache] Upstash Redis REST configured')
  } catch (err) {
    console.warn('[Cache] Upstash init failed — falling back to memory:', err.message)
    upstashClient = null
  }
} else if (process.env.REDIS_URL && process.env.NODE_ENV !== 'test') {
  try {
    ioRedisClient = new IoRedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      retryStrategy(times) {
        if (times > 3) return null
        return Math.min(times * 200, 2000)
      },
      lazyConnect: true,
    })
    ioRedisClient.on('ready', () => {
      ioRedisHealthy = true
      backendName = 'redis'
      console.log('[Cache] Redis connected')
    })
    ioRedisClient.on('error', (err) => {
      ioRedisHealthy = false
      backendName = 'memory'
      console.warn('[Cache] Redis error — falling back to memory:', err.message)
    })
  } catch (err) {
    console.warn('[Cache] ioredis init failed — falling back to memory:', err.message)
    ioRedisClient = null
  }
}

export const getCacheBackend = () => backendName

export const cacheGet = async (key) => {
  try {
    if (upstashClient) {
      const val = await upstashClient.get(key)
      if (val === null || val === undefined) return null
      return typeof val === 'string' ? val : JSON.stringify(val)
    }
    if (ioRedisClient && ioRedisHealthy) {
      return await ioRedisClient.get(key)
    }
  } catch {
    /* fall through to memory */
  }
  const hit = memoryCache.get(key)
  if (!hit) return null
  if (Date.now() > hit.expiresAt) {
    memoryCache.delete(key)
    return null
  }
  return hit.value
}

export const cacheSet = async (key, value, ttlSeconds = 300) => {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value)
  try {
    if (upstashClient) {
      await upstashClient.set(key, serialized, { ex: ttlSeconds })
      return
    }
    if (ioRedisClient && ioRedisHealthy) {
      await ioRedisClient.setex(key, ttlSeconds, serialized)
      return
    }
  } catch {
    /* fall through to memory */
  }
  if (memoryCache.size >= MEMORY_MAX_ENTRIES) {
    const oldest = memoryCache.keys().next().value
    if (oldest) memoryCache.delete(oldest)
  }
  memoryCache.set(key, { value: serialized, expiresAt: Date.now() + ttlSeconds * 1000 })
}

export const cacheDel = async (...keys) => {
  const flat = keys.filter(Boolean)
  if (!flat.length) return
  try {
    if (upstashClient) {
      await upstashClient.del(...flat)
    } else if (ioRedisClient && ioRedisHealthy) {
      await ioRedisClient.del(...flat)
    }
  } catch {
    /* best effort */
  }
  for (const k of flat) memoryCache.delete(k)
}

export const cacheDelPrefix = async (prefix) => {
  for (const k of [...memoryCache.keys()]) {
    if (k.startsWith(prefix)) memoryCache.delete(k)
  }
  try {
    if (ioRedisClient && ioRedisHealthy) {
      const keys = await ioRedisClient.keys(`${prefix}*`)
      if (keys.length) await ioRedisClient.del(...keys)
    }
  } catch {
    /* best effort */
  }
}

/* Export legacy `redis` alias for backwards compatibility */
export const redis = ioRedisClient || upstashClient

export const CACHE_KEYS = {
  PRODUCTS_ALL: 'products:all',
  PRODUCT_LIST_PREFIX: 'products:list:',
  PRODUCT: (id) => `products:${id}`,
  CATEGORIES_ALL: 'categories:all',
}
