import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { isNeonAuthConfigured, verifyNeonAuthToken } from '../config/neonAuth.js'
import {
  createUser,
  findAuthAccount,
  findUserByEmail,
} from '../repositories/users.js'

const isEdDsaToken = (token) => {
  try {
    const [headerB64] = String(token).split('.')
    if (!headerB64) return false
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'))
    return header?.alg === 'EdDSA'
  } catch {
    return false
  }
}

export const protect = async (req, res, next) => {
  const token = req.cookies?.token || (req.headers.authorization?.startsWith('Bearer ') && req.headers.authorization.split(' ')[1])

  if (!token) {
    return res.status(401).json({ message: 'Not authorized' })
  }

  /* If the caller presents a Neon Auth EdDSA JWT, verify it against the
     branch JWKS and resolve/provision the matching `public.users` account. */
  if (isNeonAuthConfigured() && isEdDsaToken(token)) {
    let neonPayload
    try {
      neonPayload = await verifyNeonAuthToken(token)
    } catch {
      return res.status(401).json({ message: 'Token invalid' })
    }

    const email = neonPayload.email ? String(neonPayload.email).toLowerCase() : null
    if (!email) {
      return res.status(401).json({ message: 'Neon Auth token missing email claim' })
    }

    try {
      let user = await findUserByEmail(email)
      if (!user) {
        user = await createUser({
          name: neonPayload.name || email.split('@')[0],
          email,
          password: crypto.randomBytes(32).toString('hex'),
          role: 'user',
        })
      }
      req.user = { id: user.id, role: user.role, authProvider: 'neon' }
      return next()
    } catch {
      return res.status(401).json({ message: 'Not authorized' })
    }
  }

  let decoded
  try {
    decoded = jwt.verify(token, env.JWT_SECRET)
  } catch {
    return res.status(401).json({ message: 'Token invalid' })
  }

  /* A password change bumps tokenVersion, which retires every token issued
     before it. Without this check a stolen token would stay usable for the
     remainder of its 7-day lifetime.

     The role is read from the database, NOT from the token. Trusting the
     token's copy meant a demoted admin kept admin access for up to 7 days —
     the signature was still valid and tokenVersion had not changed, since
     only a password change increments it. The database is already being
     queried for tokenVersion, so role costs nothing extra. */
  let account
  try {
    account = await findAuthAccount(decoded.id)
    if (!account || account.tokenVersion !== (decoded.ver ?? 0)) {
      return res.status(401).json({ message: 'Session expired — please sign in again' })
    }
  } catch {
    return res.status(401).json({ message: 'Not authorized' })
  }

  req.user = { id: account.id, role: account.role }
  next()
}

export const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Not authorized — protect middleware required first' })
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' })
  }
  next()
}
