import {
  listCategories,
  findCategoryBySlug,
  findCategoryById,
  createCategory as insertCategory,
  updateCategory as updateCategoryRow,
  deleteCategory as deleteCategoryRow,
} from '../repositories/categories.js'

export const getCategories = async (req, res) => {
  const categories = await listCategories()
  res.json(categories)
}

export const createCategory = async (req, res) => {
  const { name, image } = req.body
  const slug = name.toLowerCase().replace(/ & /g, '-').replace(/\s+/g, '-')

  const existing = await findCategoryBySlug(slug)
  if (existing) {
    return res.status(400).json({ message: 'Category already exists' })
  }

  const category = await insertCategory({ name, slug, image })
  res.status(201).json(category)
}

export const updateCategory = async (req, res) => {
  const { name, image } = req.body
  const update = {}
  if (name) {
    update.name = name
    update.slug = name.toLowerCase().replace(/ & /g, '-').replace(/\s+/g, '-')
  }
  if (image) update.image = image

  const existing = await findCategoryById(req.params.id)
  if (!existing) {
    return res.status(404).json({ message: 'Category not found' })
  }

  const category = await updateCategoryRow(req.params.id, update)
  res.json(category)
}

export const deleteCategory = async (req, res) => {
  const category = await deleteCategoryRow(req.params.id)
  if (!category) {
    return res.status(404).json({ message: 'Category not found' })
  }
  res.json({ message: 'Category deleted' })
}
