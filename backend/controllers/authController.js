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
  comparePassword,
  toPublicUser,
} from '../repositories/users.js'
import { generateToken } from '../utils/generateToken.js'
import { sendPasswordResetEmail } from '../utils/sendEmail.js'
import {
  DUMMY_HASH,
  isLocked,
  recordFailedLogin,
  clearFailedLogins,
} from '../utils/loginLockout.js'

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // 1 hour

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
  const { name, email, password } = req.body
  const exists = await findUserByEmail(email)
  if (exists) return res.status(400).json({ message: 'Email already in use' })

  const user = await createUser({ name, email, password })
  const token = generateToken(user._id, user.role, user.tokenVersion)
  setTokenCookie(res, token)
  res.status(201).json({ user: toPublicUser(user) })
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
