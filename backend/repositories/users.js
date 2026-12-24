import bcrypt from 'bcryptjs'
import { query } from '../config/db.js'
import { newId, buildSet } from './helpers.js'

const COLUMNS =
  'id, name, email, password, role, token_version, reset_password_token, reset_password_expires, tenant_id, created_at, updated_at'

export const BCRYPT_ROUNDS = 12

export const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS)
export const comparePassword = (plain, hash) => bcrypt.compare(plain, hash)

/** Shape a row for API responses. Secrets are omitted unless explicitly asked. */
export const shapeUser = (row, { secrets = false } = {}) => {
  if (!row) return null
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
  if (secrets) {
    user.password = row.password
    user.resetPasswordToken = row.reset_password_token
    user.resetPasswordExpires = row.reset_password_expires
  }
  return user
}

export const toPublicUser = (user) => {
  if (!user) return null
  const { password, resetPasswordToken, resetPasswordExpires, ...safe } = user
  return safe
}

export const createUser = async ({
  id = newId(),
  name,
  email,
  password,
  role = 'user',
  tokenVersion = 0,
}) => {
  const hash = await hashPassword(password)
  const { rows } = await query(
    `INSERT INTO users (id, name, email, password, role, token_version)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLUMNS}`,
    [id, name, String(email).toLowerCase(), hash, role, tokenVersion],
  )
  return shapeUser(rows[0], { secrets: true })
}

/** Internal lookup: includes the password hash so login can compare it. */
export const findUserByEmail = async (email) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM users WHERE email = $1`,
    [String(email).toLowerCase()],
  )
  return shapeUser(rows[0], { secrets: true })
}

export const findUserById = async (id) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id])
  return shapeUser(rows[0], { secrets: true })
}

/** Minimal fields the auth middleware needs; never selects the hash. */
export const findAuthAccount = async (id) => {
  const { rows } = await query(
    'SELECT id, role, token_version FROM users WHERE id = $1',
    [id],
  )
  if (!rows[0]) return null
  return { id: rows[0].id, role: rows[0].role, tokenVersion: rows[0].token_version }
}

export const updateUserProfile = async (id, { name, email }) => {
  const params = []
  const updates = {}
  if (name !== undefined) updates.name = name
  if (email !== undefined) updates.email = String(email).toLowerCase()
  const clauses = buildSet(updates, params)
  if (!clauses.length) return findUserById(id)
  params.push(id)
  const { rows } = await query(
    `UPDATE users SET ${clauses.join(', ')}, updated_at = now()
     WHERE id = $${params.length} RETURNING ${COLUMNS}`,
    params,
  )
  return shapeUser(rows[0], { secrets: true })
}

/** Replaces the password, retires old tokens and clears any reset link. */
export const setUserPassword = async (id, newPassword) => {
  const hash = await hashPassword(newPassword)
  const { rows } = await query(
    `UPDATE users
     SET password = $1, token_version = token_version + 1,
         reset_password_token = NULL, reset_password_expires = NULL,
         updated_at = now()
     WHERE id = $2 RETURNING ${COLUMNS}`,
    [hash, id],
  )
  return shapeUser(rows[0], { secrets: true })
}

export const setResetToken = async (id, tokenHash, expiresAt) => {
  await query(
    `UPDATE users
     SET reset_password_token = $1, reset_password_expires = $2, updated_at = now()
     WHERE id = $3`,
    [tokenHash, expiresAt, id],
  )
}

export const findUserByResetToken = async (tokenHash) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM users
     WHERE reset_password_token = $1 AND reset_password_expires > now()`,
    [tokenHash],
  )
  return shapeUser(rows[0], { secrets: true })
}
