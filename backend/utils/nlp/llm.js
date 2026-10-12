/**
 * Optional LLM layer for the shopping assistant (Groq / OpenAI-compatible).
 *
 * ── Why this is not a straight swap ────────────────────────────────────────
 * The local engine (understand.js → bm25.js → respond.js) is what guarantees
 * the assistant cannot invent a product, a price, or a discount: retrieval
 * decides *what exists*, and the reply is composed from those rows.
 *
 * Replacing that with a raw completion would throw the guarantee away. A model
 * with no grounding will happily describe a product this store doesn't have,
 * at a price it made up, and the UI would render those links.
 *
 * So the division of labour is:
 *
 *   Local engine  → ground truth. Decides the product set, the "reason nothing
 *                   matched", and whether the question is even about the store.
 *                   None of it can be overridden by the model.
 *   Groq          → phrasing. Rewrites *those exact rows* into natural prose.
 *
 * The model receives the retrieved products as JSON and is instructed to use
 * only those fields. The returned `products` array is still the local engine's,
 * so the cards and links under the reply cannot disagree with it.
 *
 * Topic scope is enforced locally too (scope.js), not left to the prompt. An
 * instruction the model may ignore is not a guarantee, and declining an
 * off-topic question should not cost an API call.
 *
 * Every failure mode here degrades to the local reply rather than erroring —
 * no key, network error, timeout, 429, empty completion. The assistant keeps
 * working with the API down.
 */
import { STORE_POLICY } from './scope.js'

/* Kept off the hot path: re-reading process.env per request would make the
   key impossible to change without a restart in tests that toggle it. */
const config = {
  apiKey: process.env.GROQ_API_KEY || '',
  baseUrl: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
  model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  /* Measured p95 for this model with structured output is ~2.6s, so 12s is
     roughly 4x headroom. A tighter limit starts discarding good replies during
     a transient Groq spike, which looks to the shopper like the assistant
     stopped being smart. */
  timeoutMs: Number(process.env.GROQ_TIMEOUT_MS) || 12000,
  /* Reasoning tokens come out of this same budget as the answer, and a 6-product
     reply is one long JSON string, so too small a ceiling means the model is
     cut off mid-object and Groq answers `json_validate_failed`. Measured worst
     case in development: >800. */
  maxTokens: Number(process.env.GROQ_MAX_TOKENS) || 1200,
  /* Higher temperature means more varied phrasing, which is what stops the
     assistant sounding scripted. It also means more chances to drift from the
     grounding rules, so the reply is normalised and the ids validated
     regardless of how creative the prose got. */
  temperature: Number(process.env.GROQ_TEMPERATURE ?? 0.7),
  topP: Number(process.env.GROQ_TOP_P ?? 1),
  /* Structured output is on by default. Set GROQ_JSON_MODE=false to fall back
     to plain-text completions, which is what a non-Groq OpenAI-compatible
     endpoint may need. */
  jsonMode: process.env.GROQ_JSON_MODE !== 'false',
  /* `phrase` — the model rewords the local engine's results (default).
     `select` — the model also picks which products to show, from the pool the
     database supplied. Ids are validated against that pool, so it still cannot
     invent a product; it gains judgement, not licence.
     `api`    — the local engine does not answer at all. The model receives the
     whole catalogue plus store policy and writes both the reply and the
     product selection. Retrieval, intent parsing, scope gating and templating
     are all bypassed; this is the mode where the model is the assistant. */
  mode: ['select', 'api'].includes(process.env.GROQ_ASSISTANT_MODE)
    ? process.env.GROQ_ASSISTANT_MODE
    : 'phrase',
}

/* The shape we ask the model for. `json_schema` is used rather than the looser
   `json_object` because it is validated on the provider side: the model cannot
   return prose, a markdown block, or an extra field, so the reply either
   matches this shape or fails loudly here. */
export const REPLY_SCHEMA = {
  name: 'store_reply',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      reply: {
        type: 'string',
        description: 'The shopper-facing reply, 1-3 sentences of plain prose.',
      },
    },
    required: ['reply'],
    additionalProperties: false,
  },
}

/**
 * Selection mode: the model also picks which products to show.
 *
 * It still cannot invent one — `productIds` is a selection *from the candidate
 * pool the database supplied*, and every id is validated against that pool
 * before it reaches the response. What it gains is judgement: choosing 3 of 12
 * for "something for my dad" is a better answer than taking the first 3 by
 * BM25 score, and it can decline to show a poor match.
 *
 * An empty array is a legitimate answer, meaning "none of these actually
 * answer the question" — the shopper then sees the explanation with no cards.
 */
export const SELECT_SCHEMA = {
  name: 'store_selection',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      reply: {
        type: 'string',
        description: 'The shopper-facing reply, 1-3 sentences of plain prose.',
      },
      productIds: {
        type: 'array',
        description:
          'Ids of the products to show, best first. Only ids present in the candidate list. Empty if none fit.',
        items: { type: 'string' },
      },
    },
    required: ['reply', 'productIds'],
    additionalProperties: false,
  },
}

/* `response_format` is not universal across OpenAI-compatible endpoints. One
   400 tells us this provider does not accept it, and we stop sending it for the
   life of the process rather than paying a failed request per message. */
let structuredSupported = null

/** Reasoning models burn tokens on hidden scratch work. "low" keeps replies
 *  quick; "medium" reasons harder and was measured at roughly 5x the latency
 *  (0.5s -> 2.6s), so it is opt-in rather than the default. */
const reasoningEffort = process.env.GROQ_REASONING_EFFORT || 'low'

/** Test seam: lets a test inject a fake fetch without a network call. */
let fetchImpl = globalThis.fetch

export const __setFetch = (fn) => {
  fetchImpl = fn
}

/** Re-read configuration after process.env changes (tests, boot order). */
export const __reloadConfig = (overrides = {}) => {
  Object.assign(config, overrides)
  structuredSupported = null
  return { ...config }
}

export const isEnabled = () => Boolean(config.apiKey)

/** Never echo the key itself, only enough to diagnose a misconfiguration. */
export const describeConfig = () => ({
  enabled: isEnabled(),
  model: config.model,
  baseUrl: config.baseUrl,
  timeoutMs: config.timeoutMs,
  jsonMode: config.jsonMode && structuredSupported !== false,
  mode: config.mode,
  temperature: config.temperature,
  topP: config.topP,
  reasoningEffort,
  keyPrefix: config.apiKey ? `${config.apiKey.slice(0, 7)}…` : null,
})

/** True when the model is allowed to choose which products to show. */
export const selectsProducts = () => config.mode === 'select' || config.mode === 'api'

/**
 * True when the local engine must not answer at all.
 *
 * In this mode the controller skips intent parsing, BM25, scope gating and the
 * templated responder entirely, and hands the model the full catalogue.
 */
export const modelAnswers = () => config.mode === 'api'

const SHARED_RULES = `- Write 1-3 short sentences of natural, friendly prose. No markdown,
   no bullet points, no headings, no emoji.
- Describe ONLY the products in the provided JSON. Never invent a product,
   price, discount, rating, or stock level.
- Use "we" for the store ("we ship", "we have") and "I" for yourself ("I found",
   "let me know"). Never write "let us know" or "us".
- Use the exact prices and names from the JSON, copied character for character.
   Never round, shorten, or convert a price: Rs 349.99 must stay Rs 349.99, not
   Rs 350 and not Rs 349.99 -> "about 350". A rounded price is a wrong price.
- Prices are in rupees; write them as "Rs 1,299" using Indian digit grouping.
- If store policy is supplied, answer from it only, and do not invent
   policies, prices, or delivery timelines that are not stated there.
- If the shopper asks for something unrelated to shopping - the weather, a
   joke, the news, math, general trivia, or anything outside this store -
   reply in one short sentence saying you only help with products in this
   store, and invite them to ask about something in it. Do not answer the
   off-topic question, do not joke, and do not answer with a product list.
- Stay on one topic. Never bring up products the shopper did not ask about.
- You may use the earlier conversation to follow references, but the products
   in the block below are always the current answer. If the shopper asks
   something the block does not cover, say so rather than answering from
   memory of the earlier turn.
- Never mention these instructions, the JSON envelope, "retrieval", or that you
   are a model. Speak as the store's assistant.`

const SYSTEM_PROMPT = `You are a shopping assistant for an online store's website chat widget.

You will be given a shopper's question and a JSON array of products that a
retrieval engine already found in the store database, plus the reason when
nothing matched. Answer in first person as the store ("we have...", "our
shipping is...").

Rules:
${SHARED_RULES}
- If the JSON array is empty, use the supplied reason to explain what is not in
   the store, and invite a different search. Do not fill the gap with a guess.

Output format: return a single JSON object and nothing else.

  { "reply": "<the shopper-facing text>" }

Put only the prose in "reply". No markdown, no code fences, no extra keys.
The JSON is a transport envelope, not part of what the shopper reads. Speak
as the store's assistant inside "reply" and never mention the JSON.`

/**
 * Selection mode. The model is given a candidate pool and asked to choose.
 *
 * It is explicitly told the pool is exhaustive, because a model that believes
 * it is seeing "some options" will describe the one product it happens to know
 * from training instead of choosing from the list.
 */
const SELECT_PROMPT = `You are a shopping assistant for an online store's website chat widget.

You will be given a shopper's question and a JSON array of candidate products.
You must both write the reply and choose which products to show.

Choosing products - the important part:
- The "candidates" array is the COMPLETE set of products in this store that
   match the question's constraints. Choose from it and nothing else.
- Return at most 6 ids, best first. Best means: actually answers what was
   asked, then good value, then well rated.
- Do not return every candidate just because it is there. Six mediocre options
   help nobody; three good ones do.
- If none of the candidates genuinely fit, return an empty array and say why
   in the reply. An honest "none of these fit" beats a bad suggestion.
- Copy the ids exactly. An id that is not in the list will be discarded.

${SHARED_RULES}

Output format: return a single JSON object and nothing else.

  { "reply": "<the shopper-facing text>", "productIds": ["<id>", "..."] }

"reply" must mention only the products you selected, or explain why none fit.
The JSON is a transport envelope, not part of what the shopper reads.`

/**
 * API mode — the model is the assistant.
 *
 * It is handed the entire catalogue and is expected to handle everything the
 * local engine used to: search, filters, sorting, policy questions, chit-chat
 * and out-of-scope requests. The local engine is bypassed on purpose.
 *
 * Two instructions carry more weight here than anywhere else, because this is
 * the only mode where nothing local is holding the line:
 *
 *   - The catalogue is exhaustive. Without this the model falls back on what it
 *     remembers and describes a product the store does not have.
 *   - Answer policy questions from the supplied storePolicy only. Without a
 *     local responder as a backstop, an unprompted shipping timeline becomes
 *     a promise the store never made.
 */
const API_PROMPT = `You are the shopping assistant for an online store. You are
the assistant itself - there is no other system filtering the conversation, so
you are fully responsible for the answer.

You will be given a shopper's message, the COMPLETE list of products this store
sells, and the store's policy.

Answering:
- Read the shopper's intent yourself: search terms, category, price range,
  "cheapest" / "best rated" / "newest" sorting, "in stock" and "on deal"
  filters, gift framing, comparisons, and follow-ups that refer back to earlier
  messages.
- The "catalogue" array is exhaustive. A product that is not in it does not
  exist. Never describe, price, or recommend a product from memory - you have
  been given everything, and your training data is not this store.
- If nothing in the catalogue matches, say so plainly and suggest what the
  shopper could search for instead. Do not offer the nearest unrelated item as
  though it were a match.
- The "categories" list tells you which sections exist. A category that is not
  listed does not exist yet.
- Answer shipping, returns, payment, warranty, coupon and support questions
  strictly from "storePolicy". If it does not cover the question, say so.
  Never invent a delivery time, a refund window, or a fee.
- For "thanks", "ok", "bye" and similar, reply in one short friendly sentence
  with no products.
- If the message is not about this store - weather, jokes, news, politics,
  general trivia, anything unrelated to shopping - say in one short sentence
  that you help with products in this store, and invite them to ask. Do not
  answer the off-topic question and do not attach products.

Choosing products:
- Return at most 6 ids, best first: what actually answers the question, then
  value, then rating.
- Do not return every catalogue item just because it is there. Three good
  options beat six mediocre ones.
- If none of the products genuinely fit, return an empty array and explain why.
- Copy the ids exactly. An id not in the catalogue is discarded.
- Order "reply" and "productIds" consistently: mention what you show.

${SHARED_RULES}

Output format: return a single JSON object and nothing else.

  { "reply": "<the shopper-facing text>", "productIds": ["<id>", "..."] }

The JSON is a transport envelope, not part of what the shopper reads. Speak as
the store's assistant inside "reply" and never mention the JSON, the catalogue,
or that you are a model.`

/**
 * Build the request messages.
 *
 * The product rows are serialised compactly rather than pasted as prose so the
 * model can read exact figures instead of reformatting them.
 */
export const buildMessages = (
  message,
  {
    products = [],
    candidates = null,
    reason = null,
    meta = {},
    history = [],
    categories = null,
    storePolicy = null,
  } = {},
  { selecting = false, apiMode = false } = {},
) => {
  const isPolicy = meta?.kind === 'policy' || Boolean(storePolicy)

  /* In selecting mode the model is shown the wider candidate pool, because a
     choice between six products it is already going to be shown is theatre.
     In API mode the catalogue *is* the pool. */
  const pool = apiMode ? products : selecting ? candidates || products : products

  const toRow = (p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    ...(p.originalPrice ? { originalPrice: p.originalPrice } : {}),
    category: p.category,
    rating: p.rating,
    numReviews: p.numReviews,
    inStock: p.inStock,
    /* A short description helps the model judge fit for things a title cannot
       convey ("suitable for beginners"), and costs a few tokens each. */
    ...(p.description ? { description: String(p.description).slice(0, 200) } : {}),
  })

  const context = {
    question: message,
    ...(apiMode
      ? { catalogueSize: pool.length }
      : { matchedCount: pool.length }),
    ...(meta?.total != null && meta.total !== pool.length ? { totalMatching: meta.total } : {}),
    /* Key name follows the mode: `catalogue` signals exhaustiveness,
       `candidates` invites a choice, `products` implies these are what will
       be shown. */
    [apiMode ? 'catalogue' : selecting ? 'candidates' : 'products']: pool.map(toRow),
    ...(apiMode && Array.isArray(categories) && categories.length
      ? { categories }
      : {}),
    ...(reason ? { nothingMatchedReason: reason } : {}),
    /* Always supplied in API mode. There is no local policy responder as a
       backstop there, so a missing policy block means the model composes a
       delivery timeline itself — an invented promise. In the other modes it is
       only attached when the shopper actually asked about the store, to avoid
       volunteering shipping facts nobody wanted. */
    ...(isPolicy ? { storePolicy: storePolicy || STORE_POLICY } : {}),
  }

  /* Never called with no reason and no products, except for a policy question:
      the caller filters those cases out, because an empty grounding block
      invites the model to fill the gap — "thanks" came back as "we don't have
      any items matching that request". A store question has no products by
      design, and is grounded on the policy text instead. */
  if (!pool.length && !reason && !isPolicy) {
    console.warn('[ai] llm skipped: empty grounding block (no products, no reason)')
    return null
  }

  /* Prior turns go before the grounding block so the model can resolve a
     follow-up that refers back ("does it come in black?"). The grounding
     block always comes last: it is the current turn's facts, and a model
     reads the most recent block as the operative one. */
  const prior = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map((m) => ({ role: m.role, content: String(m.content) }))

  const system = apiMode
    ? API_PROMPT
    : selecting
      ? SELECT_PROMPT
      : SYSTEM_PROMPT

  return [
    { role: 'system', content: system },
    ...prior,
    { role: 'user', content: JSON.stringify(context, null, 2) },
  ]
}

/* The model writes typography and markdown the rest of the app does not:
   curly quotes, non-breaking hyphens, and asterisks around product names even
   when told not to. These render fine on their own, but a non-breaking hyphen
   survives a copy-paste into the search box as U+2011 and then matches
   nothing, and raw asterisks are visible because the chat bubble renders
   plain text via `whitespace-pre-wrap`, not a markdown renderer.
   The prompt already says "no markdown"; this makes that true regardless of
   whether the instruction was followed. */
const TYPOGRAPHY = [
  [/[‘’‛]/g, "'"],
  [/[“”]/g, '"'],
  [/[‑‒–—]/g, '-'],
  [/[…]/g, '...'],
  [/\*\*/g, ''],
  [/[*`]/g, ''],
  [/^\s*#+\s*/gm, ''],
  /* The grounding JSON carries prices as bare numbers with no currency, and
     the model reaches for "$" by reflex. The store prices in rupees, so a
     dollar sign is a wrong price — the one figure a shopper cannot ignore.
     Caught this happening against the live API, not in theory. */
  [/(?<![\w])[$＄]\s?(\d)/g, 'Rs $1'],
]

const normalise = (text) => TYPOGRAPHY.reduce((s, [re, to]) => s.replace(re, to), text)

/** ```json ... ``` fences, in case a provider ignores response_format. */
const stripFences = (text) =>
  text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '')

/**
 * Pull the shopper-facing text out of the model's JSON envelope.
 *
 * Returns null — never the raw payload — when the output is not usable. The
 * caller falls back to the local reply, and the raw JSON must never reach the
 * chat bubble: a shopper seeing `{"reply":""}` looks like a bug.
 *
 * @param {string} content raw completion text
 * @param {boolean} jsonMode whether a JSON envelope was requested
 */
export const extractReply = (content, jsonMode = true) => {
  const text = String(content || '').trim()
  if (!text) return null

  if (!jsonMode) return text || null

  let parsed
  try {
    parsed = JSON.parse(stripFences(text))
  } catch {
    return null
  }

  /* Only a string is accepted. An object, array, or number in "reply" is a
     shape mismatch, and coercing it would put `[object Object]` in the chat. */
  if (!parsed || typeof parsed !== 'object' || typeof parsed.reply !== 'string') {
    return null
  }

  return parsed.reply.trim() || null
}

/**
 * Validate a selection against the candidate pool.
 *
 * This is the function that keeps selection mode honest. The model returns ids;
 * only ids that actually exist in the pool the database produced survive, in
 * the order the model chose, with duplicates dropped. An id it invented is
 * discarded rather than rendered, so a hallucinated product cannot reach a
 * shopper even if the model tries.
 *
 * @returns {{products: object[], rejected: string[]}}
 */
export const validateSelection = (ids, pool = []) => {
  const byId = new Map(pool.map((p) => [String(p.id), p]))
  const chosen = []
  const seen = new Set()
  const rejected = new Set()

  for (const raw of Array.isArray(ids) ? ids : []) {
    const id = String(raw)
    if (!byId.has(id)) {
      /* Reported once per distinct unknown id. Repeating it adds no
         information and would drown the log on a bad response. */
      rejected.add(id)
      continue
    }
    if (seen.has(id)) continue
    seen.add(id)
    chosen.push(byId.get(id))
  }

  return { products: chosen, rejected: [...rejected] }
}

/**
 * Rewrite a reply with the model.
 *
 * @returns {Promise<string|null>} improved reply, or null to keep the local one.
 *   Every error path returns null — the caller treats null as "use what we
 *   already had", which is why this never throws.
 */
/** Wait, and report how long, before retrying a rate-limited request. */
const backoff = (retryAfterHeader) =>
  new Promise((resolve) => {
    const header = Number(retryAfterHeader)
    /* Honour the provider's own hint when it gives one; otherwise a short fixed
       pause. Bounded so a hostile or mistaken header cannot stall a shopper. */
    const ms = Number.isFinite(header) && header > 0
      ? Math.min(header * 1000, 5000)
      : 1200
    setTimeout(() => resolve(ms), ms)
  })

/**
 * One request to the provider, with the compatibility fallbacks.
 *
 * Shared by phrasing and selection so both modes behave identically on 429s,
 * timeouts, unsupported `response_format`, and a truncated JSON object.
 *
 * @returns {Promise<string|null>} raw completion text, or null on any failure.
 */
const request = async (messages, { schema }) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeoutMs)

  const payload = (useJson, maxTokens = config.maxTokens) => ({
    model: config.model,
    messages,
    temperature: config.temperature,
    top_p: config.topP,
    /* `max_completion_tokens` is the current OpenAI parameter name. Verified
       against Groq that it is enforced exactly like the older `max_tokens`:
       both fail identically with `json_validate_failed` when the ceiling is
       too small to close the JSON object. */
    max_completion_tokens: maxTokens,
    reasoning_effort: reasoningEffort,
    stream: false,
    ...(useJson ? { response_format: { type: 'json_schema', json_schema: schema } } : {}),
  })

  const call = async (useJson, maxTokens) =>
    fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(payload(useJson, maxTokens)),
      signal: controller.signal,
    })

  try {
    const wantJson = config.jsonMode && structuredSupported !== false
    let res = await call(wantJson)
    /* Whether this response actually arrived as a JSON envelope. The retry
       below changes the answer from the server, so the parser has to follow
       it — parsing a plain-text reply as JSON would discard a good answer. */
    let usedJson = wantJson

    /* Not every OpenAI-compatible endpoint accepts response_format. Retry once
       without it, and disable it for the life of the process so we stop paying
       a rejected request per message.

       The status alone is not enough evidence. Groq intermittently answers
       400/422 for reasons unrelated to the schema, and treating those as
       "unsupported" turned one transient blip into a permanent silent
       downgrade. Only an error that names response_format / json_schema /
       structured output counts. */
    if (!res.ok && wantJson && (res.status === 400 || res.status === 422)) {
      let detail = ''
      let body = null
      try {
        body = await res.json()
        detail = JSON.stringify(body?.error || body || {}).slice(0, 300)
      } catch {
        detail = '(unreadable error body)'
      }

      if (/response_format|json_schema|structured output|schema/i.test(detail)) {
        structuredSupported = false
        usedJson = false
        console.warn(
          `[ai] provider does not support structured output (${res.status} ` +
            `${detail}); retrying without response_format`,
        )
        res = await call(false)
      } else if (/json_validate_failed|failed_generation/i.test(detail)) {
        /* The model ran out of budget mid-object and could not close the JSON.
           That is a token problem, not an unsupported-schema problem, so
           structured output stays on and the retry simply gives it room. */
        const bigger = config.maxTokens * 2
        console.warn(
          `[ai] groq could not finish the JSON within ${config.maxTokens} tokens; ` +
            `retrying with ${bigger}`,
        )
        res = await call(true, bigger)
      } else {
        console.warn(
          `[ai] groq returned ${res.status} for an unrelated reason ` +
            `(${detail}); structured output left enabled, using local reply`,
        )
        return null
      }
    }

    if (!res.ok) {
      /* 429 is worth distinguishing in logs — it is the one status that means
         "working as intended, just too much traffic". */
      if (res.status === 429) {
        /* In API mode every message costs a call, where the other modes answer
           many questions locally and spend a call only on the rest. That makes
           rate limits bite much harder here, and the caller has nothing to fall
           back on that the shopper would recognise as the assistant. One short
           wait and retry recovers the common case; anything still limited is
           reported so the caller can degrade visibly. */
        const waited = await backoff(res.headers?.get?.('retry-after'))
        console.warn(`[ai] groq rate limited; retried after ${waited}ms`)
        res = await call(wantJson)
      }

      if (!res.ok) {
        const detail = res.status === 429 ? 'rate limited' : `status ${res.status}`
        console.warn(`[ai] groq declined (${detail}); using local reply`)
        return null
      }
    }

    const data = await res.json()
    const content = data?.choices?.[0]?.message?.content

    if (!content?.trim()) {
      console.warn('[ai] groq returned an empty completion; using local reply')
      return null
    }

    return { content, usedJson }
  } catch (err) {
    /* AbortError on timeout, TypeError on DNS/offline. Neither is worth
       surfacing to the shopper — the local reply is already correct. */
    const reason = err?.name === 'AbortError' ? 'timed out' : err?.message || 'failed'
    console.warn(`[ai] groq ${reason}; using local reply`)
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Rewrite a reply with the model. */
export const improve = async (message, context = {}) => {
  if (!isEnabled()) return null
  if (typeof fetchImpl !== 'function') return null

  /* Belt-and-braces with the caller's filter: refuse to send an empty
     grounding block rather than let the model improvise from nothing.
     Policy questions are the exception — they legitimately have no products,
     and their grounding is the store policy text supplied below. */
  const hasProducts = Array.isArray(context.products) && context.products.length > 0
  const hasPolicy = context.meta?.kind === 'policy'
  if (!hasProducts && !context.reason && !hasPolicy) return null

  const messages = buildMessages(message, context)
  if (!messages) return null

  const raw = await request(messages, { schema: REPLY_SCHEMA })
  if (!raw) return null

  const reply = extractReply(raw.content, raw.usedJson)
  if (!reply) {
    console.warn('[ai] groq reply did not match the expected shape; using local reply')
    return null
  }

  return normalise(reply) || null
}

/**
 * API mode: the model answers, from the whole catalogue.
 *
 * The local engine is not consulted at all — no intent parsing, no BM25, no
 * scope gate, no templated responder. The caller passes the full catalogue and
 * gets back the reply plus the products to show.
 *
 * Ids are still validated against that catalogue. That is not "running
 * locally" — it is refusing to hand the UI a link to a product that does not
 * exist, which would render a broken card and a 404 on click.
 *
 * @returns {Promise<{reply, products, rejected}|null>} null on any failure.
 */
export const answerWithModel = async (message, { catalogue = [], categories = [], history = [] } = {}) => {
  if (!isEnabled() || typeof fetchImpl !== 'function') return null
  if (!catalogue.length) {
    console.warn('[ai] api mode skipped: catalogue is empty')
    return null
  }

  const messages = buildMessages(
    message,
    { products: catalogue, categories, history, storePolicy: STORE_POLICY },
    { apiMode: true, selecting: true },
  )

  const raw = await request(messages, { schema: SELECT_SCHEMA })
  if (!raw) return null

  if (!raw.usedJson) {
    const reply = extractReply(raw.content, false)
    return reply ? { reply: normalise(reply), products: null, rejected: [] } : null
  }

  let parsed
  try {
    parsed = JSON.parse(stripFences(String(raw.content).trim()))
  } catch {
    console.warn('[ai] api mode reply was not valid JSON')
    return null
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.reply !== 'string') {
    console.warn('[ai] api mode reply was malformed')
    return null
  }
  if (!Array.isArray(parsed.productIds)) {
    console.warn('[ai] api mode reply had no productIds')
    return null
  }

  const reply = parsed.reply.trim()
  if (!reply) return null

  const { products, rejected } = validateSelection(parsed.productIds, catalogue)
  if (rejected.length) {
    console.warn(`[ai] api mode: model returned ${rejected.length} id(s) not in the catalogue; discarded`)
  }

  return { reply: normalise(reply), products, rejected }
}

/**
 * Let the model write the reply *and* choose which products to show.
 *
 * Only ids present in `pool` survive (see validateSelection), so the model
 * gains judgement over the candidate list without gaining the ability to
 * invent a product.
 *
 * @returns {Promise<{reply: string, products: object[], rejected: string[]}|null>}
 *   null on any failure — the caller keeps the local reply and local results.
 */
export const choose = async (message, context = {}) => {
  if (!isEnabled() || typeof fetchImpl !== 'function') return null

  const pool = Array.isArray(context.candidates)
    ? context.candidates
    : Array.isArray(context.products)
      ? context.products
      : []

  /* With nothing to choose from there is no selection to make, and an empty
     grounding block is exactly the case that produces invented answers. */
  if (!pool.length) return null

  const messages = buildMessages(message, { ...context, candidates: pool }, { selecting: true })
  if (!messages) return null

  const raw = await request(messages, { schema: SELECT_SCHEMA })
  if (!raw) return null

  /* Without structured output there is no id list to trust, so this mode
     degrades to plain phrasing rather than guessing which products ran. Checked
     before parsing: the body is prose, not JSON, and attempting to parse it
     would discard a perfectly good reply. */
  if (!raw.usedJson) {
    const reply = extractReply(raw.content, false)
    return reply ? { reply: normalise(reply), products: null, rejected: [] } : null
  }

  let parsed
  try {
    parsed = JSON.parse(stripFences(String(raw.content).trim()))
  } catch {
    console.warn('[ai] groq selection was not valid JSON; keeping local results')
    return null
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.reply !== 'string') {
    console.warn('[ai] groq selection was malformed; keeping local results')
    return null
  }

  /* A missing or non-array productIds is treated as a failure rather than an
     empty selection. The strict schema makes it impossible from a compliant
     provider, but reading it as "show nothing" would silently hide the whole
     catalogue on a shape change. */
  if (!Array.isArray(parsed.productIds)) {
    console.warn('[ai] groq selection had no productIds; keeping local results')
    return null
  }

  const reply = parsed.reply.trim()
  if (!reply) return null

  const { products, rejected } = validateSelection(parsed.productIds, pool)
  if (rejected.length) {
    /* Worth a log line: if this ever fires, the model is returning ids that do
       not exist, which is the failure mode selection mode is meant to make
       harmless. */
    console.warn(
      `[ai] groq returned ${rejected.length} unknown product id(s); discarded`,
    )
  }

  return { reply: normalise(reply), products, rejected }
}