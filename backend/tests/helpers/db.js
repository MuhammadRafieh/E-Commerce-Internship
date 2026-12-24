/**
 * Integration test helpers.
 *
 * The suites run against PGlite (`pglite://memory`): the real PostgreSQL
 * engine compiled to WebAssembly and running in-process. That means tests
 * exercise the actual SQL schema, constraints and transactions without needing
 * a database server, while CI's smoke/AI jobs use a real PostgreSQL service.
 *
 * Each test file runs in its own Node process (`--test-concurrency=1`), so its
 * in-memory database is isolated from the others and discarded on exit.
 */
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import dotenv from 'dotenv'

const here = dirname(fileURLToPath(import.meta.url))
export const BACKEND_ROOT = resolve(here, '..', '..')

dotenv.config({ path: resolve(BACKEND_ROOT, '.env') })

let connected = false

/**
 * Force the in-process PGlite driver before `config/db.js` is imported, then
 * initialize the schema. Returns false if the engine cannot start so a suite
 * can skip instead of failing.
 */
export const connectTestDb = async (_dbName = 'ecommerce_test') => {
  if (connected) return true
  process.env.DATABASE_URL = 'pglite://memory'
  try {
    const { connectDB } = await import('../../config/db.js')
    await connectDB()
    connected = true
    return true
  } catch (err) {
    console.error('[test-db] PGlite unavailable:', err.message)
    return false
  }
}

export const disconnectTestDb = async () => {
  if (!connected) return
  connected = false
  const { closeDB } = await import('../../config/db.js')
  await closeDB()
}

const ALLOWED_TABLES = new Set([
  'users',
  'categories',
  'products',
  'coupons',
  'carts',
  'cart_items',
  'orders',
])

/** Clear one table between tests. Names are allowlisted — never from input. */
export const clearCollection = async (name) => {
  if (!connected) return
  if (!ALLOWED_TABLES.has(name)) throw new Error(`Unknown test table: ${name}`)
  const { query } = await import('../../config/db.js')
  await query(`DELETE FROM ${name}`)
}

/** Deterministic, obviously-fake identifiers for created records. */
export const TEST_TAG = '__test__'

export const testUser = (over = {}) => ({
  name: 'Test Person',
  email: `test-${Math.random().toString(36).slice(2, 10)}@example.com`,
  password: 'correct-horse-battery',
  ...over,
})
