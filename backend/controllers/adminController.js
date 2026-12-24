import { query } from '../config/db.js'
import { recentOrders } from '../repositories/orders.js'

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
