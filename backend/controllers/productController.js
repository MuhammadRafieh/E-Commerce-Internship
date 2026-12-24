import {
  listProducts,
  findProductById,
  getRecommendations as findRecommendations,
  createProduct as insertProduct,
  updateProduct as updateProductRow,
  deleteProduct as deleteProductRow,
} from '../repositories/products.js'
import { invalidateProductCache } from '../middleware/cacheMiddleware.js'

/* ---- GET /api/products (with full-text search + Redis caching via middleware) ---- */
export const getProducts = async (req, res) => {
  const { search, category, minPrice, maxPrice, sort, deals, page = 1, limit = 12 } = req.query

  const result = await listProducts({
    search,
    category,
    minPrice,
    maxPrice,
    sort,
    deals,
    page,
    limit,
  })

  res.json({
    products: result.products,
    page: result.pageNum,
    limit: result.limitNum,
    total: result.total,
    totalPages: Math.ceil(result.total / result.limitNum),
  })
}

/* ---- GET /api/products/:id ---- */
export const getProductById = async (req, res) => {
  const product = await findProductById(req.params.id)
  if (!product) {
    return res.status(404).json({ message: 'Product not found' })
  }
  res.json(product)
}

/* ---- GET /api/products/:id/recommendations ---- */
export const getRecommendations = async (req, res) => {
  const product = await findProductById(req.params.id)
  if (!product) {
    return res.status(404).json({ message: 'Product not found' })
  }

  const recommendations = await findRecommendations(product)
  res.json(recommendations)
}

/* ---- POST /api/products (admin only) ---- */
export const createProduct = async (req, res) => {
  const { name, price, originalPrice, description, category, stock, image, images, rating, numReviews, tags } = req.body

  const product = await insertProduct({
    name,
    price,
    originalPrice,
    description,
    category,
    stock,
    image,
    images: images?.length ? images : [image],
    rating,
    numReviews,
    tags,
  })

  await invalidateProductCache()

  res.status(201).json(product)
}

/* ---- PUT /api/products/:id (admin only) ---- */
export const updateProduct = async (req, res) => {
  const product = await updateProductRow(req.params.id, req.body)

  if (!product) {
    return res.status(404).json({ message: 'Product not found' })
  }

  await invalidateProductCache()

  res.json(product)
}

/* ---- DELETE /api/products/:id (admin only) ---- */
export const deleteProduct = async (req, res) => {
  const product = await deleteProductRow(req.params.id)

  if (!product) {
    return res.status(404).json({ message: 'Product not found' })
  }

  await invalidateProductCache()

  res.json({ message: 'Product removed' })
}
