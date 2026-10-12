/**
 * Topic scope detection.
 *
 * The engine's default failure mode is to *find something anyway*: "tell me a
 * joke" matched loose words in product copy and returned a product list, which
 * reads as broken rather than as a decline. Retrieval should only be attempted
 * when the message plausibly refers to the store.
 *
 * The test is deliberately two-sided. A message is off-topic when it has no
 * shopping signal AND it looks like a request for something the store cannot
 * provide. Requiring both keeps false positives down: "show me a black t-shirt
 * under 500" has no obvious shopping keyword like "buy", but it has a category
 * and a price, so it is clearly in scope and must never be declined.
 *
 * This runs before retrieval on purpose. Catching it here costs no database
 * query and no LLM call, and keeps the behaviour identical whether or not
 * GROQ_API_KEY is set — the prompt alone cannot be relied on for this.
 */

/**
 * Word-level phrase matching.
 *
 * Plain `includes` is wrong in both directions. Substring matching made
 * "deliver" miss "delivery", and would match "rain" inside "training"; a
 * substring test is also why "write a python function" slipped past a
 * "write a function" entry. Comparing whole words with a prefix tolerance
 * handles ordinary inflection without needing a stemmer:
 * deliver/delivery, ship/shipping, return/returns, track/tracking.
 *
 * A word matches when the catalogue word is a prefix of the text word and the
 * text word is not dramatically longer, which allows "ship" -> "shipping" but
 * not "ship" -> "shipment".
 */
const MAX_INFLECTION = 4

const wordsOf = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

const wordMatches = (textWord, needle) =>
  textWord === needle ||
  (textWord.startsWith(needle) && textWord.length - needle.length <= MAX_INFLECTION)

/** True when every word of `phrase` appears in `textWords`, in any order. */
const phraseMatches = (textWords, phraseWords) =>
  phraseWords.every((pw) => textWords.some((tw) => wordMatches(tw, pw)))

const matchesAny = (textWords, phrases) =>
  phrases.some((p) => phraseMatches(textWords, wordsOf(p)))

/* Requests a storefront has no answer for. Kept to unambiguous cases: a vague
   entry here would decline a legitimate shopping question, which is far worse
   than answering an odd one. */
const OUT_OF_SCOPE_PHRASES = [
  // Weather
  'weather', 'raining', 'rain', 'forecast', 'snowing', 'humidity',
  // Time and date
  'time', 'date', 'day', 'year', 'month', 'calendar',
  // Trivia and general knowledge
  'joke', 'make me laugh', 'president', 'capital of', 'population of',
  'who invented', 'who won', 'tell me about', 'explain how',
  'meaning of life', 'trivia', 'fun fact',
  // News and current events
  'news', 'election', 'match score', 'score today', 'stock market today',
  // Math
  'calculate', 'solve', 'sum of', 'square root', 'percentage of',
  // Code and technical help. Deliberately multi-word only.
  //
  // Bare 'code', 'program', 'script', 'function' and 'algorithm' are NOT
  // listed: the store sells "The Art of Clean Code - Hardcover", and single
  // word entries made that product unfindable. A decline costs a real sale;
  // an answered odd question costs nothing.
  'write a function', 'write code', 'write a script', 'write a program',
  'debug this', 'debug my code', 'unit test', 'code snippet', 'regex help',
  'regex', 'this regex',
  'stack trace', 'api key', 'compile error', 'sort a list', 'reverse a string',
  // Personal and social
  'how are you', 'who are you', 'what are you', 'your name', 'are you a bot',
  'are you human', 'are you ai', 'are you a robot', 'are you real',
  'good morning', 'good evening', 'good night', 'how are things',
  // Advice the store must not give
  'invest', 'medical', 'symptoms', 'diagnos', 'prescription', 'legal advice',
  'lawsuit',
]

/* Words that, on their own, mean the shopper is talking about the store.
   Used as a rescue: a message containing any of these is never declined, even
   if it also trips an out-of-scope phrase ("show me sale items, not the
   weather"). */
const SHOPPING_ANCHORS = [
  'store', 'shop', 'product', 'products', 'item', 'items', 'stock', 'price',
  'prices', 'cheap', 'cheaper', 'expensive', 'cost', 'costs', 'buy', 'order',
  'sell', 'sale', 'deal', 'deals', 'discount', 'shipping', 'delivery',
  'deliver', 'return', 'review', 'reviews', 'rating', 'brand', 'size', 'color',
  'colour', 'material', 'gadget', 'gadgets', 'accessory', 'accessories',
  'gift', 'gifts', 'present', 'cart', 'checkout', 'payment', 'refund',
  'available', 'category', 'budget', 'recommend', 'wear', 'wearable',
]

/* Questions about the store itself — shipping, returns, hours. These are in
   scope even though they name no product, because answering "we ship
   nationwide" beats "I can only help with products". */
const POLICY_QUESTIONS = [
  'ship', 'shipping', 'delivery', 'deliver', 'arrive', 'return', 'returns',
  'refund', 'exchange', 'warranty', 'payment', 'pay', 'checkout', 'cash',
  'card', 'invoice', 'track', 'cancel', 'coupon', 'promo code', 'discount code',
  'voucher', 'hours', 'open', 'closing', 'address', 'contact', 'support',
  'order status',
]

/**
 * @param {string} text normalised message text
 * @returns {{ offTopic: boolean, reason: string|null, kind: string|null }}
 */
export const classifyScope = (text) => {
  const raw = String(text || '').trim()
  if (!raw) return { offTopic: false, reason: null, kind: null }

  const w = wordsOf(raw)

  /* A policy question is about shopping, not about the world. */
  if (matchesAny(w, POLICY_QUESTIONS)) {
    return { offTopic: false, reason: null, kind: 'policy' }
  }

  /* An explicit shopping anchor always wins. Checked before the out-of-scope
     list so "do you sell rain jackets" is treated as a shopping question. */
  if (matchesAny(w, SHOPPING_ANCHORS)) {
    return { offTopic: false, reason: null, kind: null }
  }

  const reason = OUT_OF_SCOPE_PHRASES.find((p) => phraseMatches(w, wordsOf(p)))
  if (reason) {
    return { offTopic: true, reason, kind: 'out-of-scope' }
  }

  return { offTopic: false, reason: null, kind: null }
}

/** True when the message asks about the store rather than its products. */
export const isPolicyQuestion = (text) => classifyScope(text).kind === 'policy'

/* Acknowledgements and pleasantries. These are not off-topic — they are on
   topic and carry no request — but they must not trigger a product list.
   "ok thanks" was returning six cards, which reads like the bot ignored the
   message and started selling. */
const SOCIAL_PHRASES = [
  'thanks', 'thank you', 'thanks a lot', 'thank u', 'ta', 'cheers',
  'bye', 'goodbye', 'good night', 'see you', 'take care', 'later',
  'ok', 'okay', 'k', 'cool', 'nice', 'great', 'perfect', 'awesome', 'sounds good',
  'got it', 'understood', 'no thanks', 'never mind', 'nevermind', 'nvm',
]

/** True for "thanks", "bye", "ok" — a reply that needs no search. */
export const isSocial = (text) => {
  const w = wordsOf(text)
  if (!w.length) return false
  /* Matched word-by-word rather than as phrases, so "thank you!" and "thank
     you so much" are both caught. Safe to accept single words because the
     whole message has to be chit-chat: "you" alone qualifies, but
     "show me something for you" does not. */
  const chitChat = new Set([
    ...SOCIAL_PHRASES.flatMap((p) => wordsOf(p)),
    'you', 'u', 'so', 'much', 'very', 'yes', 'no', 'sure', 'pls', 'please',
    'alright', 'right', 'sounds', 'good', 'helped', 'bye', 'bye-bye', 'hi',
    'hello', 'hey', 'tysm', 'ty', 'welcome',
  ])
  return w.every((word) => chitChat.has(word))
}

/**
 * The reply for a declined message. Templates rather than a fixed string so
 * repeated misfires do not read as a stuck bot.
 */
const DECLINE_VARIANTS = [
  'I can only help with products in this store. Try asking me to find something, or browse the Shop page.',
  "That's outside what I can do. I'm a shopping assistant, so ask me about products, prices, or what's in stock.",
  "I don't have an answer for that one. Ask me to find a product and I'll search the store for you.",
]

const SOCIAL_REPLIES = [
  'Happy to help. Ask me anything else you would like to find.',
  "Anytime. I'm here if you want to look at anything else.",
  'Glad I could help. Let me know if there is anything else you need.',
]

/* A goodbye gets a goodbye. "Happy to help" in reply to "bye" reads as though
   the bot did not understand. */
const FAREWELL_REPLIES = [
  'Goodbye. Thanks for shopping with us.',
  'Bye. Come back any time you need something.',
  'See you. Have a good one.',
]

const FAREWELL_WORDS = ['bye', 'goodbye', 'later', 'night', 'farewell', 'ciao']

/**
 * Reply to a message that carries no request.
 *
 * @param {string} text the shopper's message, used both to pick a farewell and
 *   as a deterministic seed so repeated identical messages do not flip wording.
 */
export const socialReply = (text = '') => {
  const raw = String(text || '')
  const farewell = wordsOf(raw).some((w) =>
    FAREWELL_WORDS.some((f) => wordMatches(w, f)),
  )
  const list = farewell ? FAREWELL_REPLIES : SOCIAL_REPLIES
  return list[Math.abs([...raw].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)) % list.length]
}

export const declineReply = (seed = 0) =>
  DECLINE_VARIANTS[Math.abs(Math.floor(Number(seed) || 0)) % DECLINE_VARIANTS.length]

export const STORE_POLICY = `Store policy (answer briefly and only if asked):
- Shipping is available across Pakistan. Delivery takes 3-5 working days.
- Cash on delivery is available. Card and mobile wallet payments are accepted at checkout.
- Returns are accepted within 7 days of delivery, on unused items with original packaging.
- Every order is covered by a 1-week warranty against manufacturing defects.
- Customer support is available 9am-8pm, seven days a week.`