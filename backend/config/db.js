import pg from 'pg'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import './env.js'

const { Pool, Client } = pg

const MAX_RETRIES = 3
const RETRY_DELAY_MS = 5000

const HERE = dirname(fileURLToPath(import.meta.url))
const SCHEMA_PATH = resolve(HERE, '..', 'db', 'schema.sql')
const DEFAULT_URL = 'postgres://postgres:postgres@localhost:5432/ecommerce'

let pool = null
let pglite = null
let pglitePromise = null
let schemaPromise = null
let lastError = null

const rawUrl = () => process.env.DATABASE_URL || DEFAULT_URL

/* `pglite://memory` or `pglite://./.pgdata` runs the same PostgreSQL engine
   in-process (dev/test only). Production and CI use a real `postgres://` URL. */
const isPglite = () => rawUrl().startsWith('pglite:')

const getPglite = async () => {
  if (pglite) return pglite
  if (!pglitePromise) {
    pglitePromise = (async () => {
      const { PGlite } = await import('@electric-sql/pglite')
      const rest = rawUrl().slice('pglite:'.length).replace(/^\/\//, '')
      const target = !rest || rest === 'memory' ? undefined : rest
      const client = target ? new PGlite(target) : new PGlite()
      await client.waitReady
      pglite = client
      return client
    })().catch((err) => {
      pglitePromise = null
      throw err
    })
  }
  return pglitePromise
}

export const getPool = () => {
  if (isPglite()) return null
  if (!pool) {
    pool = new Pool({
      connectionString: rawUrl(),
      /* Bounded deliberately: serverless functions and small instances
         exhaust ephemeral ports when a pool is left unbounded. Use Neon's
         pooled connection string (host containing "-pooler") in production. */
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5000,
    })
    pool.on('error', (err) => {
      lastError = err
      console.error('[db] idle PostgreSQL client error:', err.message)
    })
  }
  return pool
}

/** Run one parameterised statement. Never interpolate user input into SQL. */
export const query = async (text, params = []) => {
  if (isPglite()) {
    const client = await getPglite()
    const result = await client.query(text, params)
    /* PGlite reports `rowCount` for DML and leaves it undefined for SELECT
       while still reporting `affectedRows: 0`; fall back to rows.length. */
    return {
      rows: result.rows,
      rowCount: result.rowCount ?? (result.affectedRows || result.rows.length),
    }
  }
  return getPool().query(text, params)
}

/**
 * Run `fn` inside a transaction. `fn` receives `{ query }`, which MUST be used
 * for every statement in the transaction — calling the module-level `query`
 * would borrow a different pooled connection and sit outside the BEGIN.
 */
export const withTransaction = async (fn) => {
  if (isPglite()) {
    const client = await getPglite()
    await client.query('BEGIN')
    try {
      const result = await fn({
        query: async (text, params = []) => {
          const res = await client.query(text, params)
          return {
            rows: res.rows,
            rowCount: res.rowCount ?? (res.affectedRows || res.rows.length),
          }
        },
      })
      await client.query('COMMIT')
      return result
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {})
      throw err
    }
  }

  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const result = await fn({
      query: (text, params = []) => client.query(text, params),
    })
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

/**
 * Apply `db/schema.sql`. Idempotent, so it runs on boot and from the migration
 * scripts; the promise is cached so concurrent cold starts pay DDL once.
 */
export const initSchema = async () => {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = readFileSync(SCHEMA_PATH, 'utf8')
      if (isPglite()) {
        const client = await getPglite()
        await client.exec(sql)
        return
      }
      /* Run DDL over Neon's direct (unpooled) connection when configured,
         keeping normal query traffic on the pooled DATABASE_URL. */
      const directUrl = process.env.DATABASE_URL_UNPOOLED
      if (directUrl && directUrl !== rawUrl()) {
        const client = new Client({ connectionString: directUrl })
        await client.connect()
        try {
          await client.query(sql)
        } finally {
          await client.end().catch(() => {})
        }
        return
      }
      await getPool().query(sql)
    })().catch((err) => {
      schemaPromise = null
      throw err
    })
  }
  await schemaPromise
}

/** Liveness + schema readiness. Used by /api/health and by connectDB(). */
export const pingDatabase = async () => {
  try {
    await query('SELECT 1')
    lastError = null
    return true
  } catch (err) {
    lastError = err
    return false
  }
}

export const dbLastError = () => lastError?.message || null

export async function connectDB(retryCount = 0) {
  try {
    await initSchema()
    await query('SELECT 1')
    lastError = null
    if (isPglite()) {
      console.log(`PostgreSQL (PGlite) connected: ${rawUrl()}`)
    } else {
      const url = new URL(rawUrl())
      console.log(`PostgreSQL connected: ${url.hostname}${url.pathname}`)
    }
    return true
  } catch (err) {
    lastError = err
    console.error(
      `PostgreSQL connection attempt ${retryCount + 1} failed:`,
      err.message,
    )

    if (retryCount < MAX_RETRIES) {
      console.log(`Retrying in ${RETRY_DELAY_MS / 1000}s...`)
      await new Promise((resolvePromise) => setTimeout(resolvePromise, RETRY_DELAY_MS))
      return connectDB(retryCount + 1)
    }

    console.error('All PostgreSQL connection attempts failed. Exiting.')
    process.exit(1)
  }
}

export const closeDB = async () => {
  if (isPglite()) {
    const client = pglite
    pglite = null
    pglitePromise = null
    schemaPromise = null
    if (client) await client.close().catch(() => {})
    return
  }
  if (!pool) return
  const closing = pool
  pool = null
  schemaPromise = null
  await closing.end().catch(() => {})
}

/* Graceful shutdown: stop accepting work, drain the pool. On serverless the
   runtime handles exit, but local `node server.js` and npm scripts benefit. */
const shutdown = async (signal) => {
  try {
    await closeDB()
    console.log(`PostgreSQL connection closed on ${signal}`)
  } catch (err) {
    console.error('Error closing PostgreSQL connection:', err.message)
  }
}

process.on('SIGINT', () => shutdown('SIGINT').then(() => process.exit(0)))
process.on('SIGTERM', () => shutdown('SIGTERM').then(() => process.exit(0)))

export default { query, withTransaction, initSchema, connectDB, closeDB, pingDatabase }
