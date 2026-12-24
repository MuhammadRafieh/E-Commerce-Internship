import { query } from '../config/db.js'
import { newId, buildSet } from './helpers.js'

const COLUMNS =
  'id, code, discount_type, discount_amount, min_order_value, max_uses, used_count, expires_at, is_active, created_at, updated_at'

export const shapeCoupon = (row) => {
  if (!row) return null
  return {
    _id: row.id,
    id: row.id,
    code: row.code,
    discountType: row.discount_type,
    discountAmount: Number(row.discount_amount),
    minOrderValue: Number(row.min_order_value),
    maxUses: row.max_uses == null ? null : row.max_uses,
    usedCount: row.used_count,
    expiresAt: row.expires_at,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const listCoupons = async () => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM coupons ORDER BY created_at DESC`)
  return rows.map(shapeCoupon)
}

export const findCouponById = async (id) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM coupons WHERE id = $1`, [id])
  return shapeCoupon(rows[0])
}

export const findCouponByCode = async (code, { activeOnly = false } = {}) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM coupons WHERE code = $1${activeOnly ? ' AND is_active = true' : ''}`,
    [String(code).toUpperCase()],
  )
  return shapeCoupon(rows[0])
}

export const createCoupon = async (data) => {
  const {
    id = newId(),
    code,
    discountType,
    discountAmount,
    minOrderValue = 0,
    maxUses = null,
    expiresAt = null,
    isActive = true,
  } = data
  const { rows } = await query(
    `INSERT INTO coupons
       (id, code, discount_type, discount_amount, min_order_value, max_uses, expires_at, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${COLUMNS}`,
    [
      id,
      String(code).toUpperCase(),
      discountType,
      Number(discountAmount),
      Number(minOrderValue || 0),
      maxUses == null ? null : Number(maxUses),
      expiresAt || null,
      isActive !== false,
    ],
  )
  return shapeCoupon(rows[0])
}

export const updateCoupon = async (id, patch) => {
  const updates = {}
  if (patch.code !== undefined) updates.code = String(patch.code).toUpperCase()
  if (patch.discountType !== undefined) updates.discount_type = patch.discountType
  if (patch.discountAmount !== undefined) updates.discount_amount = Number(patch.discountAmount)
  if (patch.minOrderValue !== undefined) updates.min_order_value = Number(patch.minOrderValue)
  if (patch.maxUses !== undefined) updates.max_uses = patch.maxUses == null ? null : Number(patch.maxUses)
  if (patch.expiresAt !== undefined) updates.expires_at = patch.expiresAt || null
  if (patch.isActive !== undefined) updates.is_active = Boolean(patch.isActive)

  const params = []
  const clauses = buildSet(updates, params)
  if (!clauses.length) return findCouponById(id)
  params.push(id)
  const { rows } = await query(
    `UPDATE coupons SET ${clauses.join(', ')}, updated_at = now()
     WHERE id = $${params.length} RETURNING ${COLUMNS}`,
    params,
  )
  return shapeCoupon(rows[0])
}

export const deleteCoupon = async (id) => {
  const { rows } = await query(
    `DELETE FROM coupons WHERE id = $1 RETURNING ${COLUMNS}`,
    [id],
  )
  return shapeCoupon(rows[0])
}

export const incrementCouponUsage = async (id) => {
  await query(
    'UPDATE coupons SET used_count = used_count + 1, updated_at = now() WHERE id = $1',
    [id],
  )
}

export const incrementCouponUsageByCode = async (code) => {
  await query(
    'UPDATE coupons SET used_count = used_count + 1, updated_at = now() WHERE code = $1',
    [String(code).toUpperCase()],
  )
}
