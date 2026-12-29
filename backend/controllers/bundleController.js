import { query } from '../config/db.js'

const BUNDLE_DISCOUNT_RATE = 0.05 // 5% off bundles of 2+ items

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'and', 'or', 'with', 'to', 'of', 'in', 'on', 'under',
  'below', 'less', 'than', 'rs', 'pkr', 'budget', 'bundle', 'kit', 'set', 'pack',
  'need', 'want', 'me', 'my', 'i', 'some', 'good', 'best', 'buy', 'gift', 'setup',
])

const SYNONYMS = {
  office: ['desk', 'lamp', 'keyboard', 'code', 'focus', 'work', 'study', 'book'],
  wfh: ['desk', 'lamp', 'keyboard', 'headphones', 'coffee', 'work', 'focus'],
  work: ['desk', 'lamp', 'keyboard', 'headphones', 'coffee', 'focus', 'book'],
  study: ['lamp', 'book', 'code', 'focus', 'headphones', 'coffee'],
  coffee: ['coffee', 'pour', 'ceramic', 'bottle', 'candle', 'lamp'],
  fitness: ['yoga', 'mat', 'dumbbell', 'watch', 'water', 'bottle', 'sports'],
  gym: ['dumbbell', 'yoga', 'mat', 'bottle', 'watch', 'sports'],
  workout: ['dumbbell', 'yoga', 'mat', 'bottle', 'watch', 'sports'],
  skincare: ['serum', 'oil', 'beauty', 'rosehip', 'hyaluronic', 'lipstick'],
  beauty: ['serum', 'oil', 'lipstick', 'candle', 'beauty'],
  music: ['headphones', 'speaker', 'bluetooth', 'wireless', 'audio'],
  audio: ['headphones', 'speaker', 'bluetooth', 'wireless'],
  travel: ['watch', 'sunglasses', 'bottle', 'speaker', 'headphones', 'sneakers'],
  fashion: ['shirt', 'watch', 'sneakers', 'sunglasses', 'fashion'],
  coding: ['code', 'keyboard', 'lamp', 'headphones', 'coffee', 'design'],
  developer: ['code', 'keyboard', 'lamp', 'headphones', 'coffee', 'design'],
}

const tokenize = (text) => {
  const raw = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
  const expanded = new Set(raw)
  for (const t of raw) {
    if (SYNONYMS[t]) {
      for (const s of SYNONYMS[t]) expanded.add(s)
    }
  }
  return [...expanded]
}

/**
 * POST /api/ai/bundle
 * Goal-based shopping: selects real in-stock products from Neon Postgres
 * that best match a user's natural-language goal while staying strictly
 * within their stated budget, applying a 5% bundle discount for 2+ items.
 */
export const buildSmartBundle = async (req, res) => {
  const goal = String(req.body?.goal || '').trim()
  const budget = Number(req.body?.budget)

  if (!goal || goal.length < 3) {
    return res.status(400).json({ message: 'Please describe your shopping goal (e.g. "WFH desk setup")' })
  }
  if (!Number.isFinite(budget) || budget < 10) {
    return res.status(400).json({ message: 'Please enter a valid budget of at least Rs 10' })
  }

  const { rows } = await query(
    `SELECT id, name, price::float AS price, description, category, stock,
            original_price::float AS "originalPrice", image, rating::float AS rating
     FROM products
     WHERE stock > 0
     ORDER BY rating DESC, created_at DESC`,
  )

  const keywords = tokenize(goal)
  const scored = rows
    .map((p) => {
      const haystack = `${p.name} ${p.description} ${p.category}`.toLowerCase()
      let score = 0
      for (const kw of keywords) {
        if (p.name.toLowerCase().includes(kw)) score += 4
        else if (p.category.toLowerCase().includes(kw)) score += 3
        else if (haystack.includes(kw)) score += 1.5
      }
      // Small rating boost so high-rated items win ties
      score += (p.rating || 0) * 0.25
      return { ...p, score }
    })
    .filter((p) => p.price <= budget * (1 + BUNDLE_DISCOUNT_RATE))
    .sort((a, b) => b.score - a.score)

  const selected = []
  const usedCategories = new Set()
  let subtotal = 0

  // Pass 1: prefer top-scoring relevant items across distinct categories
  for (const p of scored) {
    if (selected.length >= 4) break
    if (p.score < 2 && selected.length > 0) continue
    const nextSubtotal = subtotal + p.price
    const nextDiscount = selected.length + 1 >= 2 ? nextSubtotal * BUNDLE_DISCOUNT_RATE : 0
    if (nextSubtotal - nextDiscount <= budget) {
      if (usedCategories.has(p.category) && selected.length < 3) continue
      selected.push(p)
      usedCategories.add(p.category)
      subtotal = nextSubtotal
    }
  }

  // Pass 2: fill remaining budget with best remaining relevant items
  if (selected.length < 3) {
    for (const p of scored) {
      if (selected.length >= 4) break
      if (selected.some((s) => s.id === p.id)) continue
      const nextSubtotal = subtotal + p.price
      const nextDiscount = selected.length + 1 >= 2 ? nextSubtotal * BUNDLE_DISCOUNT_RATE : 0
      if (nextSubtotal - nextDiscount <= budget) {
        selected.push(p)
        subtotal = nextSubtotal
      }
    }
  }

  const discount = selected.length >= 2 ? Number((subtotal * BUNDLE_DISCOUNT_RATE).toFixed(2)) : 0
  const total = Number((subtotal - discount).toFixed(2))
  const remaining = Number(Math.max(0, budget - total).toFixed(2))

  res.json({
    goal,
    budget,
    discountRate: selected.length >= 2 ? BUNDLE_DISCOUNT_RATE : 0,
    items: selected.map(({ score, ...rest }) => rest),
    subtotal: Number(subtotal.toFixed(2)),
    discount,
    total,
    remaining,
    rationale: selected.length
      ? `Selected ${selected.length} in-stock product${selected.length === 1 ? '' : 's'} matched to "${goal}" within your Rs ${budget.toFixed(2)} budget${discount > 0 ? ' (includes 5% bundle savings).' : '.'}`
      : `No in-stock products fit under Rs ${budget.toFixed(2)}. Try raising your budget.`,
  })
}
