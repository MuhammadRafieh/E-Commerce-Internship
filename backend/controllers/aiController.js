import { answer, getStats, getCatalogueForModel } from '../utils/nlp/engine.js'
import {
  improve,
  choose,
  answerWithModel,
  selectsProducts,
  modelAnswers,
  isEnabled,
  describeConfig,
} from '../utils/nlp/llm.js'
import { rateLimitBackend } from '../middleware/rateLimiter.js'

const MAX_MESSAGE_LENGTH = 500
const RESULT_CONTEXT_LIMIT = 6

/* Turns of prior conversation forwarded to the model. Four is enough to resolve
   "it" / "that one" / "cheaper than that" while keeping the prompt small —
   prompt length is paid on every message and gives the reasoning model more
   room to ramble, which is what makes it run out of output budget. */
const HISTORY_TURNS = 4

/**
 * Which outcomes are worth rephrasing.
 *
 * Excluded, because sending them to the model makes the reply *worse*:
 *
 *   help     — fixed instructions to the shopper; paraphrase only adds noise.
 *   clarify  — "here's what I understood, name a product". A model rewrites
 *              this into a vague offer of help.
 *   social   — "thanks", "ok". There are no products and no reason field, so
 *              the model sees an empty result and invents a complaint about
 *              the store having no matching items. That is a hallucination
 *              caused by an empty grounding block.
 *   offtopic — declined locally, deliberately without spending a token on it.
 *
 * Everything left is an answer about products, which is where the templated
 * phrasing is most repetitive.
 */
/**
 * Which outcomes are worth sending to the model.
 *
 * Excluded, because sending them makes the reply *worse*:
 *
 *   help     — fixed instructions to the shopper; paraphrase only adds noise.
 *   clarify  — "here's what I understood, name a product". A model rewrites
 *              this into a vague offer of help.
 *   social   — "thanks", "ok". There are no products and no reason field, so
 *              the model sees an empty result and invents a complaint about
 *              the store having no matching items. That is a hallucination
 *              caused by an empty grounding block.
 *   offtopic — declined locally, deliberately without spending a token on it.
 *
 * Everything left is an answer about products, which is where the templated
 * phrasing is most repetitive.
 */
const LLM_META = new Set([
  'results', 'browse', 'widened', 'refined', 'catalogue', 'policy', 'none',
  'confirmed',
])

/** Outcomes where the model may also pick which products to show. */
const SELECTABLE_META = new Set([
  'results', 'browse', 'widened', 'refined', 'catalogue', 'confirmed',
])

/**
 * POST /api/ai/chat
 *
 * Retrieval is entirely local: the message is parsed for intent and entities,
 * matching products are retrieved from MongoDB and ranked with BM25, and those
 * rows are the answer. That is what stops the assistant from inventing a
 * product, price, or discount.
 *
 * When GROQ_API_KEY is set, an LLM then rephrases that same result into
 * natural prose. It is given the retrieved products as JSON and may only
 * describe them; it does not select them, and the products array returned to
 * the client is still the local engine's. If the call fails, times out, or is
 * rate limited, the templated reply is used unchanged — see utils/nlp/llm.js.
 */
export const chat = async (req, res) => {
  const { message, previous, history: historyInput } = req.body || {}

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({
      reply: 'Type a message and I will help you find something.',
      products: [],
    })
  }

  const trimmed = message.trim().slice(0, MAX_MESSAGE_LENGTH)

  try {
    /* The previous assistant turn enables refinements ("cheaper", "something
       else"). Only product names are read from it, and only as context. */
    let prior = null
    if (previous && Array.isArray(previous.products)) {
      const names = previous.products
        .filter((p) => p && typeof p.name === 'string')
        .slice(0, RESULT_CONTEXT_LIMIT)
        .map((p) => ({ name: p.name }))
      if (names.length) prior = { products: names }
    }

    /* Recent turns, oldest first, so the model can follow pronouns and
       follow-ups ("does it come in black?", "cheaper than that"). Only the
       shopper's own words and the assistant's short replies are included —
       never the internal meta, which is debug output. */
    const history = Array.isArray(historyInput)
      ? historyInput
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
          .filter((m) => typeof m.text === 'string' && m.text.trim())
          .slice(-HISTORY_TURNS)
          .map((m) => ({
            role: m.role,
            /* Assistant turns are truncated harder: they are the longest and
               least necessary to resolve a reference. */
            content:
              m.role === 'user'
                ? m.text.slice(0, MAX_MESSAGE_LENGTH)
                : m.text.slice(0, 200),
          }))
      : []

    /* ---- API mode: the model is the assistant ----
       The local engine does not answer at all here. Intent parsing, BM25, the
       scope gate and the templated responder are all bypassed; the model is
       handed the full catalogue plus store policy and returns both the reply
       and the products to show.

       It is only ever reached when a key is configured. With no key there is no
       assistant to answer, and falling through to the local engine is the
       difference between a working shop and a broken chat widget. That fallback
       is reported as `local-fallback` so it is visible rather than silent. */
    if (modelAnswers()) {
      if (!isEnabled()) {
        return res.json({
          reply: 'I cannot answer right now - please try again in a moment.',
          products: [],
          source: 'unavailable',
          meta: { kind: 'unavailable' },
        })
      }

      const { products: catalogue, categories } = await getCatalogueForModel()
      const answered = await answerWithModel(trimmed, { catalogue, categories, history })

      if (answered) {
        return res.json({
          reply: answered.reply,
          /* `null` means the provider could not give structured output, so
             there is no trustworthy selection to show. Falling back to the
             local engine's products keeps the cards consistent with the store
             rather than showing nothing under a product-led reply. */
          products: (answered.products || []).slice(0, RESULT_CONTEXT_LIMIT),
          source: answered.products ? 'api' : 'api-fallback-products',
          meta: { kind: 'model', engine: 'api' },
        })
      }

      console.warn('[ai] api mode failed; answering with the local engine')
      const rescued = await answer(trimmed, { previous: prior })
      return res.json({
        reply: rescued.reply,
        products: rescued.products,
        source: 'local-fallback',
        meta: { kind: rescued.meta?.kind || 'fallback', degraded: true },
      })
    }

    const local = await answer(trimmed, { previous: prior })
    /* The local engine has already decided the product set and the reason
       nothing matched. In the default `phrase` mode the LLM only rewords that
       outcome — it never chooses which products to show.

       In `select` mode the model also picks, choosing from the candidate pool
       the database produced. Every id it returns is validated against that
       pool, so it gains judgement over real products without being able to
       invent one.

       `null` from either call means "keep what the local engine said", which is
       what happens with no API key, a timeout, a 429, or a malformed reply. */
    let reply = local.reply
    let products = local.products
    let source = 'local'

    if (LLM_META.has(local.meta?.kind)) {
      const shared = {
        products: local.products,
        /* The no-match reason is the grounding for an empty result set. The
           policy answer does the same job for a store question. */
        reason:
          local.meta?.kind === 'none' || local.meta?.kind === 'widened'
            ? local.reply
            : null,
        meta: local.meta,
        history,
      }

      const picked =
        selectsProducts() && SELECTABLE_META.has(local.meta?.kind)
          ? await choose(trimmed, { ...shared, candidates: local.candidates || local.products })
          : null

      if (picked) {
        reply = picked.reply
        /* An empty selection is meaningful — the model decided none of the
           candidates fit, so no cards are shown and the reply explains it. */
        if (picked.products) products = picked.products.slice(0, RESULT_CONTEXT_LIMIT)
        source = 'local+llm+select'
      } else {
        const improved = await improve(trimmed, shared)
        if (improved) {
          reply = improved
          source = 'local+llm'
        }
      }
    }

    /* `products` is the local engine's, or a validated subset the model chose
       from it. Either way every id is a row that exists, so the cards under
       the reply cannot disagree with it. `meta` is always the engine's. */
    res.json({ reply, products, source, meta: local.meta })
  } catch (err) {
    console.error('[ai] chat failed:', err)
    res.status(500).json({
      reply: 'Sorry, something went wrong on my end. Please try again.',
      products: [],
    })
  }
}

/** GET /api/ai/health — engine status, index size, and rate-limit backend. */
export const health = async (req, res) => {
  try {
    res.json({
      ok: true,
      /* `local-nlp` alone means the LLM layer is off or unavailable; add
         `+llm` when replies are rephrased, `+select` when the model also picks
         products, and `+api` when it is the assistant outright. */
      engine: isEnabled()
        ? modelAnswers()
          ? 'api'
          : selectsProducts()
            ? 'local-nlp+llm+select'
            : 'local-nlp+llm'
        : 'local-nlp',
      llm: describeConfig(),
      rateLimit: rateLimitBackend(),
      ...getStats(),
    })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
}
