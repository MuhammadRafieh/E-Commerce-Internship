import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserByResetToken,
  updateUserProfile,
  setUserPassword,
  setResetToken,
  hashPassword,
  comparePassword,
  toPublicUser,
} from '../repositories/users.js'
import { query } from '../config/db.js'
import { isNeonAuthConfigured, verifyNeonAuthToken } from '../config/neonAuth.js'
import { generateToken } from '../utils/generateToken.js'
import { sendPasswordResetEmail, sendOtpEmail } from '../utils/sendEmail.js'
import {
  DUMMY_HASH,
  isLocked,
  recordFailedLogin,
  clearFailedLogins,
} from '../utils/loginLockout.js'

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // 1 hour
const OTP_TTL_MS = 10 * 60 * 1000 // 10 minutes
const OTP_MAX_ATTEMPTS = 5

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex')

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: '/',
}

function setTokenCookie(res, token) {
  res.cookie('token', token, COOKIE_OPTIONS)
}

function clearTokenCookie(res) {
  res.cookie('token', '', { ...COOKIE_OPTIONS, maxAge: 0 })
}

export const register = async (req, res) => {
  /* In production, require email OTP verification (or Continue with Gmail) so
     callers cannot bypass verification by hitting /api/auth/register directly. */
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      message: 'Email OTP verification is required. Use /api/auth/register/request-otp and /api/auth/register/verify-otp, or Continue with Gmail.',
    })
  }

  const { name, email, password } = req.body
  const exists = await findUserByEmail(email)
  if (exists) return res.status(400).json({ message: 'Email already in use' })

  const user = await createUser({ name, email, password })
  const token = generateToken(user._id, user.role, user.tokenVersion)
  setTokenCookie(res, token)
  res.status(201).json({ user: toPublicUser(user) })
}

/**
 * Step 1 of OTP registration: validate details, store hashed password +
 * hashed 6-digit OTP in `registration_otps`, and email the OTP.
 */
export const requestRegistrationOtp = async (req, res) => {
  const { name, email, password } = req.body || {}
  const cleanName = String(name || '').trim()
  const cleanEmail = String(email || '').trim().toLowerCase()

  if (!cleanName || !cleanEmail || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' })
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' })
  }

  const exists = await findUserByEmail(cleanEmail)
  if (exists) return res.status(400).json({ message: 'Email already in use' })

  const otp = String(crypto.randomInt(100000, 1000000))
  const passwordHash = await hashPassword(String(password))
  const otpHash = sha256(otp)
  const expiresAt = new Date(Date.now() + OTP_TTL_MS)

  await query(
    `INSERT INTO registration_otps (email, name, password_hash, otp_hash, expires_at, attempts, created_at)
     VALUES ($1, $2, $3, $4, $5, 0, now())
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       password_hash = EXCLUDED.password_hash,
       otp_hash = EXCLUDED.otp_hash,
       expires_at = EXCLUDED.expires_at,
       attempts = 0,
       created_at = now()`,
    [cleanEmail, cleanName, passwordHash, otpHash, expiresAt],
  )

  const mailResult = await sendOtpEmail({ to: cleanEmail, name: cleanName, otp })

  res.json({
    message: mailResult.delivered
      ? 'Verification OTP sent to your email.'
      : 'Verification OTP generated. Configure SMTP_* env vars to deliver emails in production.',
    email: cleanEmail,
    expiresInMinutes: 10,
  })
}

/**
 * Step 2 of OTP registration: verify the 6-digit OTP and create the member.
 */
export const verifyRegistrationOtp = async (req, res) => {
  const { email, otp } = req.body || {}
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanOtp = String(otp || '').trim()

  if (!cleanEmail || !/^\d{6}$/.test(cleanOtp)) {
    return res.status(400).json({ message: 'Valid email and 6-digit OTP are required' })
  }

  const existing = await findUserByEmail(cleanEmail)
  if (existing) {
    await query('DELETE FROM registration_otps WHERE email = $1', [cleanEmail])
    return res.status(400).json({ message: 'Email already registered. Please sign in.' })
  }

  const { rows } = await query(
    'SELECT email, name, password_hash, otp_hash, expires_at, attempts FROM registration_otps WHERE email = $1',
    [cleanEmail],
  )
  const record = rows[0]
  if (!record) {
    return res.status(400).json({ message: 'No pending verification found. Please request a new OTP.' })
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await query('DELETE FROM registration_otps WHERE email = $1', [cleanEmail])
    return res.status(400).json({ message: 'OTP has expired. Please request a new code.' })
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await query('DELETE FROM registration_otps WHERE email = $1', [cleanEmail])
    return res.status(429).json({ message: 'Too many invalid attempts. Please request a new OTP.' })
  }

  if (sha256(cleanOtp) !== record.otp_hash) {
    await query('UPDATE registration_otps SET attempts = attempts + 1 WHERE email = $1', [cleanEmail])
    return res.status(400).json({ message: 'Invalid verification code' })
  }

  /* Create member directly using the pre-hashed password. */
  const id = crypto.randomBytes(12).toString('hex')
  const { rows: createdRows } = await query(
    `INSERT INTO users (id, name, email, password, role, token_version)
     VALUES ($1, $2, $3, $4, 'user', 0)
     RETURNING id, name, email, role, token_version, tenant_id, created_at, updated_at`,
    [id, record.name, cleanEmail, record.password_hash],
  )
  await query('DELETE FROM registration_otps WHERE email = $1', [cleanEmail])

  const row = createdRows[0]
  const user = {
    _id: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    tokenVersion: row.token_version,
    tenantId: row.tenant_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
  const token = generateToken(user._id, user.role, user.tokenVersion)
  setTokenCookie(res, token)
  res.status(201).json({ user })
}

/**
 * Rewrite Set-Cookie headers from Neon Auth so the browser stores them as
 * first-party cookies on our own Vercel domain (preserving
 * `__Secure-neon-auth.session_challenge` through the OAuth redirect).
 */
const rewriteSetCookiesForFirstParty = (setCookies = []) =>
  setCookies.map((raw) =>
    raw
      .replace(/;\s*Domain=[^;]*/gi, '')
      .replace(/;\s*SameSite=None/gi, '; SameSite=Lax'),
  )

/**
 * Same-origin initiator for Google/Gmail OAuth. Calling Neon Auth
 * server-to-server captures the `session_challenge` cookie and stores it on
 * our own domain so the browser reliably sends it back on /auth/callback.
 */
export const startNeonSocialSignIn = async (req, res) => {
  if (!isNeonAuthConfigured()) {
    return res.status(503).json({ message: 'Google sign-in is not configured' })
  }

  const baseUrl = process.env.NEON_AUTH_BASE_URL.replace(/\/+$/, '')
  const origin = req.headers.origin || process.env.CLIENT_URL || 'http://localhost:5173'
  const callbackURL = req.body?.callbackURL || `${origin}/auth/callback`
  const provider = req.body?.provider || 'google'

  try {
    const socialRes = await fetch(`${baseUrl}/sign-in/social`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: origin,
      },
      body: JSON.stringify({ provider, callbackURL }),
    })

    const rawCookies = socialRes.headers.getSetCookie?.() || []
    if (rawCookies.length) {
      res.setHeader('Set-Cookie', rewriteSetCookiesForFirstParty(rawCookies))
    }

    const data = await socialRes.json().catch(() => ({}))
    if (!socialRes.ok || !data?.url) {
      return res.status(socialRes.status || 400).json({
        message: data?.message || 'Unable to start Gmail sign-in right now.',
      })
    }

    res.json({ url: data.url })
  } catch (err) {
    console.error('[startNeonSocialSignIn] failed:', err.message)
    res.status(502).json({ message: 'Unable to connect to Gmail sign-in. Please try again.' })
  }
}

/**
 * Exchange a Neon Auth (Google / Gmail OAuth) verifier or EdDSA JWT for the
 * app's standard first-party HttpOnly session cookie, auto-provisioning the
 * member in `public.users` if new.
 *
 * Performing the `neon_auth_session_verifier` exchange server-to-server avoids
 * browser third-party cookie blocking between the app domain and Neon Auth's
 * hosted domain.
 */
export const exchangeNeonAuthToken = async (req, res) => {
  if (!isNeonAuthConfigured()) {
    return res.status(503).json({ message: 'Google sign-in is not configured' })
  }

  const { token: directToken, verifier } = req.body || {}
  const baseUrl = process.env.NEON_AUTH_BASE_URL.replace(/\/+$/, '')
  const origin = req.headers.origin || process.env.CLIENT_URL || 'http://localhost:5173'

  let email = ''
  let displayName = ''

  if (verifier) {
    try {
      const forwardCookies = req.headers.cookie || ''
      const sessionRes = await fetch(
        `${baseUrl}/get-session?neon_auth_session_verifier=${encodeURIComponent(String(verifier))}`,
        {
          headers: {
            Accept: 'application/json',
            Origin: origin,
            ...(forwardCookies ? { Cookie: forwardCookies } : {}),
          },
        },
      )
      const sessionData = await sessionRes.json().catch(() => null)
      const setCookies = sessionRes.headers.getSetCookie?.() || []
      const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ')

      // Prefer cryptographically verifying the EdDSA JWT from /token
      if (cookieHeader || forwardCookies) {
        const mergedCookie = [forwardCookies, cookieHeader].filter(Boolean).join('; ')
        const tokenRes = await fetch(`${baseUrl}/token`, {
          headers: {
            Accept: 'application/json',
            Origin: origin,
            Cookie: mergedCookie,
          },
        })
        const tokenData = await tokenRes.json().catch(() => null)
        if (tokenRes.ok && tokenData?.token) {
          const payload = await verifyNeonAuthToken(tokenData.token)
          email = payload.email ? String(payload.email).trim().toLowerCase() : ''
          displayName = payload.name || ''
        }
      }

      // Fallback: trusted direct TLS response from Neon Auth /get-session
      if (!email && sessionRes.ok && sessionData?.user?.email) {
        email = String(sessionData.user.email).trim().toLowerCase()
        displayName = sessionData.user.name || ''
      }

      if (!email) {
        console.error('[exchangeNeonAuthToken] /get-session failed:', sessionRes.status, JSON.stringify(sessionData))
        return res.status(401).json({
          message: 'Could not verify Gmail sign-in session. Please try again.',
        })
      }
    } catch (err) {
      console.error('[exchangeNeonAuthToken] verifier exchange failed:', err.message)
      return res.status(401).json({
        message: 'Could not verify Gmail sign-in session. Please try again.',
      })
    }
  } else if (directToken) {
    let payload
    try {
      payload = await verifyNeonAuthToken(directToken)
    } catch {
      return res.status(401).json({ message: 'Invalid or expired Google sign-in token' })
    }
    email = payload.email ? String(payload.email).trim().toLowerCase() : ''
    displayName = payload.name || ''
  } else {
    return res.status(400).json({ message: 'Verification code or token is required' })
  }

  if (!email) {
    return res.status(400).json({ message: 'Google account did not provide an email address' })
  }

  let user = await findUserByEmail(email)
  if (!user) {
    user = await createUser({
      name: displayName || email.split('@')[0],
      email,
      password: crypto.randomBytes(32).toString('hex'),
      role: 'user',
    })
  }

  const appToken = generateToken(user._id, user.role, user.tokenVersion)
  setTokenCookie(res, appToken)
  res.json({ user: toPublicUser(user) })
}

export const login = async (req, res) => {
  const { email, password } = req.body
  const user = await findUserByEmail(email)

  /* Compared even when no user matched, against a hash of a value nobody
     knows. `if (!user || …)` short-circuits, so a missing account returned
     measurably faster than a wrong password — an enumeration oracle. */
  const passwordMatches = await (user
    ? comparePassword(password, user.password)
    : bcrypt.compare(password, DUMMY_HASH))

  if (!user || !passwordMatches) {
    if (user) await recordFailedLogin(user)
    return res.status(401).json({ message: 'Invalid credentials' })
  }

  /* A locked account reports the same message as a wrong password, so the
     response cannot be used to discover which addresses are registered. */
  if (isLocked(user)) {
    return res.status(401).json({ message: 'Invalid credentials' })
  }

  await clearFailedLogins(user)

  const token = generateToken(user._id, user.role, user.tokenVersion)
  setTokenCookie(res, token)
  res.json({ user: toPublicUser(user) })
}

export const logout = async (req, res) => {
  clearTokenCookie(res)
  res.json({ message: 'Logged out' })
}

export const getProfile = async (req, res) => {
  const user = await findUserById(req.user.id)
  res.json(toPublicUser(user))
}

export const updateProfile = async (req, res) => {
  const { name, email } = req.body
  const user = await findUserById(req.user.id)
  if (!user) return res.status(404).json({ message: 'User not found' })

  if (email && email !== user.email) {
    const exists = await findUserByEmail(email)
    if (exists && exists._id !== user._id) {
      return res.status(400).json({ message: 'Email already in use' })
    }
  }

  const updated = await updateUserProfile(user._id, { name, email })
  res.json(toPublicUser(updated))
}

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Current and new password are required' })
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' })
  }

  const user = await findUserById(req.user.id)
  if (!user) return res.status(404).json({ message: 'User not found' })

  const isMatch = await comparePassword(currentPassword, user.password)
  if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' })

  /* setUserPassword bumps token_version (retires every token including the
     caller's) and clears any outstanding reset link. */
  await setUserPassword(user._id, newPassword)
  clearTokenCookie(res)
  res.json({ message: 'Password updated. Please sign in again.', reauth: true })
}

/**
 * Always responds 200 with the same message whether or not the address is
 * registered, so this endpoint cannot be used to discover which emails have
 * accounts.
 */
export const forgotPassword = async (req, res) => {
  const { email } = req.body
  const genericMessage =
    'If an account exists for that email, a reset link has been sent.'

  if (!email) return res.json({ message: genericMessage })

  const user = await findUserByEmail(email)

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex')
    await setResetToken(
      user._id,
      sha256(rawToken),
      new Date(Date.now() + RESET_TOKEN_TTL_MS),
    )

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
    await sendPasswordResetEmail({
      to: user.email,
      resetUrl: `${clientUrl}/reset-password/${rawToken}`,
    })
  }

  res.json({ message: genericMessage })
}

export const resetPassword = async (req, res) => {
  const { password } = req.body
  const { token } = req.params

  if (!password || password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' })
  }
  if (!token) {
    return res.status(400).json({ message: 'Reset token is required' })
  }

  const user = await findUserByResetToken(sha256(token))
  if (!user) {
    return res.status(400).json({ message: 'This reset link is invalid or has expired' })
  }

  await setUserPassword(user._id, password)
  clearTokenCookie(res)
  res.json({ message: 'Password has been reset. You can now sign in.', reauth: true })
}
