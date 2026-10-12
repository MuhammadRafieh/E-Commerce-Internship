import Product from '../../models/Product.js'
import Category from '../../models/Category.js'
import { CatalogIndex } from './bm25.js'
import { understand } from './understand.js'
import {
  describeResults,
  noResults,
  clarify,
  describeCatalogue,
  describeRefinement,
  capabilities,
  categoryLabel,
} from './respond.js'
import { splitWords, stem } from './text.js'
import { classifyScope, declineReply, isPolicyQuestion, isSocial, socialReply } from './scope.js'
import { policyReply } from './respond.js'

/** Length of the common prefix of two strings. */
const sharedPrefix = (a, b) => {
  let i = 0
  const n = Math.min(a.length, b.length)
  while (i < n && a[i] === b[i]) i++
  return i
}

const RESULT_LIMIT = 6

/* How many ranked products the LLM selection mode is offered. Wider than
   RESULT_LIMIT on purpose: if the pool is exactly the result set, asking the
   model to "choose" is a formality with one possible answer. */
const POOL_LIMIT = 12

/* Indexes are rebuilt lazily: a catalogue change should be picked up without
   a restart, but not at the cost of rebuilding on every message. The index is
   cached alongside the products because building it is O(documents x terms) —
   trivial for 11 products, wasteful for thousands. */
let cache = { products: null, index: null, at: 0 }
const TTL_MS = 30_000

const loadCatalogue = async () => {
  if (cache.products && Date.now() - cache.at < TTL_MS) return cache.products
  const products = await Product.find({}).lean()
  cache = { products, index: new CatalogIndex(products), at: Date.now() }
  return products
}

const invalidate = () => {
  cache = { products: null, index: null, at: 0 }
}

/**
 * The whole catalogue, shaped for the model.
 *
 * Used by API mode, where the model answers from the full inventory rather than
 * from a locally ranked subset. Reuses the same 30-second cache as BM25, so
 * switching modes does not add a query per message, and a product added
 * through the admin panel still appears within one TTL window.
 */
export const getCatalogueForModel = async () => {
  const all = await loadCatalogue()
  return {
    products: all.map(shape),
    categories: [...new Set(all.map((p) => p.category).filter(Boolean))],
  }
}

/** Introspection for the health endpoint. */
export const getStats = () => ({
  products: cache.products ? cache.products.length : null,
  indexed: Boolean(cache.index),
  vocabulary: cache.index ? cache.index.vocabulary().size : 0,
})

/** Build the Mongo filter implied by a understood query. */
const buildFilter = (u) => {
  const filter = {}

  if (u.category) filter.category = u.category

  if (u.price) {
    filter.price = { $gte: u.price.min, $lte: u.price.max }
  } else {
    if (u.minPrice != null || u.maxPrice != null) {
      filter.price = {}
      if (u.minPrice != null) filter.price.$gte = u.minPrice
      if (u.maxPrice != null) filter.price.$lte = u.maxPrice
    }
  }

  if (u.dealsOnly) filter.originalPrice = { $exists: true, $ne: null }
  if (u.inStockOnly) filter.stock = { $gt: 0 }

  return filter
}

/**
 * Apply attribute filters.
 *
 * Matching is done per token with a shared-prefix comparison rather than a
 * plain substring test, because a shopper's words and the product's wording
 * routinely differ by a hyphen or a suffix: asking for "noise cancelling" must
 * match "Noise-Cancelling" in the title and "noise cancellation" in the
 * description. A substring test fails both.
 */
const matchesAttributes = (product, attributes) => {
  const text = [product.name, product.description, (product.tags || []).join(' '), product.category]
    .filter(Boolean)
    .join(' ')

  const productTokens = new Set(splitWords(text).map(stem))

  return Object.values(attributes).every((value) => {
    const wanted = splitWords(value).filter((w) => w.length > 1)
    if (!wanted.length) return true

    return wanted.every((w) => {
      const target = stem(w)
      if (productTokens.has(target)) return true
      /* Allow morphological variants: "cancelling" vs "cancellation". */
      for (const token of productTokens) {
        if (Math.abs(token.length - target.length) > 4) continue
        if (sharedPrefix(token, target) >= 4) return true
      }
      return false
    })
  })
}

const sortProducts = (products, sort) => {
  if (!sort) return products
  const [field, dir] = Object.entries(sort)[0]
  return [...products].sort((a, b) => {
    const av = a[field] ?? 0
    const bv = b[field] ?? 0
    return (av - bv) * (dir === 1 ? 1 : -1)
  })
}

/** Apply a sort + limit against the whole catalogue (used for open questions). */
const sortAndSlice = (products, u) => {
  const sorted = sortProducts(products, u.sort)
  return sorted.slice(0, RESULT_LIMIT)
}

const shape = (p) => ({
  id: String(p._id),
  name: p.name,
  price: p.price,
  image: p.image,
  originalPrice: p.originalPrice ?? null,
  category: p.category,
  rating: p.rating ?? 0,
  numReviews: p.numReviews ?? 0,
  stock: p.stock ?? 0,
  inStock: (p.stock ?? 0) > 0,
  isDeal: Boolean(p.originalPrice && p.originalPrice > p.price),
})

/**
 * Answer a message. Purely local: catalogue retrieval, BM25 scoring and
 * templated generation. No network calls.
 *
 * @param {string} message
 * @param {object} [options]
 * @param {object} [options.previous] last assistant turn, for refinements
 */
export const answer = async (message, { previous = null } = {}) => {
  const u0 = understand(message, { vocabulary: new Set(), categories: [] })

  /* --- Scope check, before any database work ---
     Placed ahead of retrieval so a joke or a weather question costs nothing
     and never reaches BM25. The model is skipped for these too: it is
     instructed to decline, but a decline should not depend on a prompt being
     obeyed. */
  const scope = classifyScope(u0.text)
  if (scope.offTopic) {
    return {
      reply: declineReply(message.length),
      products: [],
      meta: { kind: 'offtopic', matched: scope.reason },
    }
  }

  /* "thanks" / "ok" carry no request. Answered with no products so the
     shopper is not shown a fresh set of cards for a message that asked for
     nothing. */
  if (isSocial(u0.text)) {
    return {
      reply: socialReply(message),
      products: [],
      meta: { kind: 'social' },
    }
  }

  const all = await loadCatalogue()
  const index = cache.index
  const categories = [...new Set(all.map((p) => p.category).filter(Boolean))]

  const u = understand(message, {
    vocabulary: index.vocabulary(),
    categories,
  })

  /* --- Meta questions --- */
  if (/\b(help|what can you do|how do i use|commands|capabilities)\b/.test(u.text)) {
    return { reply: capabilities(), products: [], meta: { kind: 'help' } }
  }

  /* --- Store policy ---
     "Do you ship?" is in scope but names no product, so without this it falls
     through to "nothing matched". Answered from policy text rather than the
     catalogue, which is why it is handled before the hasSignal gate. */
  if (isPolicyQuestion(u.text)) {
    return {
      reply: policyReply(),
      products: [],
      meta: { kind: 'policy' },
    }
  }

  const hasSignal =
    Boolean(u.category) ||
    Boolean(u.terms.length) ||
    u.minPrice != null ||
    u.maxPrice != null ||
    Boolean(u.price) ||
    u.dealsOnly ||
    u.inStockOnly ||
    Object.keys(u.attributes).length > 0 ||
    /* A bare sort request ("best rated", "cheapest") is actionable on its own. */
    Boolean(u.sort) ||
    u.intents.length > 0

  /* --- A follow-up with no search signal acts on the previous turn ---
     "cheaper than that" and "is it in stock?" carry only a refinement or
     pronoun once the masked spans are removed, so there is nothing left to
     look up. Rather than ask the shopper to name a product again — or worse,
     silently answer about the whole catalogue — re-apply the request to the
     products already on screen. This is what makes the assistant feel like it
     was listening. */
  if (!hasSignal && previous?.products?.length) {
    const names = new Set(previous.products.map((p) => String(p.name).toLowerCase()))
    const subset = all.filter((p) => names.has(String(p.name).toLowerCase()))

    if (subset.length) {
      /* "cheaper" and "more expensive" carry a direction; "is it in stock"
         does not, so leave the order untouched rather than guess. */
      const ascending = /cheaper|less expensive/.test(u.text)
      const descending = /more expensive/.test(u.text)
      const sorted = ascending
        ? [...subset].sort((a, b) => a.price - b.price)
        : descending
          ? [...subset].sort((a, b) => b.price - a.price)
          : subset

      const shown = sorted.slice(0, RESULT_LIMIT)

      /* A stock or deal question about specific products is answered as a
         confirmation, not as a fresh search result. */
      if (u.inStockOnly || u.dealsOnly) {
        const matches = u.inStockOnly
          ? shown.filter((p) => (p.stock ?? 0) > 0)
          : shown.filter((p) => p.originalPrice && p.originalPrice > p.price)

        return {
          reply: matches.length
            ? matches.length === 1
              ? `Yes - ${matches[0].name} is ${u.inStockOnly ? 'in stock' : 'on deal'}.`
              : `Yes - all ${matches.length} of those are ${u.inStockOnly ? 'in stock' : 'on deal'}.`
            : `None of those are ${u.inStockOnly ? 'in stock right now' : 'on deal at the moment'}.`,
          products: matches.map(shape),
          meta: { kind: 'confirmed', total: matches.length },
        }
      }

      return {
        reply: describeRefinement({
          query: u,
          products: shown,
          previousNames: previous.products.map((p) => p.name),
        }),
        products: shown.map(shape),
        meta: { kind: 'refined', query: describeQuery(u), total: sorted.length },
      }
    }
  }

  /* --- Nothing actionable --- */
  if (!hasSignal) {
    if (u.isQuestion) {
      return {
        reply: describeCatalogue(sortAndSlice(all, u), categories),
        products: sortAndSlice(all, u).map(shape),
        candidates: sortAndSlice(all, u).map(shape),
        meta: { kind: 'catalogue' },
      }
    }
    return { reply: clarify(u), products: [], candidates: [], meta: { kind: 'clarify' } }
  }

  const filter = buildFilter(u)

  /* Terms are always applied when present — "cheapest headphones" is a real
     product search with a sort, not a browse. Whether the terms actually
     match anything is decided by the ranking result below, which is a far
     better test than guessing from the shape of the query. */
  const hardSignal =
    Boolean(u.category) ||
    u.minPrice != null ||
    u.maxPrice != null ||
    Boolean(u.price) ||
    u.dealsOnly ||
    u.inStockOnly ||
    Object.keys(u.attributes).length > 0

  const searchTerms = u.terms.length > 0
  let termsMatchedNothing = false

  let candidates = all.filter(
    (p) =>
      Object.entries(filter).every(([key, value]) => {
        if (key === 'price') {
          return (
            p.price >= (value.$gte ?? -Infinity) && p.price <= (value.$lte ?? Infinity)
          )
        }
        if (key === 'category') return p.category === value
        if (key === 'stock') return (p.stock ?? 0) > 0
        if (key === 'originalPrice') return Boolean(p.originalPrice && p.originalPrice > p.price)
        return true
      }),
  )

  /* BM25 over the candidate set, using the query's product terms. */
  if (searchTerms) {
    const subIndex = new CatalogIndex(candidates)
    const ranked = subIndex.search(u.terms).map((r) => r.product)
    if (ranked.length) {
      candidates = ranked
    } else {
      /* The words being searched for exist in no product. Record that
         regardless of any other filter, otherwise the unfiltered set is
         reported as a match — which is how "running shoes" came back with
         "I found 11 products". What happens next depends on whether the user
         also asked for a sort or a hard filter. */
      termsMatchedNothing = true
      candidates = []
    }
  }

  if (Object.keys(u.attributes).length) {
    candidates = candidates.filter((p) => matchesAttributes(p, u.attributes))
  }

  const sorted = sortProducts(candidates, u.sort)
  const isRefinement = Boolean(previous?.products?.length) && u.isRefinement

  /* A bare sort request with leftover nouns ("newest arrivals") is a browse,
     not a failed search. Checked first so it is not swallowed below. */
  if (!sorted.length && !hardSignal && u.sort) {
    const browsed = sortAndSlice(all, u)
    return {
      reply: describeResults({ query: u, products: browsed, total: all.length }),
      products: browsed.map(shape),
      meta: { kind: 'browse', query: describeQuery(u), total: all.length },
    }
  }

  /* Nothing survived. Work out the real reason before answering, so the reply
     names the thing that was actually missing instead of blaming a word that
     does exist ("gold necklace" must not report that there is no necklace). */
  if (!sorted.length) {
    const named = u.originalTerms.slice(0, 3).map((t) => `"${t}"`).join(' or ')

    let reason
    if (termsMatchedNothing) {
      reason = `I don't stock ${named}.`
    } else if (Object.keys(u.attributes).length) {
      const attrs = Object.values(u.attributes).slice(0, 2).map((a) => `"${a}"`).join(' or ')
      reason = `Nothing here matches ${attrs}.`
    } else if (u.category && !all.some((p) => p.category === u.category)) {
      reason = `We don't have a ${u.category.replace(/-/g, ' ')} section yet.`
    } else {
      reason = noResults(u)
    }

    /* Widen only the search, never the stated reason. */
    const relaxed = all.filter(
      (p) =>
        (!u.category || p.category === u.category) &&
        (!u.maxPrice || p.price <= u.maxPrice) &&
        (!u.minPrice || p.price >= u.minPrice) &&
        (!u.dealsOnly || (p.originalPrice && p.originalPrice > p.price)) &&
        (!u.inStockOnly || (p.stock ?? 0) > 0) &&
        (termsMatchedNothing || matchesAttributes(p, u.attributes)),
    )

    if (relaxed.length && (termsMatchedNothing || Object.keys(u.attributes).length)) {
      const fallback = sortAndSlice(relaxed, u)
      const scope = categoryLabel(u.category) || 'the store'
      return {
        reply: `${reason} Here is the closest we have in ${scope}.`,
        products: fallback.map(shape),
        candidates: relaxed.slice(0, POOL_LIMIT).map(shape),
        meta: { kind: 'widened', query: describeQuery(u), total: relaxed.length },
      }
    }

    return {
      reply: reason,
      products: [],
      candidates: [],
      meta: { kind: 'none', query: describeQuery(u) },
    }
  }

  const total = sorted.length
  const reply = isRefinement
    ? describeRefinement({
        query: u,
        products: sorted.slice(0, RESULT_LIMIT),
        previousNames: previous.products.map((p) => p.name),
      })
    : describeResults({ query: u, products: sorted, total })

  return {
    reply,
    products: sorted.slice(0, RESULT_LIMIT).map(shape),
    /* A wider ranked pool, for the LLM selection mode to choose from. The
       shopper still only ever sees `products` (or, in select mode, a subset of
       this list) — the pool exists so the model has real choice to make rather
       than a foregone conclusion. */
    candidates: sorted.slice(0, POOL_LIMIT).map(shape),
    meta: {
      kind: isRefinement ? 'refined' : 'results',
      query: describeQuery(u),
      total,
      corrected: u.unknownTerms.length ? u.unknownTerms : undefined,
    },
  }
}

/** Compact, log-friendly summary of what the engine understood. */
const describeQuery = (u) => {
  const bits = []
  if (u.category) bits.push(u.category)
  if (u.price) bits.push(`${u.price.min}-${u.price.max}`)
  if (u.maxPrice != null) bits.push(`<=${u.maxPrice}`)
  if (u.minPrice != null) bits.push(`>=${u.minPrice}`)
  if (u.dealsOnly) bits.push('deals')
  if (u.inStockOnly) bits.push('stock')
  if (u.terms.length) bits.push(u.terms.join('+'))
  return bits.join(' ') || 'browse'
}

export const resetIndex = invalidate

/**
 * Build the catalogue index ahead of the first question.
 *
 * Previously the index was built lazily on the first `/api/ai/chat`, which made
 * `GET /api/ai/health` report `indexed: false, vocabulary: 0` on a perfectly
 * healthy server — a health check that reads as broken until someone happens to
 * ask a question. Warming at boot costs one query and one index build per
 * process, and makes the endpoint truthful.
 *
 * Failures are logged, not fatal: the index rebuilds lazily anyway, so a warm-up
 * problem must not stop the server from serving the shop.
 */
export const warmIndex = async () => {
  const started = Date.now()
  try {
    await loadCatalogue()
    console.log(`[ai] catalogue indexed in ${Date.now() - started}ms`)
  } catch (err) {
    console.warn('[ai] index warm-up failed (will retry lazily):', err.message)
  }
}
