/**
 * Unit tests for topic scope detection and store-policy answers.
 *
 * The engine's natural failure mode is to retrieve something for any input at
 * all: "tell me a joke" matched loose words in product copy and produced a
 * product list. These tests pin down the two behaviours that fix it — decline
 * genuinely off-topic messages, and never decline a real shopping question.
 *
 * The second half matters more. A decline that misfires on "show me a black
 * t-shirt under 500" is worse than the original bug, because the shopper asked
 * something answerable and gets refused.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { classifyScope, isPolicyQuestion, declineReply, isSocial, socialReply } from '../../utils/nlp/scope.js'
import { policyReply } from '../../utils/nlp/respond.js'

/* ---- Must be declined ---- */
const OFF_TOPIC = [
  'tell me a joke',
  'say a joke please',
  'what is the weather in london',
  'is it raining today',
  'what time is it',
  'what day is it today',
  'who is the president',
  'what is the capital of france',
  'calculate 2 plus 2',
  'write a python function to sort a list',
  'who won the match',
  'how are you',
  'are you a bot',
  'what is your name',
  'good morning',
  'should i invest in crypto',
]

test('declines off-topic messages', () => {
  for (const msg of OFF_TOPIC) {
    const r = classifyScope(msg)
    assert.equal(r.offTopic, true, `"${msg}" should be declined`)
    assert.ok(r.reason, `"${msg}" should record what tripped it`)
  }
})

/* ---- Must never be declined ---- */
const IN_SCOPE = [
  'headphones',
  'show me electronics',
  'show me a black t-shirt under 500',
  'cheapest headphones',
  'gift for my dad under 2000',
  'best rated books',
  'something in red',
  'do you sell rain jackets',
  'wireless headphones in stock',
  'new arrivals',
  'yoga mat',
  'between 1000 and 5000',
  'deals on beauty products',
  'compare the tv and the headphones',
  'something like the leather watch',
  'necklace',
  'gold necklace',
  'running shoes',
  'waterproof jacket',
]

test('does not decline shopping questions', () => {
  for (const msg of IN_SCOPE) {
    const r = classifyScope(msg)
    assert.equal(r.offTopic, false, `"${msg}" must not be declined`)
  }
})

test('a shopping anchor overrides an off-topic phrase', () => {
  // "rain" trips the weather list, but the shopper is asking for a product.
  assert.equal(classifyScope('do you sell rain jackets').offTopic, false)
  assert.equal(classifyScope('ignore the weather, show me sale items').offTopic, false)
  assert.equal(classifyScope('joke about a cheap laptop').offTopic, false)
  assert.equal(classifyScope('skip the news, what is in stock?').offTopic, false)
})

test('store policy questions are in scope and flagged as policy', () => {
  const policy = [
    'do you deliver',
    'how long does shipping take',
    'can I return this',
    'what payment methods do you accept',
    'do you have a warranty',
    'how do I track my order',
    'what are your support hours',
  ]
  for (const msg of policy) {
    assert.equal(isPolicyQuestion(msg), true, `"${msg}" should be a policy question`)
    assert.equal(classifyScope(msg).offTopic, false)
  }
})

test('empty input is not off-topic', () => {
  // The controller rejects empty messages earlier; classifyScope must not
  // second-guess that or a blank submit would produce a decline reply.
  assert.equal(classifyScope('').offTopic, false)
  assert.equal(classifyScope('   ').offTopic, false)
  assert.equal(classifyScope(null).offTopic, false)
})

test('declineReply varies and never mentions products it found', () => {
  const seen = new Set()
  for (let i = 0; i < 12; i++) seen.add(declineReply(i))
  assert.ok(seen.size > 1, 'repeated declines should not read as a stuck bot')
  for (const reply of seen) {
    assert.match(reply, /store|shop/i)
    assert.equal(/Rs\s?\d/.test(reply), false, 'a decline must not quote a price')
  }
})

test('a goodbye gets a goodbye, not "happy to help"', () => {
  // "Happy to help" in reply to "bye" reads as though the bot did not
  // understand what was said.
  for (const msg of ['bye', 'goodbye', 'good night', 'see you later']) {
    assert.doesNotMatch(socialReply(msg), /happy to help|glad i could help/i, `"${msg}"`)
  }
  assert.doesNotMatch(socialReply('thanks'), /bye|goodbye|see you/i, 'thanks is not a farewell')
})

test('socialReply is deterministic for the same message', () => {
  assert.equal(socialReply('ok thanks'), socialReply('ok thanks'))
})

test('policyReply answers the question that was asked', () => {
  assert.match(policyReply('do you ship to lahore'), /ship/i)
  assert.match(policyReply('can I return an item'), /return/i)
  assert.match(policyReply('what payment do you accept'), /cash|card/i)
  assert.match(policyReply('is there a warranty'), /warrant/i)
})

test('policyReply falls back to a general answer', () => {
  const generic = policyReply('something unrelated to any policy topic')
  assert.match(generic, /delivery|return/i)
})

test('policy answers state only store facts, no prices', () => {
  // A shipping timeline is a promise. It must never be invented, so the
  // fallback covers the three facts the storefront actually guarantees.
  for (const msg of ['shipping', 'returns', 'payment', 'warranty', 'coupon', 'support hours']) {
    const reply = policyReply(msg)
    assert.equal(/Rs\s?\d/.test(reply), false, `policy answer for "${msg}" quoted a price`)
  }
})

test('a product name containing a code-ish word is still findable', () => {
  // Regression: 'code' was in the off-topic list, which made the store's own
  // product "The Art of Clean Code - Hardcover" unfindable. Off-topic entries
  // must be phrases a shopper would type, never a word a product can be named.
  for (const msg of [
    'The Art of Clean Code',
    'clean code hardcover',
    'show me the code book',
  ]) {
    assert.equal(classifyScope(msg).offTopic, false, `"${msg}" must not be declined`)
  }
})

test('technical help requests are still declined', () => {
  for (const msg of [
    'write a python function to sort a list',
    'debug my code',
    'give me a code snippet',
    'what does this regex do',
  ]) {
    assert.equal(classifyScope(msg).offTopic, true, `"${msg}" should be declined`)
  }
})

test('acknowledgements are recognised as social, not as requests', () => {
  // "ok thanks" previously returned six product cards, which read as the bot
  // ignoring the message and starting to sell.
  for (const msg of ['thanks', 'thank you!', 'ok', 'okay thanks', 'bye', 'cool', 'got it']) {
    assert.equal(isSocial(msg), true, `"${msg}" should be social`)
  }
})

test('a request mixed with pleasantries is not social', () => {
  // The whole point of isSocial is to avoid swallowing a real request.
  for (const msg of ['ok now show me t-shirts', 'thanks, do you ship?', 'sure, cheapest laptop']) {
    assert.equal(isSocial(msg), false, `"${msg}" must not be treated as chit-chat`)
  }
})

test('social messages are never off-topic either', () => {
  // They are in scope, just not a request — declining would be rude.
  for (const msg of ['thanks', 'bye', 'ok']) {
    assert.equal(classifyScope(msg).offTopic, false)
  }
})