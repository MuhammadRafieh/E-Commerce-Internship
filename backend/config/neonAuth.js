import crypto from 'node:crypto'
import { env } from './env.js'

const JWKS_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes
const CLOCK_SKEW_SECONDS = 30

let jwksCache = null
let jwksFetchedAt = 0

export const isNeonAuthConfigured = () =>
  Boolean(env.NEON_AUTH_BASE_URL && env.NEON_AUTH_JWKS_URL)

export const getNeonAuthConfig = () => ({
  enabled: isNeonAuthConfigured(),
  baseUrl: env.NEON_AUTH_BASE_URL || null,
  jwksUrl: env.NEON_AUTH_JWKS_URL || null,
})

const decodeBase64Url = (segment) =>
  Buffer.from(segment, 'base64url').toString('utf8')

const fetchJwks = async (force = false) => {
  const now = Date.now()
  if (!force && jwksCache && now - jwksFetchedAt < JWKS_CACHE_TTL_MS) {
    return jwksCache
  }
  const res = await fetch(env.NEON_AUTH_JWKS_URL, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new Error(`Failed to fetch Neon Auth JWKS (${res.status})`)
  }
  const body = await res.json()
  if (!Array.isArray(body?.keys)) {
    throw new Error('Invalid JWKS payload from Neon Auth')
  }
  jwksCache = body.keys
  jwksFetchedAt = now
  return jwksCache
}

const isAllowedIssuer = (iss) => {
  if (!iss || !env.NEON_AUTH_BASE_URL) return false
  const normalizedIss = String(iss).replace(/\/+$/, '')
  const normalizedBase = env.NEON_AUTH_BASE_URL.replace(/\/+$/, '')
  if (normalizedIss === normalizedBase) return true
  try {
    return normalizedIss === new URL(normalizedBase).origin
  } catch {
    return false
  }
}

/**
 * Verify a JWT issued by Neon Auth (Managed Better Auth, EdDSA/Ed25519)
 * using the branch's JWKS endpoint via Node's built-in `node:crypto`.
 *
 * Returns the verified payload or throws an Error on invalid/expired tokens.
 */
export const verifyNeonAuthToken = async (token) => {
  if (!isNeonAuthConfigured()) {
    throw new Error('Neon Auth is not configured')
  }

  const parts = String(token).split('.')
  if (parts.length !== 3) {
    throw new Error('Malformed JWT')
  }

  const [headerB64, payloadB64, signatureB64] = parts
  const header = JSON.parse(decodeBase64Url(headerB64))
  const payload = JSON.parse(decodeBase64Url(payloadB64))

  if (header.alg !== 'EdDSA') {
    throw new Error(`Unsupported Neon Auth JWT alg: ${header.alg}`)
  }

  const nowSec = Math.floor(Date.now() / 1000)
  if (typeof payload.exp === 'number' && payload.exp + CLOCK_SKEW_SECONDS < nowSec) {
    throw new Error('Neon Auth JWT expired')
  }
  if (typeof payload.nbf === 'number' && payload.nbf - CLOCK_SKEW_SECONDS > nowSec) {
    throw new Error('Neon Auth JWT not yet valid')
  }
  if (!isAllowedIssuer(payload.iss)) {
    throw new Error(`Unexpected Neon Auth JWT issuer: ${payload.iss}`)
  }

  let keys = await fetchJwks(false)
  let jwk = keys.find((k) => (!header.kid || k.kid === header.kid) && k.kty === 'OKP')
  if (!jwk) {
    /* Key rotation fallback: refresh once on unknown kid. */
    keys = await fetchJwks(true)
    jwk = keys.find((k) => (!header.kid || k.kid === header.kid) && k.kty === 'OKP')
  }
  if (!jwk) {
    throw new Error('Signing key not found in Neon Auth JWKS')
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' })
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8')
  const signature = Buffer.from(signatureB64, 'base64url')

  const valid = crypto.verify(null, signingInput, publicKey, signature)
  if (!valid) {
    throw new Error('Invalid Neon Auth JWT signature')
  }

  return payload
}
