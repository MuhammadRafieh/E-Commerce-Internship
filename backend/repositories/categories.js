import { query } from '../config/db.js'
import { newId } from './helpers.js'

const COLUMNS = 'id, name, slug, image, created_at, updated_at'

export const shapeCategory = (row) => {
  if (!row) return null
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    slug: row.slug,
    image: row.image,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const listCategories = async () => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM categories ORDER BY name ASC`)
  return rows.map(shapeCategory)
}

export const findCategoryBySlug = async (slug) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM categories WHERE slug = $1`, [slug])
  return shapeCategory(rows[0])
}

export const findCategoryById = async (id) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM categories WHERE id = $1`, [id])
  return shapeCategory(rows[0])
}

export const createCategory = async ({ id = newId(), name, slug, image }) => {
  const { rows } = await query(
    `INSERT INTO categories (id, name, slug, image)
     VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [id, name, slug, image],
  )
  return shapeCategory(rows[0])
}

export const updateCategory = async (id, { name, slug, image }) => {
  const params = []
  const sets = []
  if (name !== undefined) {
    params.push(name)
    sets.push(`name = $${params.length}`)
  }
  if (slug !== undefined) {
    params.push(slug)
    sets.push(`slug = $${params.length}`)
  }
  if (image !== undefined) {
    params.push(image)
    sets.push(`image = $${params.length}`)
  }
  if (!sets.length) return findCategoryById(id)
  params.push(id)
  const { rows } = await query(
    `UPDATE categories SET ${sets.join(', ')}, updated_at = now()
     WHERE id = $${params.length} RETURNING ${COLUMNS}`,
    params,
  )
  return shapeCategory(rows[0])
}

export const deleteCategory = async (id) => {
  const { rows } = await query(
    `DELETE FROM categories WHERE id = $1 RETURNING ${COLUMNS}`,
    [id],
  )
  return shapeCategory(rows[0])
}

export const countCategories = async () => {
  const { rows } = await query('SELECT COUNT(*)::int AS count FROM categories')
  return rows[0].count
}
