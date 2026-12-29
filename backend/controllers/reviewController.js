import crypto from 'node:crypto'
import { query } from '../config/db.js'
import { findUserById } from '../repositories/users.js'
import { findProductById } from '../repositories/products.js'

export const getProductReviews = async (req, res) => {
  const { id } = req.params
  const { rows } = await query(
    `SELECT id, product_id, user_id, user_name, rating, comment, created_at, updated_at
     FROM product_reviews
     WHERE product_id = $1
     ORDER BY created_at DESC`,
    [id],
  )
  res.json(
    rows.map((r) => ({
      id: r.id,
      productId: r.product_id,
      userId: r.user_id,
      userName: r.user_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  )
}

export const upsertProductReview = async (req, res) => {
  const { id: productId } = req.params
  const rating = Number(req.body?.rating)
  const comment = String(req.body?.comment || '').trim().slice(0, 1000)

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be an integer between 1 and 5' })
  }

  const product = await findProductById(productId)
  if (!product) {
    return res.status(404).json({ message: 'Product not found' })
  }

  const user = await findUserById(req.user.id)
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' })
  }

  const reviewId = crypto.randomBytes(12).toString('hex')
  const { rows } = await query(
    `INSERT INTO product_reviews (id, product_id, user_id, user_name, rating, comment)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (product_id, user_id) DO UPDATE SET
       user_name = EXCLUDED.user_name,
       rating = EXCLUDED.rating,
       comment = EXCLUDED.comment,
       updated_at = now()
     RETURNING id, product_id, user_id, user_name, rating, comment, created_at, updated_at`,
    [reviewId, productId, user.id, user.name, rating, comment],
  )

  const stats = await query(
    `SELECT ROUND(AVG(rating)::numeric, 2)::float AS avg_rating, COUNT(*)::int AS cnt
     FROM product_reviews
     WHERE product_id = $1`,
    [productId],
  )
  const avgRating = stats.rows[0]?.avg_rating ?? rating
  const numReviews = stats.rows[0]?.cnt ?? 1

  await query(
    'UPDATE products SET rating = $1, num_reviews = $2, updated_at = now() WHERE id = $3',
    [avgRating, numReviews, productId],
  )

  const r = rows[0]
  res.status(201).json({
    review: {
      id: r.id,
      productId: r.product_id,
      userId: r.user_id,
      userName: r.user_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    },
    rating: avgRating,
    numReviews,
  })
}
