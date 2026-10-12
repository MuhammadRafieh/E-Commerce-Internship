import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'

/**
 * Failed-login tracking and account lockout.
 *
 * `authLimiter` bounds attempts per IP, which stops one attacker hammering one
 * account from one address. It does nothing against a botnet, because each
 * source gets its own budget of 10. This adds the missing half: a bound per
 * *account*.
 *
 * Deliberately in-memory and process-local. On serverless each cold start resets
 * the counters, which makes this a speed bump rather than a hard guarantee — the
 * same caveat that applies to the in-memory rate-limit store. The fix is to move
 * the counters to Redis alongside the limiter, which is the intended production
 * configuration. Keeping it in a module rather than inline in the controller
 * means that swap touches one file, and it makes the policy unit-testable.
 */

/* A real bcrypt hash of a random 32-byte value, so the comparison does real
   work and takes real time whether or not the account exists. */
export const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 12)

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000
const LOCK_MS = 15 * 60 * 1000

/** @type {Map<string, {count: number, firstAt: number, lockedUntil: number}>} */
const attempts = new Map()

const keyFor = (email) => String(email || '').trim().toLowerCase()

/** Test seam, and how a restart clears state. */
export const resetLockout = () => attempts.clear()

export const isLocked = (user) => {
  if (!user?.email) return false
  const record = attempts.get(keyFor(user.email))
  if (!record) return false
  if (record.lockedUntil > Date.now()) return true
  return false
}

/** Minutes remaining, for a message that tells the user when to retry. */
export const lockoutMinutesRemaining = (user) => {
  const record = attempts.get(keyFor(user.email))
  if (!record || record.lockedUntil <= Date.now()) return 0
  return Math.ceil((record.lockedUntil - Date.now()) / 60000)
}

export const recordFailedLogin = async (user) => {
  const key = keyFor(user.email)
  const now = Date.now()
  const record = attempts.get(key)

  /* A first attempt outside the window starts a fresh count, so an account that
     fails once a day is never locked — only a burst within the window counts. */
  if (!record || now - record.firstAt > WINDOW_MS) {
    attempts.set(key, { count: 1, firstAt: now, lockedUntil: 0 })
    return
  }

  record.count += 1
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = now + LOCK_MS
    console.warn(`[auth] account locked after ${record.count} failed attempts`)
  }
}

export const clearFailedLogins = async (user) => {
  attempts.delete(keyFor(user.email))
}

/** Locked accounts are surfaced for an admin rather than silently skipped. */
export const lockedAccounts = () => {
  const now = Date.now()
  return [...attempts.entries()]
    .filter(([, r]) => r.lockedUntil > now)
    .map(([email, r]) => ({
      email,
      attempts: r.count,
      lockedUntil: new Date(r.lockedUntil).toISOString(),
    }))
}

export const LOCKOUT_POLICY = { MAX_ATTEMPTS, WINDOW_MS, LOCK_MS }

/** Purge expired records so the map cannot grow without bound. */
export const sweep = () => {
  const now = Date.now()
  for (const [key, record] of attempts.entries()) {
    if (record.lockedUntil > 0 && record.lockedUntil < now) attempts.delete(key)
    else if (now - record.firstAt > WINDOW_MS && record.lockedUntil === 0) attempts.delete(key)
  }
}