import crypto from 'node:crypto'
import { query } from '../config/db.js'
import { recentOrders } from '../repositories/orders.js'
import {
  createUser,
  findUserByEmail,
  findUserById,
  hashPassword,
  toPublicUser,
} from '../repositories/users.js'
import { sendAdminApprovalEmail } from '../utils/sendEmail.js'

const PRIMARY_ADMIN_EMAIL = (
  process.env.PRIMARY_ADMIN_EMAIL || 'rafieh123456@gmail.com'
).toLowerCase()

const isPrimaryAdminRequest = async (req) => {
  const actor = await findUserById(req.user.id)
  return {
    actor,
    isPrimary: Boolean(actor && actor.email.toLowerCase() === PRIMARY_ADMIN_EMAIL),
  }
}

function dateRange(daysAgo) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(0, 0, 0, 0)
  return d
}

const KPI_SQL = `
  SELECT
    COALESCE(SUM(o.total_price), 0)::float AS revenue,
    COUNT(*)::int AS orders,
    COALESCE(SUM((
      SELECT COALESCE(SUM((it->>'quantity')::int), 0)
      FROM jsonb_array_elements(o.items) it
    )), 0)::int AS items,
    COALESCE(AVG(o.total_price), 0)::float AS aov
  FROM orders o
  WHERE o.is_paid = true AND o.paid_at >= $1 AND o.paid_at <= $2
`

export const getSalesAnalytics = async (req, res) => {
  const now = new Date()
  now.setHours(23, 59, 59, 999)
  const start30 = dateRange(30)
  const start60 = dateRange(60)

  const [currentKpi, previousKpi] = await Promise.all([
    query(KPI_SQL, [start30, now]).then((r) => r.rows[0]),
    query(
      `SELECT
         COALESCE(SUM(o.total_price), 0)::float AS revenue,
         COUNT(*)::int AS orders,
         COALESCE(SUM((
           SELECT COALESCE(SUM((it->>'quantity')::int), 0)
           FROM jsonb_array_elements(o.items) it
         )), 0)::int AS items,
         COALESCE(AVG(o.total_price), 0)::float AS aov
       FROM orders o
       WHERE o.is_paid = true AND o.paid_at >= $1 AND o.paid_at < $2`,
      [start60, start30],
    ).then((r) => r.rows[0]),
  ])

  const calcGrowth = (cur, prev) => {
    if (!prev || prev === 0) return 0
    return Number((((cur - prev) / prev) * 100).toFixed(1))
  }

  const kpi = {
    totalRevenue: currentKpi?.revenue ?? 0,
    totalOrders: currentKpi?.orders ?? 0,
    totalItemsSold: currentKpi?.items ?? 0,
    avgOrderValue: currentKpi?.aov ?? 0,
    revenueGrowth: calcGrowth(currentKpi?.revenue ?? 0, previousKpi?.revenue ?? 0),
    ordersGrowth: calcGrowth(currentKpi?.orders ?? 0, previousKpi?.orders ?? 0),
    itemsGrowth: calcGrowth(currentKpi?.items ?? 0, previousKpi?.items ?? 0),
    aovGrowth: calcGrowth(currentKpi?.aov ?? 0, previousKpi?.aov ?? 0),
  }

  const [revenueTrend, categoryPerformance, topProducts, recent] = await Promise.all([
    query(
      `SELECT to_char(paid_at, 'YYYY-MM-DD') AS _id,
              SUM(total_price)::float AS revenue,
              COUNT(*)::int AS orders
       FROM orders
       WHERE is_paid = true AND paid_at >= $1 AND paid_at <= $2
       GROUP BY 1
       ORDER BY 1 ASC`,
      [start30, now],
    ).then((r) => r.rows),
    query(
      `SELECT lower(coalesce(p.category, 'unknown')) AS _id,
              SUM((it->>'price')::numeric * (it->>'quantity')::numeric)::float AS revenue,
              SUM((it->>'quantity')::numeric)::int AS quantity
       FROM orders o
       CROSS JOIN LATERAL jsonb_array_elements(o.items) it
       LEFT JOIN products p ON p.id = it->>'product'
       WHERE o.is_paid = true
       GROUP BY 1
       ORDER BY revenue DESC`,
    ).then((r) => r.rows),
    query(
      `SELECT it->>'product' AS _id,
              (array_agg(COALESCE(it->>'name', p.name)))[1] AS name,
              (array_agg(COALESCE(it->>'image', p.image)))[1] AS image,
              SUM((it->>'price')::numeric * (it->>'quantity')::numeric)::float AS revenue,
              SUM((it->>'quantity')::numeric)::int AS quantity
       FROM orders o
       CROSS JOIN LATERAL jsonb_array_elements(o.items) it
       LEFT JOIN products p ON p.id = it->>'product'
       WHERE o.is_paid = true
       GROUP BY 1
       ORDER BY revenue DESC
       LIMIT 5`,
    ).then((r) => r.rows),
    recentOrders(50),
  ])

  res.json({
    kpi,
    revenueTrend,
    categoryPerformance,
    topProducts,
    recentOrders: recent,
  })
}

export const listUsers = async (_req, res) => {
  const { rows } = await query(
    `SELECT id, name, email, role, created_at, updated_at
     FROM users
     ORDER BY (role = 'admin') DESC, created_at DESC`,
  )
  res.json(
    rows.map((r) => ({
      _id: r.id,
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  )
}

export const createAdmin = async (req, res) => {
  const { name, email, password } = req.body || {}
  const cleanName = String(name || '').trim()
  const cleanEmail = String(email || '').trim().toLowerCase()

  if (!cleanName || !cleanEmail || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' })
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' })
  }

  const existing = await findUserByEmail(cleanEmail)
  if (existing) {
    return res.status(400).json({ message: 'Email already in use' })
  }

  const { actor, isPrimary } = await isPrimaryAdminRequest(req)

  if (!isPrimary) {
    const reqId = crypto.randomBytes(12).toString('hex')
    const passwordHash = await hashPassword(String(password))
    const { rows } = await query(
      `INSERT INTO admin_approval_requests
         (id, request_type, name, email, password_hash, requested_by_id, requested_by_email, status)
       VALUES ($1, 'create_admin', $2, $3, $4, $5, $6, 'pending')
       RETURNING id, request_type, target_user_id, name, email, requested_by_email, status, created_at`,
      [reqId, cleanName, cleanEmail, passwordHash, actor?.id || null, actor?.email || null],
    )

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
    await sendAdminApprovalEmail({
      to: PRIMARY_ADMIN_EMAIL,
      requesterEmail: actor?.email || 'admin',
      targetName: cleanName,
      targetEmail: cleanEmail,
      requestType: 'create_admin',
      approvalUrl: `${clientUrl}/admin/users`,
    })

    return res.status(202).json({
      status: 'pending_approval',
      message: `Approval request sent to the primary admin (${PRIMARY_ADMIN_EMAIL}).`,
      request: rows[0],
    })
  }

  const user = await createUser({
    name: cleanName,
    email: cleanEmail,
    password: String(password),
    role: 'admin',
  })
  res.status(201).json({ status: 'created', user: toPublicUser(user) })
}

export const updateUserRole = async (req, res) => {
  const { id } = req.params
  const { role } = req.body || {}

  if (role !== 'admin' && role !== 'user') {
    return res.status(400).json({ message: "Role must be 'admin' or 'user'" })
  }

  const target = await findUserById(id)
  if (!target) {
    return res.status(404).json({ message: 'User not found' })
  }

  if (target.id === req.user.id && role !== 'admin') {
    return res.status(400).json({ message: 'You cannot remove your own admin access' })
  }

  const { actor, isPrimary } = await isPrimaryAdminRequest(req)

  if (target.email.toLowerCase() === PRIMARY_ADMIN_EMAIL && role !== 'admin') {
    return res.status(403).json({ message: 'The primary admin account cannot be demoted' })
  }

  if (role === 'admin' && !isPrimary) {
    const reqId = crypto.randomBytes(12).toString('hex')
    const { rows } = await query(
      `INSERT INTO admin_approval_requests
         (id, request_type, target_user_id, name, email, requested_by_id, requested_by_email, status)
       VALUES ($1, 'promote_user', $2, $3, $4, $5, $6, 'pending')
       RETURNING id, request_type, target_user_id, name, email, requested_by_email, status, created_at`,
      [reqId, target.id, target.name, target.email, actor?.id || null, actor?.email || null],
    )

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
    await sendAdminApprovalEmail({
      to: PRIMARY_ADMIN_EMAIL,
      requesterEmail: actor?.email || 'admin',
      targetName: target.name,
      targetEmail: target.email,
      requestType: 'promote_user',
      approvalUrl: `${clientUrl}/admin/users`,
    })

    return res.status(202).json({
      status: 'pending_approval',
      message: `Promotion request sent to the primary admin (${PRIMARY_ADMIN_EMAIL}).`,
      request: rows[0],
    })
  }

  const { rows } = await query(
    `UPDATE users SET role = $1, updated_at = now()
     WHERE id = $2
     RETURNING id, name, email, role, created_at, updated_at`,
    [role, id],
  )
  const r = rows[0]
  res.json({
    status: 'updated',
    user: {
      _id: r.id,
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    },
  })
}

export const listAdminApprovals = async (req, res) => {
  const { isPrimary } = await isPrimaryAdminRequest(req)
  const { rows } = await query(
    `SELECT id, request_type, target_user_id, name, email, requested_by_email, status, created_at
     FROM admin_approval_requests
     WHERE status = 'pending'
     ORDER BY created_at DESC`,
  )
  res.json({
    primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
    isPrimaryAdmin: isPrimary,
    approvals: rows,
  })
}

export const approveAdminRequest = async (req, res) => {
  const { actor, isPrimary } = await isPrimaryAdminRequest(req)
  if (!isPrimary) {
    return res.status(403).json({
      message: `Only the primary admin (${PRIMARY_ADMIN_EMAIL}) can approve admin requests.`,
    })
  }

  const { id } = req.params
  const { rows } = await query(
    'SELECT * FROM admin_approval_requests WHERE id = $1 AND status = $2',
    [id, 'pending'],
  )
  const request = rows[0]
  if (!request) {
    return res.status(404).json({ message: 'Pending approval request not found' })
  }

  let resultUser = null
  if (request.request_type === 'promote_user' && request.target_user_id) {
    const updated = await query(
      `UPDATE users SET role = 'admin', updated_at = now()
       WHERE id = $1
       RETURNING id, name, email, role, created_at, updated_at`,
      [request.target_user_id],
    )
    if (updated.rows[0]) {
      const r = updated.rows[0]
      resultUser = { _id: r.id, id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at, updatedAt: r.updated_at }
    }
  } else {
    const exists = await findUserByEmail(request.email)
    if (exists) {
      const updated = await query(
        `UPDATE users SET role = 'admin', updated_at = now()
         WHERE id = $1
         RETURNING id, name, email, role, created_at, updated_at`,
        [exists.id],
      )
      const r = updated.rows[0]
      resultUser = { _id: r.id, id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at, updatedAt: r.updated_at }
    } else {
      const newId = crypto.randomBytes(12).toString('hex')
      const inserted = await query(
        `INSERT INTO users (id, name, email, password, role, token_version)
         VALUES ($1, $2, $3, $4, 'admin', 0)
         RETURNING id, name, email, role, created_at, updated_at`,
        [newId, request.name, request.email, request.password_hash],
      )
      const r = inserted.rows[0]
      resultUser = { _id: r.id, id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at, updatedAt: r.updated_at }
    }
  }

  await query(
    `UPDATE admin_approval_requests
     SET status = 'approved', resolved_at = now(), resolved_by_id = $1
     WHERE id = $2`,
    [actor.id, id],
  )

  res.json({ message: 'Admin request approved', user: resultUser })
}

export const rejectAdminRequest = async (req, res) => {
  const { actor, isPrimary } = await isPrimaryAdminRequest(req)
  if (!isPrimary) {
    return res.status(403).json({
      message: `Only the primary admin (${PRIMARY_ADMIN_EMAIL}) can reject admin requests.`,
    })
  }

  const { id } = req.params
  const { rowCount } = await query(
    `UPDATE admin_approval_requests
     SET status = 'rejected', resolved_at = now(), resolved_by_id = $1
     WHERE id = $2 AND status = 'pending'`,
    [actor.id, id],
  )
  if (!rowCount) {
    return res.status(404).json({ message: 'Pending approval request not found' })
  }

  res.json({ message: 'Admin request rejected' })
}
