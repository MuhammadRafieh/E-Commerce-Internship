/**
 * Integration tests for authentication, RBAC and the user repository.
 *
 * These exercise the real PostgreSQL tables, real bcrypt hashing, real token
 * checks and the real middleware — the paths where a bug is a security hole
 * rather than a cosmetic defect.
 */
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'

import { connectTestDb, disconnectTestDb, clearCollection, testUser } from '../helpers/db.js'

const ready = await connectTestDb('ecommerce_auth_test')
const SKIP = ready ? false : 'PostgreSQL (PGlite) not available'

let createUser
let findUserById
let updateUserProfile
let setUserPassword
let comparePassword
let toPublicUser
let query
let protect
let adminOnly
let generateToken
let registerSchema
let server
let origin

if (ready) {
  const users = await import('../../repositories/users.js')
  createUser = users.createUser
  findUserById = users.findUserById
  updateUserProfile = users.updateUserProfile
  setUserPassword = users.setUserPassword
  comparePassword = users.comparePassword
  toPublicUser = users.toPublicUser
  ;({ query } = await import('../../config/db.js'))
  ;({ protect, adminOnly } = await import('../../middleware/auth.js'))
  ;({ generateToken } = await import('../../utils/generateToken.js'))
  ;({ registerSchema } = await import('../../schemas/index.js'))
  await clearCollection('users')

  server = createServer((req, res) => {
    /* The middleware is written against Express, so the bare http response
       needs the two helpers it actually uses. Without these every assertion
       sees a 500 from a TypeError instead of the real status. */
    res.status = (code) => {
      res.statusCode = code
      return res
    }
    res.json = (body) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(body))
      return res
    }

    const ok = () => res.status(200).json({ ok: true, user: req.user })
    const path = (req.url || '/').split('?')[0]

    const run = async () => {
      req.cookies = {}

      /* Two distinct routes, mirroring the real app: authentication and
         authorization are separate concerns and must be asserted separately. */
      if (path === '/admin') {
        await protect(req, res, () => adminOnly(req, res, ok))
      } else {
        await protect(req, res, ok)
      }
    }
    run().catch(() => {
      if (!res.headersSent) {
        res.statusCode = 500
        res.end('{}')
      }
    })
  })
  await new Promise((r) => server.listen(0, r))
  origin = `http://localhost:${server.address().port}`
}

after(async () => {
  if (server) await new Promise((r) => server.close(r))
  await disconnectTestDb()
})

const bearer = (token) => ({ Authorization: `Bearer ${token}` })

/** Hit the authentication-only route. */
const call = async (token) => {
  const res = await fetch(`${origin}/protected`, { headers: token ? bearer(token) : {} })
  return { status: res.status, body: await res.json().catch(() => null) }
}

/** Hit the route protected by `protect` + `adminOnly`. */
const callAdmin = async (token) => {
  const res = await fetch(`${origin}/admin`, { headers: token ? bearer(token) : {} })
  return { status: res.status, body: await res.json().catch(() => null) }
}

/* ───────────────────────── user repository ───────────────────────── */

test('password is hashed, never stored in plaintext', { skip: SKIP }, async () => {
  const plain = 'super-secret-value'
  const user = await createUser(testUser({ password: plain }))
  const { rows } = await query('SELECT password FROM users WHERE id = $1', [user._id])

  assert.notEqual(rows[0].password, plain, 'password must not be stored as given')
  assert.match(rows[0].password, /^\$2[aby]\$/, 'should be a bcrypt hash')
  assert.equal(await comparePassword(plain, rows[0].password), true)
  assert.equal(await comparePassword('wrong-password', rows[0].password), false)
})

test('password is not re-hashed when an unrelated field changes', { skip: SKIP }, async () => {
  const user = await createUser(testUser())
  const firstHash = user.password

  const updated = await updateUserProfile(user._id, { name: 'Renamed Person' })
  const { rows } = await query('SELECT password FROM users WHERE id = $1', [user._id])

  assert.equal(updated.name, 'Renamed Person')
  assert.equal(rows[0].password, firstHash, 'updating a profile must not touch the hash')
  assert.equal(await comparePassword('correct-horse-battery', rows[0].password), true)
})

test('public user shape never leaks the password or reset token', { skip: SKIP }, async () => {
  const user = await createUser(testUser())
  await query(
    'UPDATE users SET reset_password_token = $1 WHERE id = $2',
    ['hashed-reset-token', user._id],
  )
  const found = await findUserById(user._id)
  const json = toPublicUser(found)

  assert.equal(json.password, undefined)
  assert.equal(json.resetPasswordToken, undefined)
  assert.equal(json.resetPasswordExpires, undefined)
  assert.ok(json.email, 'non-sensitive fields are still present')
  assert.ok(json._id, 'the record identifier is still present')
})

test('registration schema rejects a password shorter than six characters', { skip: SKIP }, async () => {
  const result = registerSchema.safeParse(testUser({ password: 'short' }))
  assert.equal(result.success, false)
})

test('rejects a duplicate email', { skip: SKIP }, async () => {
  const email = `dupe-${Date.now()}@example.com`
  await createUser(testUser({ email }))
  await assert.rejects(
    () => createUser(testUser({ email })),
    (err) => err.code === '23505',
    'duplicate email must be rejected by the unique constraint',
  )
})

test('defaults to the user role and honours an explicit admin role', { skip: SKIP }, async () => {
  const plain = await createUser(testUser())
  assert.equal(plain.role, 'user')
  assert.equal(plain.tokenVersion, 0)

  const admin = await createUser(testUser({ role: 'admin' }))
  assert.equal(admin.role, 'admin')
})

test('rejects a role outside the enum', { skip: SKIP }, async () => {
  await assert.rejects(
    () => createUser(testUser({ role: 'superuser' })),
    (err) => err.code === '23514',
  )
})

/* ───────────────────────── token generation ───────────────────────── */

test('generateToken round-trips id, role and version', { skip: SKIP }, async () => {
  const token = generateToken('abc123', 'admin', 3)
  const { default: jwt } = await import('jsonwebtoken')
  const { env } = await import('../../config/env.js')
  const decoded = jwt.verify(token, env.JWT_SECRET)

  assert.equal(decoded.id, 'abc123')
  assert.equal(decoded.role, 'admin')
  assert.equal(decoded.ver, 3)
})

test('generateToken defaults the version to zero', { skip: SKIP }, async () => {
  const { default: jwt } = await import('jsonwebtoken')
  const { env } = await import('../../config/env.js')
  const decoded = jwt.verify(generateToken('abc123', 'user'), env.JWT_SECRET)
  assert.equal(decoded.ver, 0)
})

/* ───────────────────────── protect middleware ───────────────────────── */

test('rejects a request with no token', { skip: SKIP }, async () => {
  const { status, body } = await call(null)
  assert.equal(status, 401)
  assert.match(body.message, /Not authorized/i)
})

test('rejects a malformed token', { skip: SKIP }, async () => {
  const { status } = await call('not-a-jwt')
  assert.equal(status, 401)
})

test('rejects a token signed with the wrong secret', { skip: SKIP }, async () => {
  const { default: jwt } = await import('jsonwebtoken')
  const forged = jwt.sign({ id: 'x', role: 'admin', ver: 0 }, 'not-the-real-secret')
  const { status } = await call(forged)
  assert.equal(status, 401, 'a foreign signature must never be accepted')
})

test('rejects an "alg: none" token', { skip: SKIP }, async () => {
  const b64 = (s) =>
    Buffer.from(s).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  const unsigned = `${b64('{"alg":"none","typ":"JWT"}')}.${b64('{"id":"x","role":"admin","ver":0}')}.`
  const { status } = await call(unsigned)
  assert.equal(status, 401, 'unsigned tokens must be rejected')
})

test('accepts a valid user token and exposes the identity', { skip: SKIP }, async () => {
  const user = await createUser(testUser())
  const { status, body } = await call(generateToken(user._id, user.role, user.tokenVersion))

  assert.equal(status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.user.id, String(user._id))
  assert.equal(body.user.role, 'user')
})

test('rejects a valid signature for a user who no longer exists', { skip: SKIP }, async () => {
  const ghost = 'ffffffffffffffffffffffff'
  const { status } = await call(generateToken(ghost, 'admin', 0))
  assert.equal(status, 401, 'a token for a deleted user must not authenticate')
})

test('rejects a token whose version no longer matches (post-password-change)', { skip: SKIP }, async () => {
  const user = await createUser(testUser())
  const stale = generateToken(user._id, user.role, 0)

  assert.equal((await call(stale)).status, 200, 'valid before the change')

  /* Setting a new password bumps token_version, retiring every old token. */
  const changed = await setUserPassword(user._id, 'a-brand-new-password')
  assert.equal(changed.tokenVersion, 1)

  const { status, body } = await call(stale)
  assert.equal(status, 401, 'a retired token must stop working immediately')
  assert.match(body.message, /Session expired/i)
})

/* ───────────────────────── adminOnly ───────────────────────── */

test('adminOnly allows an admin', { skip: SKIP }, async () => {
  const user = await createUser(testUser({ role: 'admin' }))
  const { status, body } = await callAdmin(generateToken(user._id, user.role, user.tokenVersion))
  assert.equal(status, 200)
  assert.equal(body.user.role, 'admin')
})

test('adminOnly blocks a normal user with 403', { skip: SKIP }, async () => {
  const user = await createUser(testUser())
  const { status, body } = await callAdmin(generateToken(user._id, user.role, user.tokenVersion))
  assert.equal(status, 403)
  assert.match(body.message, /Admin access required/i)
})

test('a user with a valid token still passes authentication', { skip: SKIP }, async () => {
  const user = await createUser(testUser())
  const token = generateToken(user._id, user.role, user.tokenVersion)
  assert.equal((await call(token)).status, 200)
  assert.equal((await callAdmin(token)).status, 403)
})

test('adminOnly refuses to run without a preceding protect', { skip: SKIP }, async () => {
  const res = {
    statusCode: 200,
    body: null,
    status(c) {
      this.statusCode = c
      return this
    },
    json(b) {
      this.body = b
      return this
    },
  }
  let nextCalled = false

  adminOnly({ headers: {} }, res, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, false, 'must not call next()')
  assert.equal(res.statusCode, 401)
})
