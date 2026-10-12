/**
 * Proves the price-tampering fix, and would have proved the vulnerability.
 *
 * Before the fix, this sent `itemsPrice` / `totalPrice` and the server wrote
 * them straight to the database on an unauthenticated route. A Rs 15,000
 * necklace was recorded as a Rs 1 order.
 *
 * Run against a live server: node backend/scripts/prove-price-tampering.mjs
 */
const BASE = 'http://127.0.0.1:5000'

const catalogue = await (await fetch(`${BASE}/api/products?limit=10`)).json()
const target = catalogue.products.find((p) => p.price > 1000)
const productId = target._id || target.id

console.log(`Product : ${target.name}`)
console.log(`Real cost: Rs ${target.price}`)
console.log(`Stock    : ${target.stock}\n`)

const address = {
  fullName: 'Test Buyer',
  address: '1 Test St',
  city: 'Lahore',
  postalCode: '54000',
  country: 'Pakistan',
}

/* What a legitimate client sends: what it wants, not what it costs. */
const legitimate = {
  items: [{ productId, quantity: 1 }],
  shippingAddress: address,
  paymentMethod: 'cod',
  guestEmail: 'test@example.com',
}

const post = async (payload) => {
  const res = await fetch(`${BASE}/api/orders/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return { status: res.status, body: await res.json() }
}

/* 1. A legitimate order. */
const ok = await post(legitimate)
console.log('1. legitimate order')
console.log(`   status ${ok.status}`)
if (ok.status === 201) {
  console.log(`   server computed totalPrice = Rs ${ok.body.totalPrice}`)
  const matches = Number(ok.body.totalPrice) === Number(target.price)
  console.log(`   ${matches ? 'OK' : 'MISMATCH'} — matches the real price`)
  if (!matches) process.exitCode = 1
} else {
  console.log(`   FAILED: ${JSON.stringify(ok.body).slice(0, 160)}`)
  process.exitCode = 1
}

/* 2. The attack: the same order with the price overwritten. */
console.log('\n2. tampered order (client asserts a Rs 1 total)')
const attack = await post({
  ...legitimate,
  itemsPrice: 0,
  shippingPrice: 0,
  discount: 0,
  totalPrice: 1,
})
console.log(`   status ${attack.status}`)
console.log(`   ${JSON.stringify(attack.body).slice(0, 200)}`)

if (attack.status === 201 && Number(attack.body.totalPrice) === 1) {
  console.log('   VULNERABLE — the Rs 1 total was accepted.')
  process.exitCode = 1
} else if (attack.status === 400) {
  console.log('   BLOCKED — rejected by validation before any handler ran.')
} else {
  console.log('   BLOCKED.')
}

/* 3. A client that omits prices but asks for a huge quantity. */
console.log('\n3. quantity overflow (10x the stock)')
const overflow = await post({
  ...legitimate,
  items: [{ productId, quantity: target.stock + 50 }],
})
console.log(`   status ${overflow.status} — ${overflow.body.message ?? ''}`)
if (overflow.status === 201) {
  console.log('   VULNERABLE — oversold.')
  process.exitCode = 1
}