import { query } from '../config/db.js'
import { newId, buildSet, asArray, parseJson } from './helpers.js'

const COLUMNS =
  'id, name, price, description, category, stock, original_price, image, images, rating, num_reviews, tags, warranty_value, warranty_unit, created_at, updated_at'

export const shapeProduct = (row) => {
  if (!row) return null
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    price: Number(row.price),
    description: row.description,
    category: row.category,
    stock: row.stock,
    originalPrice: row.original_price == null ? null : Number(row.original_price),
    image: row.image,
    images: asArray(row.images),
    rating: Number(row.rating),
    numReviews: row.num_reviews,
    tags: asArray(row.tags),
    warrantyValue: Number(row.warranty_value ?? 0),
    warrantyUnit: row.warranty_unit || 'none',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const createProduct = async (data, { q = null } = {}) => {
  const run = q || query
  const {
    id = newId(),
    name,
    price,
    description,
    category,
    stock = 0,
    originalPrice = null,
    image,
    images = [],
    rating = 0,
    numReviews = 0,
    tags = [],
    warrantyValue = 0,
    warrantyUnit = 'none',
  } = data
  const normalizedUnit = ['weeks', 'months'].includes(warrantyUnit) && Number(warrantyValue) > 0
    ? warrantyUnit
    : 'none'
  const normalizedValue = normalizedUnit === 'none' ? 0 : Math.max(0, Math.floor(Number(warrantyValue) || 0))
  const { rows } = await run(
    `INSERT INTO products
       (id, name, price, description, category, stock, original_price, image, images, rating, num_reviews, tags, warranty_value, warranty_unit)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12::jsonb, $13, $14)
     RETURNING ${COLUMNS}`,
    [
      id,
      name,
      Number(price),
      description,
      String(category).toLowerCase(),
      Number(stock),
      originalPrice == null || originalPrice === '' ? null : Number(originalPrice),
      image,
      JSON.stringify(images || []),
      Number(rating || 0),
      Number(numReviews || 0),
      JSON.stringify(tags || []),
      normalizedValue,
      normalizedUnit,
    ],
  )
  return shapeProduct(rows[0])
}

export const findProductById = async (id, { q = null, forUpdate = false } = {}) => {
  const run = q || query
  const { rows } = await run(
    `SELECT ${COLUMNS} FROM products WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`,
    [id],
  )
  return shapeProduct(rows[0])
}

export const findProductsByIds = async (ids, { q = null, forUpdate = false } = {}) => {
  if (!Array.isArray(ids) || !ids.length) return []
  const run = q || query
  const { rows } = await run(
    `SELECT ${COLUMNS} FROM products WHERE id = ANY($1::text[])${forUpdate ? ' FOR UPDATE' : ''}`,
    [ids],
  )
  return rows.map(shapeProduct)
}

export const updateProduct = async (id, patch) => {
  const map = {
    name: 'name',
    price: 'price',
    description: 'description',
    category: 'category',
    stock: 'stock',
    originalPrice: 'original_price',
    image: 'image',
    images: 'images',
    rating: 'rating',
    numReviews: 'num_reviews',
    tags: 'tags',
    warrantyValue: 'warranty_value',
    warrantyUnit: 'warranty_unit',
  }
  const updates = {}
  for (const [key, column] of Object.entries(map)) {
    if (patch[key] === undefined) continue
    if (key === 'images' || key === 'tags') updates[column] = JSON.stringify(patch[key] || [])
    else if (key === 'category') updates[column] = String(patch[key]).toLowerCase()
    else if (key === 'originalPrice') updates[column] = patch[key] === null || patch[key] === '' ? null : Number(patch[key])
    else if (key === 'warrantyUnit') updates[column] = ['weeks', 'months'].includes(patch[key]) ? patch[key] : 'none'
    else if (key === 'warrantyValue') updates[column] = Math.max(0, Math.floor(Number(patch[key]) || 0))
    else if (['price', 'stock', 'rating', 'numReviews'].includes(key)) updates[column] = Number(patch[key])
    else updates[column] = patch[key]
  }
  if (updates.warranty_unit === 'none' || updates.warranty_value === 0) {
    if (patch.warrantyUnit === 'none' || patch.warrantyValue === 0 || patch.warrantyValue === '0') {
      updates.warranty_unit = 'none'
      updates.warranty_value = 0
    }
  }

  const params = []
  const clauses = buildSet(updates, params)
  if (!clauses.length) return findProductById(id)
  params.push(id)
  /* JSONB columns need an explicit cast; rebuild their clauses. */
  const castClauses = clauses.map((clause) => {
    if (/^images = /.test(clause) || /^tags = /.test(clause)) return `${clause}::jsonb`
    return clause
  })
  const { rows } = await query(
    `UPDATE products SET ${castClauses.join(', ')}, updated_at = now()
     WHERE id = $${params.length} RETURNING ${COLUMNS}`,
    params,
  )
  return shapeProduct(rows[0])
}

export const deleteProduct = async (id) => {
  const { rows } = await query(
    `DELETE FROM products WHERE id = $1 RETURNING ${COLUMNS}`,
    [id],
  )
  return shapeProduct(rows[0])
}

export const countProducts = async () => {
  const { rows } = await query('SELECT COUNT(*)::int AS count FROM products')
  return rows[0].count
}

export const listAllProducts = async ({ q = null } = {}) => {
  const run = q || query
  const { rows } = await run(`SELECT ${COLUMNS} FROM products ORDER BY created_at DESC, name ASC`)
  return rows.map(shapeProduct)
}

export const setProductStock = async (id, stock, { q = null } = {}) => {
  const run = q || query
  await run('UPDATE products SET stock = $1, updated_at = now() WHERE id = $2', [
    stock,
    id,
  ])
}

const SORT_MAP = {
  price: 'price ASC',
  '-price': 'price DESC',
  name: 'name ASC',
  '-name': 'name DESC',
  createdAt: 'created_at ASC',
  '-createdAt': 'created_at DESC',
  rating: 'rating DESC',
  '-rating': 'rating ASC',
}

const SEARCH_VECTOR =
  "to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(category, '') || ' ' || coalesce(tags::text, ''))"

export const listProducts = async ({
  search,
  category,
  minPrice,
  maxPrice,
  sort,
  deals,
  page = 1,
  limit = 12,
} = {}) => {
  const params = []
  const where = []

  if (deals === 'true' || deals === true) {
    where.push('original_price IS NOT NULL AND original_price > 0')
  }

  let searchParam = null
  if (search) {
    params.push(String(search))
    searchParam = params.length
    where.push(
      `${SEARCH_VECTOR} @@ websearch_to_tsquery('simple', $${searchParam})`,
    )
  }

  if (category) {
    params.push(String(category).toLowerCase())
    where.push(`category = $${params.length}`)
  }

  if (minPrice !== undefined && minPrice !== null && minPrice !== '') {
    const n = Number(minPrice)
    if (Number.isFinite(n)) {
      params.push(n)
      where.push(`price >= $${params.length}`)
    }
  }
  if (maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
    const n = Number(maxPrice)
    if (Number.isFinite(n)) {
      params.push(n)
      where.push(`price <= $${params.length}`)
    }
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

  let orderSql
  const secondary = SORT_MAP[sort] || 'created_at DESC'
  if (search) {
    orderSql = `ORDER BY ts_rank(${SEARCH_VECTOR}, websearch_to_tsquery('simple', $${searchParam})) DESC, ${secondary}`
  } else {
    orderSql = `ORDER BY ${secondary}`
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1)
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12))
  const offset = (pageNum - 1) * limitNum

  const countParams = [...params]
  const listParams = [...params, limitNum, offset]

  const [countResult, listResult] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM products ${whereSql}`, countParams),
    query(
      `SELECT ${COLUMNS} FROM products ${whereSql} ${orderSql}
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams,
    ),
  ])

  return {
    products: listResult.rows.map(shapeProduct),
    total: countResult.rows[0].total,
    pageNum,
    limitNum,
  }
}

export const getRecommendations = async (product) => {
  const low = Math.max(0, product.price - product.price * 0.5)
  const high = product.price + product.price * 0.5
  const tags = Array.isArray(product.tags) ? product.tags : []
  const { rows } = await query(
    `SELECT ${COLUMNS},
       (CASE WHEN lower(category) = lower($2) THEN 3 ELSE 0 END)
       + (CASE WHEN tags ?| $3::text[] THEN 2 ELSE 0 END)
       + (CASE WHEN price BETWEEN $4 AND $5 THEN 1 ELSE 0 END) AS relevance
     FROM products
     WHERE id <> $1
       AND (
         lower(category) = lower($2)
         OR tags ?| $3::text[]
         OR price BETWEEN $4 AND $5
       )
     ORDER BY relevance DESC, rating DESC
     LIMIT 4`,
    [product.id, product.category, tags, low, high],
  )
  return rows.map(shapeProduct)
}
