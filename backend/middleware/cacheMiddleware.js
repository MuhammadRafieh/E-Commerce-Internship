import {
  CACHE_KEYS,
  cacheGet,
  cacheSet,
  cacheDel,
  cacheDelPrefix,
  getCacheBackend,
} from '../config/redis.js'

const DEFAULT_TTL = 300 // 5 minutes

function buildListCacheKey(query) {
  const entries = Object.entries(query || {})
    .filter(([, v]) => v !== undefined && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
  if (!entries.length) return CACHE_KEYS.PRODUCTS_ALL
  return `${CACHE_KEYS.PRODUCT_LIST_PREFIX}${entries.map(([k, v]) => `${k}=${v}`).join('&')}`
}

function cachedJsonResponse(key, ttlSeconds = DEFAULT_TTL) {
  return async (_req, res, next) => {
    const backend = getCacheBackend()
    try {
      const cached = await cacheGet(key)
      if (cached) {
        res.set('X-Cache', 'HIT')
        res.set('X-Cache-Backend', backend)
        return res.json(JSON.parse(cached))
      }
    } catch {
      /* cache miss — proceed to handler */
    }

    res.set('X-Cache', 'MISS')
    res.set('X-Cache-Backend', backend)

    const originalJson = res.json.bind(res)
    res.json = function (body) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        cacheSet(key, body, ttlSeconds).catch(() => {})
      }
      return originalJson(body)
    }

    next()
  }
}

export function cacheProducts(ttlSeconds = DEFAULT_TTL) {
  return (req, res, next) => {
    const key = buildListCacheKey(req.query)
    return cachedJsonResponse(key, ttlSeconds)(req, res, next)
  }
}

export function cacheProductById(ttlSeconds = DEFAULT_TTL) {
  return (req, res, next) => {
    const id = req.params.id
    if (!id) return next()
    return cachedJsonResponse(CACHE_KEYS.PRODUCT(id), ttlSeconds)(req, res, next)
  }
}

export function cacheCategories(ttlSeconds = 600) {
  return cachedJsonResponse(CACHE_KEYS.CATEGORIES_ALL, ttlSeconds)
}

export async function invalidateProductCache(id = null) {
  const keys = [CACHE_KEYS.PRODUCTS_ALL]
  if (id) keys.push(CACHE_KEYS.PRODUCT(id))
  await cacheDel(...keys)
  await cacheDelPrefix(CACHE_KEYS.PRODUCT_LIST_PREFIX)
}

export async function invalidateCategoryCache() {
  await cacheDel(CACHE_KEYS.CATEGORIES_ALL)
}

export function invalidateAfterWrite(fn) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        Promise.resolve(fn(req)).catch(() => {})
      }
    })
    next()
  }
}
