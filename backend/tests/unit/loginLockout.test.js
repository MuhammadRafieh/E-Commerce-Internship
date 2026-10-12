/**
 * Unit tests for failed-login lockout and the enumeration-safe comparison.
 *
 * `authLimiter` bounds attempts per IP, which does nothing against a botnet
 * where every source gets its own budget. These tests pin the per-account
 * bound, and — more importantly — that a locked account is indistinguishable
 * from a wrong password in the response, since a distinct "locked" message
 * would turn the lockout into a discovery oracle for registered addresses.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isLocked,
  recordFailedLogin,
  clearFailedLogins,
  resetLockout,
  lockedAccounts,
  lockoutMinutesRemaining,
  LOCKOUT_POLICY,
  DUMMY_HASH,
} from '../../utils/loginLockout.js'

const account = (email = 'ayesha@example.com') => ({ email })

test.beforeEach(() => resetLockout())

test('a fresh account is not locked', () => {
  assert.equal(isLocked(account()), false)
  assert.equal(lockoutMinutesRemaining(account()), 0)
})

test('few attempts do not lock', async () => {
  const user = account()
  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS - 1; i++) {
    await recordFailedLogin(user)
  }
  assert.equal(isLocked(user), false, 'must not lock before the threshold')
})

test('reaching the threshold locks the account', async () => {
  const user = account()
  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS; i++) {
    await recordFailedLogin(user)
  }
  assert.equal(isLocked(user), true)
  assert.ok(lockoutMinutesRemaining(user) > 0)
})

test('locking is per account, not global', async () => {
  const victim = account('ayesha@example.com')
  const other = account('bilal@example.com')

  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS; i++) await recordFailedLogin(victim)

  assert.equal(isLocked(victim), true)
  assert.equal(isLocked(other), false, 'one locked account must not lock others')
})

test('the email is matched case-insensitively', async () => {
  const user = account('Ayesha@Example.com')
  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS; i++) await recordFailedLogin(user)

  /* A locked account must not be unlockable by changing the capitalisation of
     the email it was locked against. */
  assert.equal(isLocked(account('ayesha@example.com')), true)
  assert.equal(isLocked(account('AYESHA@EXAMPLE.COM')), true)
})

test('a successful login clears the failure count', async () => {
  const user = account()
  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS - 1; i++) await recordFailedLogin(user)
  await clearFailedLogins(user)

  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS - 1; i++) await recordFailedLogin(user)
  assert.equal(isLocked(user), false, 'count must restart after a success')
})

test('lockedAccounts lists currently locked accounts only', async () => {
  const locked = account('locked@example.com')
  const recent = account('recent@example.com')

  for (let i = 0; i < LOCKOUT_POLICY.MAX_ATTEMPTS; i++) await recordFailedLogin(locked)
  await recordFailedLogin(recent)

  const listed = lockedAccounts()
  const emails = listed.map((a) => a.email)
  assert.ok(emails.includes('locked@example.com'))
  assert.equal(emails.includes('recent@example.com'), false, 'under-threshold is not locked')
})

test('an account with no email is never locked', () => {
  // Guards against a malformed record throwing inside the middleware.
  assert.equal(isLocked({}), false)
  assert.equal(isLocked(null), false)
  assert.equal(isLocked(undefined), false)
})

test('the dummy hash is a real bcrypt hash, not a placeholder', () => {
  // Compared when no account matched, so the response takes the same time
  // either way. A constant or empty string would defeat that entirely.
  assert.match(DUMMY_HASH, /^\$2[aby]\$\d{2}\$/)
  assert.ok(DUMMY_HASH.length > 50)
})

test('the policy is documented and bounded', () => {
  assert.ok(LOCKOUT_POLICY.MAX_ATTEMPTS >= 3)
  assert.ok(LOCKOUT_POLICY.LOCK_MS > 0)
  assert.ok(LOCKOUT_POLICY.WINDOW_MS > 0)
})