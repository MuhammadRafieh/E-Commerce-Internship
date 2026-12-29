import crypto from 'node:crypto'
import { env } from '../config/env.js'

export const GENESIS_HASH = '0'.repeat(64)
const WARRANTY_DAYS = 365

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')

/**
 * Compute a deterministic SHA-256 hash for a single order lifecycle event,
 * chained to the previous entry's hash. Any retroactive modification to
 * status, note, timestamp, or order total breaks every subsequent hash.
 */
export const computeEventHash = ({ prevHash, orderId, status, note, timestamp, totalPrice }) => {
  const canonical = JSON.stringify({
    prevHash: prevHash || GENESIS_HASH,
    orderId: String(orderId || ''),
    status: String(status || ''),
    note: String(note || ''),
    timestamp: new Date(timestamp).toISOString(),
    totalPrice: Number(totalPrice || 0).toFixed(2),
  })
  return sha256(canonical)
}

/**
 * Append a new hash-chained entry to an order's `statusHistory` array.
 */
export const appendAuditEntry = (existingHistory, { orderId, status, note = '', timestamp = new Date(), totalPrice }) => {
  const history = Array.isArray(existingHistory) ? existingHistory : []
  const last = history[history.length - 1]
  const prevHash = last?.eventHash || GENESIS_HASH
  const iso = new Date(timestamp).toISOString()
  const eventHash = computeEventHash({ prevHash, orderId, status, note, timestamp: iso, totalPrice })
  return [
    ...history,
    { status, note, timestamp: iso, prevHash, eventHash },
  ]
}

/**
 * Recompute and verify an order's entire hash chain. Legacy entries created
 * before hash-chaining are reported transparently as `legacy` so older orders
 * remain readable while new/chained entries are cryptographically verified.
 */
export const verifyOrderAuditChain = (order) => {
  const orderId = order.id || order._id
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : []
  const totalPrice = Number(order.totalPrice || 0)

  let expectedPrev = GENESIS_HASH
  let chainedCount = 0
  let tamperedAt = null
  const verifiedEntries = []

  for (let i = 0; i < history.length; i++) {
    const entry = history[i]
    if (!entry.eventHash) {
      verifiedEntries.push({
        index: i,
        status: entry.status,
        note: entry.note || '',
        timestamp: entry.timestamp,
        mode: 'legacy',
        valid: true,
        eventHash: null,
      })
      continue
    }

    chainedCount++
    const recomputed = computeEventHash({
      prevHash: entry.prevHash || expectedPrev,
      orderId,
      status: entry.status,
      note: entry.note || '',
      timestamp: entry.timestamp,
      totalPrice,
    })

    const linkOk = chainedCount === 1 ? entry.prevHash === GENESIS_HASH : entry.prevHash === expectedPrev
    const hashOk = recomputed === entry.eventHash
    const valid = linkOk && hashOk
    if (!valid && tamperedAt === null) tamperedAt = i

    expectedPrev = entry.eventHash
    verifiedEntries.push({
      index: i,
      status: entry.status,
      note: entry.note || '',
      timestamp: entry.timestamp,
      mode: 'hash_chained',
      valid,
      prevHash: entry.prevHash,
      eventHash: entry.eventHash,
    })
  }

  return {
    orderId,
    valid: tamperedAt === null,
    tamperedAt,
    chainLength: history.length,
    chainedEntries: chainedCount,
    genesisHash: GENESIS_HASH,
    latestHash: expectedPrev === GENESIS_HASH ? null : expectedPrev,
    entries: verifiedEntries,
  }
}

/**
 * Mint a compact tamper-proof warranty code (`<orderId>.<16-hex-hmac>`)
 * that anyone can verify via QR scan without exposing customer PII.
 */
export const signWarrantyCode = (orderId) => {
  const cleanId = String(orderId)
  const mac = crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(`warranty:${cleanId}`)
    .digest('hex')
    .slice(0, 16)
  return `${cleanId}.${mac}`
}

export const parseAndVerifyWarrantyCode = (code) => {
  const parts = String(code || '').split('.')
  if (parts.length !== 2) return null
  const [orderId, sig] = parts
  if (!orderId || !/^[a-f0-9]{16}$/i.test(sig)) return null
  const expected = signWarrantyCode(orderId).split('.')[1]
  const valid =
    sig.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(sig.toLowerCase()), Buffer.from(expected.toLowerCase()))
  return valid ? orderId : null
}

export const buildWarrantyPayload = (order) => {
  const orderId = order.id || order._id
  const purchaseDate = new Date(order.paidAt || order.createdAt || Date.now())
  const expiresAt = new Date(purchaseDate.getTime() + WARRANTY_DAYS * 24 * 60 * 60 * 1000)
  const daysRemaining = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
  const code = signWarrantyCode(orderId)
  return {
    code,
    orderId,
    orderRef: `#${String(orderId).slice(-8).toUpperCase()}`,
    authentic: true,
    active: daysRemaining > 0,
    status: order.status,
    isDelivered: Boolean(order.isDelivered),
    purchaseDate: purchaseDate.toISOString(),
    expiresAt: expiresAt.toISOString(),
    warrantyDays: WARRANTY_DAYS,
    daysRemaining,
    items: (order.items || []).map((i) => ({
      name: i.name,
      quantity: i.quantity,
      image: i.image,
      price: Number(i.price),
    })),
  }
}
