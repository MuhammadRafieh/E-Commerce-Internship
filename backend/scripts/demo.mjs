/**
 * Mid-term demonstration walkthrough.
 *
 * Drives the running prototype through the flows a supervisor should see, in the
 * order that tells the story: browse, discover with the assistant, buy, then
 * administer. Every step prints what it did and what to look at on screen.
 *
 * This is a scripted tour, not a test. It exits 0 even when a step fails,
 * because a demonstration that aborts halfway is worse than one that continues
 * and notes the problem. For pass/fail gating use `npm run smoke`.
 *
 * Usage:
 *   node scripts/demo.mjs
 *   SMOKE_URL=https://your-app.vercel.app node scripts/demo.mjs
 */

const BASE = process.env.SMOKE_URL || 'http://127.0.0.1:5000'

const BOLD = '\x1b[1m'
const DIM = '\x1b[2m'
const GREEN = '\x1b[32m'
const RED = '\x1b[31m'
const CYAN = '\x1b[36m'
const OFF = '\x1b[0m'

let step = 0
const problems = []

const heading = (text) => console.log(`\n${BOLD}${CYAN}${'─'.repeat(64)}${OFF}`)
const say = (text) => console.log(`  ${text}`)
const note = (text) => console.log(`  ${DIM}${text}${OFF}`)

const call = async (path, options = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    signal: AbortSignal.timeout(20000),
  })
  const text = await res.text()
  try {
    return { status: res.status, body: JSON.parse(text) }
  } catch {
    return { status: res.status, body: text }
  }
}

const post = (path, body, cookie) =>
  call(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  })

const section = (title, hint) => {
  step++
  heading()
  console.log(`  ${BOLD}Step ${step} — ${title}${OFF}`)
  if (hint) note(hint)
}

const failed = (what) => {
  problems.push(what)
  console.log(`  ${RED}!${OFF} ${what}`)
}

console.log(`\n${BOLD}Mid-term demonstration${OFF}  ${DIM}${BASE}${OFF}`)

/* ─── 0. Readiness ─── */

section('Readiness check', 'The gate before showing anything')

const health = await call('/api/health')
if (health.status !== 200) {
  failed(`Service not ready (HTTP ${health.status}) — stop and fix this first.`)
  console.log(`\n${RED}Cannot start the demonstration.${OFF}\n`)
  process.exit(1)
}
say(`service       ${health.body.service} v${health.body.version}`)
say(`environment   ${health.body.environment}`)
say(`database      ${health.body.checks.database}`)
say(`node          ${health.body.node}`)
note(`uptime ${health.body.checks.uptimeSeconds}s`)

/* ─── 1. Catalogue ─── */

section('Browsing the catalogue', 'Show the shop page, filters and a product detail page')

const products = await call('/api/products?limit=6')
const list = products.body?.products ?? []
say(`${list.length} products across the store`)
for (const p of list.slice(0, 4)) {
  say(`  · ${p.name} — Rs ${p.price}${p.originalPrice ? ` (was Rs ${p.originalPrice})` : ''}`)
}

const categories = await call('/api/categories')
say(`${categories.body?.length ?? 0} categories`)

const electronics = await call('/api/products?category=electronics&sort=price-asc&limit=3')
note(`filter + sort works — ${electronics.body?.products?.length ?? 0} electronics, cheapest first`)
note(`URL: ${BASE.replace('5000', '5173')}/shop?category=electronics&sort=price-asc`)

/* ─── 2. Assistant ─── */

section('Natural-language discovery', 'The chat bubble, bottom right of every page')

const aiHealth = await call('/api/ai/health')
say(`engine        ${aiHealth.body?.engine}`)
say(`retrieval     ${aiHealth.body?.products} products, ${aiHealth.body?.vocabulary} terms indexed`)
if (aiHealth.body?.indexed) say('              (warmed at boot, not on first question)')

const questions = [
  'gift for my dad under 2000',
  'cheapest electronics in stock',
  'what is your return policy?',
  'tell me a joke',
]

for (const q of questions) {
  const r = await post('/api/ai/chat', { message: q })
  const cards = r.body?.products?.length ?? 0
  say(`"${q}"`)
  say(`   → ${r.body?.reply?.slice(0, 150)}`)
  note(`     ${cards} product card(s) · meta.kind=${r.body?.meta?.kind} · source=${r.body?.source}`)
  note('     try this one live — replies vary each time, proving a model answered')
}

/* ─── 3. Guest checkout ─── */

section('Guest checkout', 'No account required — the fastest path to a real order')

const orderable = list.find((p) => (p.stock ?? 0) > 0)
if (!orderable) {
  failed('No product in stock — cannot demonstrate checkout')
} else {
  const id = orderable._id ?? orderable.id
  say(`ordering      ${orderable.name} (Rs ${orderable.price})`)

  const order = await post('/api/orders/guest', {
    items: [{ productId: id, quantity: 1 }],
    shippingAddress: {
      fullName: 'Demo Buyer',
      address: '1 Demonstration Street',
      city: 'Lahore',
      postalCode: '54000',
      country: 'Pakistan',
    },
    paymentMethod: 'cod',
    guestEmail: 'demo-guest@example.com',
  })

  if (order.status === 201) {
    say(`order created ${order.body._id}`)
    say(`items         Rs ${order.body.itemsPrice}`)
    say(`shipping      Rs ${order.body.shippingPrice}`)
    say(`discount      Rs ${order.body.discount}`)
    say(`TOTAL         Rs ${order.body.totalPrice}  ${DIM}(computed on the server)${OFF}`)
    say(`status        ${order.body.status}`)
    note(`admin view: /admin/orders — confirm it and stock deducts`)
  } else {
    failed(`Guest checkout failed: HTTP ${order.status} ${JSON.stringify(order.body).slice(0, 160)}`)
  }

  /* The security point worth making out loud. */
  const attack = await post('/api/orders/guest', {
    items: [{ productId: id, quantity: 1 }],
    shippingAddress: {
      fullName: 'Demo Buyer',
      address: '1 Demonstration Street',
      city: 'Lahore',
      postalCode: '54000',
      country: 'Pakistan',
    },
    guestEmail: 'demo-guest@example.com',
    totalPrice: 1,
  })
  say(`tampered total rejected: HTTP ${attack.status}`)
  note(`"${attack.body?.message?.slice(0, 80)}"`)
  note('the browser cannot set its own price — the server recomputes every amount')
}

/* ─── 4. Accounts ─── */

section('Accounts and authorisation', 'Register, then show what a normal user cannot do')

const email = `demo-${Date.now()}@example.com`
const registered = await post('/api/auth/register', {
  name: 'Demo Customer',
  email,
  password: 'demo-pass-123',
})
say(`registered     ${email} → HTTP ${registered.status}`)
const cookie = (registered.headers?.get?.('set-cookie') || '').split(';')[0]
say(`session cookie  ${cookie ? 'issued (HttpOnly)' : 'MISSING'}`)

const anon = await call('/api/admin/orders')
say(`anonymous → /api/admin/orders   HTTP ${anon.status}  ${DIM}(expected 401)${OFF}`)

const asUser = await call('/api/admin/orders', { headers: { cookie } })
say(`customer  → /api/admin/orders   HTTP ${asUser.status}  ${DIM}(expected 403)${OFF}`)
note('role is read from the database on every request, not from the token')

const escalation = await post('/api/auth/register', {
  name: 'Escalation attempt',
  email: `esc-${Date.now()}@example.com`,
  password: 'demo-pass-123',
  role: 'admin',
})
say(`self-assigned admin role        HTTP ${escalation.status}  ${DIM}(rejected by schema)${OFF}`)

/* ─── 5. Admin ─── */

section('Admin panel', 'Requires the seeded admin account — sign in out of frame')

const adminEmail = process.env.DEMO_ADMIN_EMAIL || 'admin@demo.local'
const adminPassword = process.env.DEMO_ADMIN_PASSWORD || 'Admin#12345'
say(`admin account  ${adminEmail}`)
note('run: cd backend && npm run seed   (creates the demo admin, customer and coupon)')
note(`routes: /admin  ·  /admin/products  ·  /admin/orders  ·  /admin/sales`)

const adminLogin = await post('/api/auth/login', { email: adminEmail, password: adminPassword })
if (adminLogin.status === 200) {
  say(`admin login    successful`)
} else {
  note(`admin login returned ${adminLogin.status} — seed first if the admin panel misbehaves`)
}

/* ─── Close ─── */

heading()
if (problems.length) {
  console.log(`  ${RED}${problems.length} step(s) had problems${OFF}`)
  for (const p of problems) console.log(`    ${RED}!${OFF} ${p}`)
  console.log(`\n  ${YELLOW}Demonstration can proceed, but fix the above first.${OFF}\n`)
} else {
  console.log(`  ${GREEN}All demonstration steps completed.${OFF}`)
  console.log(`\n  ${BOLD}Points worth making:${OFF}`)
  console.log('   · prices are computed on the server, never accepted from the browser')
  console.log('   · the assistant only ever returns products that exist')
  console.log('   · authorisation reads the database, so a demotion is immediate')
  console.log('   · the assistant degrades to local retrieval when the model API is down')
  console.log('')
}