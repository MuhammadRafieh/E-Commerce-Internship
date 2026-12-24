# E-Commerce Internship

Full-stack e-commerce platform built with the PERN stack (PostgreSQL on Neon, Express, React, Node.js) featuring Stripe Checkout payments, JWT authentication, and a protected admin panel.

## Tech Stack

| Layer       | Technology                                      |
| ----------- | ----------------------------------------------- |
| Frontend    | React 18, Vite, TailwindCSS, Framer Motion      |
| Backend     | Node.js, Express, pg (raw SQL)                  |
| Database    | PostgreSQL (Neon in production)                 |
| Auth        | JWT (bcryptjs + jsonwebtoken)                   |
| Email       | Nodemailer (password reset)                     |
| AI          | Local NLP engine (BM25 + intent parsing)       |
| Payments    | Stripe Checkout (INR currency)                  |
| Deployment  | Vercel (serverless + static SPA)                |

## Features

- **Home Page** — Hero section, category grid, featured products, animated Product Wheel
- **Shop / PLP** — Product listing with search, category/price/deals filters, sorting, pagination, grid/list toggle, mobile filter drawer
- **Product Detail / PDP** — Image, description, price (with discount display), quantity selector, add to cart, related products
- **Cart** — Client-side cart with localStorage persistence, quantity controls, remove items, price summary
- **Checkout & Payments** — Shipping form + Stripe Checkout redirect (INR), order creation on payment success
- **Auth** — Register / Login / Profile management, JWT with 7-day expiry, protected routes
- **Forgot Password** — Email a single-use reset link, set a new password
- **AI Shopping Assistant** — Local natural-language product search (BM25 + intent parsing, no external API)
- **Admin Panel** — Full CRUD for products and categories (admin only)
- **Responsive** — Mobile-first design, hamburger nav, touch-friendly targets, full desktop layout

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL (Neon, a local server, or `pglite://memory` for ephemeral dev)
- Stripe account (optional — payment init is conditional)

### Installation

```bash
# Install all dependencies (root + frontend + backend)
npm run install:all

# Or manually:
npm install
cd frontend && npm install
cd ../backend && npm install
```

### Environment Variables

Copy `.env.example` to `backend/.env`:

```env
PORT=5000
# Neon pooled string in production; local Postgres in development.
# DATABASE_URL=pglite://memory runs an in-process Postgres for quick checks.
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ecommerce
JWT_SECRET=change_this_to_a_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Optional — password reset email. If unset, the reset link is
# printed to the backend console instead of being sent.
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
MAIL_FROM=no-reply@yourdomain.com

NODE_ENV=development
```

> `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are optional. Without them, Stripe endpoints return a 503.
>
> `SMTP_*` is optional. Without it, `/auth/forgot-password` still works and prints the reset link to the server log — handy in development.
>
> `JWT_SECRET` is **required** when `NODE_ENV=production`. The server refuses to boot without it rather than fall back to a guessable signing key.

### Seed the Database

```bash
cd backend
npm run seed
```

This creates the schema if needed and inserts the sample products and 6
categories into PostgreSQL, plus demo accounts and the `DEMO10` coupon.

To copy existing data from the legacy MongoDB database into PostgreSQL/Neon:

```bash
cd backend
DATABASE_URL='postgresql://...neon.tech/neondb?sslmode=require' \
MONGO_URI='mongodb://localhost:27017/ecommerce' \
npm run db:import -- --replace
```

See [`docs/NEON_SETUP.md`](docs/NEON_SETUP.md) for the full Neon walkthrough.

### Run Development

```bash
# From root — runs backend (port 5000) + frontend (port 5173) concurrently
npm run dev
```

The Vite dev server proxies `/api/*` requests to `localhost:5000`.

## Available Scripts

### Root

| Script         | Description                              |
| -------------- | ---------------------------------------- |
| `npm run dev`  | Run backend + frontend concurrently      |
| `npm run build`| Build frontend for production            |
| `npm start`    | Run backend only                         |

### Backend (`cd backend`)

| Script              | Description                    |
| ------------------- | ------------------------------ |
| `npm run dev`       | Start with auto-restart (watch)|
| `npm start`         | Start production server        |
| `npm run seed`      | Seed database with sample data |
| `npm run db:import` | Import a legacy MongoDB snapshot into PostgreSQL |
| `npm run verify:deploy` | Check serverless route/dependency parity |

### Frontend (`cd frontend`)

| Script              | Description                    |
| ------------------- | ------------------------------ |
| `npm run dev`       | Start Vite dev server          |
| `npm run build`     | Build for production           |
| `npm run preview`   | Preview production build       |

## Project Structure

```
├── api/                  # Vercel serverless function
│   ├── index.js          #   Express wrapper for serverless
│   └── package.json
├── backend/              # Express API
│   ├── config/           #   DB pool, env, CORS, upload config
│   ├── db/schema.sql     #   PostgreSQL schema (idempotent)
│   ├── repositories/     #   Parameterized SQL data access (users, products, orders…)
│   ├── controllers/      #   Route handlers
│   ├── middleware/        #   Auth, error handling, validation
│   ├── routes/           #   Express routers
│   ├── scripts/          #   Smoke, AI coverage, deploy check, Mongo import
│   ├── utils/            #   AppError, generateToken, pricing, NLP
│   ├── server.js         #   Entry point
│   ├── seed.js / seed.json
│   └── .env
├── frontend/             # React + Vite SPA
│   ├── src/
│   │   ├── components/   #   Layout, common, UI, auth components
│   │   ├── context/      #   AuthContext, CartContext
│   │   ├── hooks/        #   Custom hooks
│   │   ├── pages/        #   15 page components
│   │   ├── routes/       #   AppRoutes
│   │   ├── services/     #   Axios API services
│   │   └── utils/        #   Constants, currency formatting
│   └── vite.config.js
├── vercel.json           # Deployment configuration
└── package.json          # Monorepo root
```

## API Overview

All endpoints are prefixed with `/api`.

### Auth
| Method | Endpoint         | Auth     | Description          |
| ------ | ---------------- | -------- | -------------------- |
| POST   | `/auth/register` | Public   | Register new user    |
| POST   | `/auth/login`    | Public   | Login, returns JWT   |
| GET    | `/auth/profile`  | Protected| Get user profile     |
| PUT    | `/auth/profile`  | Protected| Update profile       |
| PUT    | `/auth/password` | Protected| Change password      |
| POST   | `/auth/forgot-password` | Public | Email a reset link |
| POST   | `/auth/reset-password/:token` | Public | Set a new password |

**Password reset:** tokens are 256-bit, stored only as a SHA-256 hash, expire after 1 hour, and are single-use. `forgot-password` returns an identical response whether or not the address exists, so it can't be used to discover registered emails.

**Session invalidation:** every JWT carries a `ver` claim matching the user's `tokenVersion`. Changing or resetting a password increments it, which immediately retires all tokens issued beforehand — so a stolen token stops working at once instead of remaining valid for the rest of its 7-day life. Tokens issued before this field existed are treated as `ver: 0` and keep working.

### Products
| Method | Endpoint              | Auth     | Description                |
| ------ | --------------------- | -------- | -------------------------- |
| GET    | `/products`           | Public   | List (paginated, filtered) |
| GET    | `/products/:id`       | Public   | Single product             |
| POST   | `/products`           | Admin    | Create product             |
| PUT    | `/products/:id`       | Admin    | Update product             |
| DELETE | `/products/:id`       | Admin    | Delete product             |

**Query params for GET /products:** `search`, `category`, `minPrice`, `maxPrice`, `sort`, `deals`, `page`, `limit`

### Categories, Cart, Orders, Payments
See route files in `backend/routes/` for full endpoint listings.

### AI Assistant

| Method | Endpoint      | Auth   | Description                       |
| ------ | ------------- | ------ | --------------------------------- |
| POST   | `/ai/chat`    | Public | Natural-language product search   |
| GET    | `/ai/health`  | Public | Engine status and index size      |

Body: `{ message, previous?, history? }`

- `previous` — the last assistant turn's `products`, used to interpret
  refinements like "cheaper" or "something else".
- `history` — the last few turns as `{ role, text }`, so the assistant can
  follow references across messages ("is it in stock?", "cheaper than that").
  Untrusted input: entries with an unexpected role or an empty body are
  discarded, and only `user` / `assistant` roles are forwarded.

A follow-up with no search signal of its own is answered against the products
already on screen, not against the whole catalogue. `"cheaper than that"` and
`"is it in stock?"` carry only a pronoun once the masked spans are removed, so
without this they either asked the shopper to name a product again or
answered about all 11 products as though that were the question. Pronouns are
masked out of the search terms entirely — `that` was once being passed to BM25
as a product name, producing the reply `I don't stock "that"`.

### Scope: what it will and won't answer

The assistant declines anything that is not about the store, and this is decided
**locally** in `utils/nlp/scope.js` rather than by the model — an instruction
the model may ignore is not a guarantee, and a decline should not cost a token:

| Message | Reply |
| --- | --- |
| `tell me a joke` | declined |
| `what is the weather in london` | declined |
| `write a python function to sort a list` | declined |
| `do you have a black t-shirt` | searched — empty result, then widened |
| `thanks` | acknowledged, no products shown |
| `bye` | farewell |

Three cases exist specifically because omitting them looked broken:

- **Declines.** Without them the engine matched loose words in product copy, so
  "tell me a joke" returned a product list.
- **Store policy.** "Do you deliver?" names no product, so it would otherwise
  fall through to "nothing matched". Answered from `policyReply()` in
  `respond.js` — shipping, returns, payment, warranty, coupons, support hours.
  These are store facts, not catalogue rows, so the model is given them as text
  to copy rather than allowed to invent a delivery timeline.
- **Chit-chat.** "ok thanks" used to return six product cards. Pleasantries are
  acknowledged with no products.

Off-topic phrases are deliberately **multi-word only**. Bare `code` once made
the store's own product *"The Art of Clean Code — Hardcover"* unfindable, and
`test:ai` caught it. A decline costs a real sale; an answered odd question
costs nothing.

### Optional: LLM phrasing layer

Retrieval above runs entirely locally. Setting `GROQ_API_KEY` adds an LLM that
**rephrases** the retrieved results — it does not decide which products to show.
The split is deliberate:

| Stage | Engine | Responsibility |
| --- | --- | --- |
| Understand | local | intent and entities |
| Retrieve + rank | local BM25 | **which products exist** |
| Phrase | Groq (optional) | how the answer reads |

The model receives the retrieved products as JSON and is instructed to describe
only those fields. The `products` array returned to the client is still the
local engine's, so the cards under the reply cannot disagree with it. Without
this, replies stay templated — predictable phrasing, which is the trade-off the
local engine accepts in exchange for being unable to hallucinate.

Every failure path (no key, 429, timeout, network error, empty completion)
falls back to the templated reply, so the assistant keeps working with the API
down. `GET /api/ai/health` reports `engine` as `local-nlp` or `local-nlp+llm`
and echoes the key prefix only.

The reply is also normalised on the way out: curly quotes, non-breaking hyphens
and stray markdown are converted to plain ASCII. A non-breaking hyphen copied
back into the search box matches nothing, and the chat bubble renders plain
text, not markdown — so this makes "no markdown" true whether or not the model
obeyed. `improve()` also refuses to send an empty grounding block: with no
products and no reason, the model invents a complaint ("we don't have any items
matching that request") rather than admitting it has nothing.

### Selection mode: letting the model choose products

`phrase` (the default) keeps selection local. Set `GROQ_ASSISTANT_MODE=select`
and the model also picks **which** products to show, choosing from a ranked pool
of up to 12 candidates the database returned:

```env
GROQ_ASSISTANT_MODE=select
```

What changes: the model receives `{"reply", "productIds"}` and returns up to 6
ids. `validateSelection()` then keeps only ids that exist in the pool, in the
model's order, discarding duplicates. So the model gains **judgement, not
licence** — it can pick 3 good options out of 12, or decline and say none fit,
but an invented id is dropped rather than rendered.

Live examples from this store:

| Query | Local engine (top 6 by BM25) | Model's selection |
| --- | --- | --- |
| `a gift for my wife` | 6 by text score | necklace, watch, headphones first — jewellery leads, as a human would |
| `show me headphones under 500` | 1 result | 1 card, not a padded list |
| `something for my dad under 2000` | 6 | 6, model-ordered by fit |

Response `source` reports which path ran: `local`, `local+llm`, or
`local+llm+select`. `GET /api/ai/health` reports `engine` as `local-nlp+llm+select`.

Behaviour worth knowing:

- **An empty selection is a valid answer** — "none of these fit" is better than
  a bad suggestion, so the shopper sees the explanation with no cards.
- **Unknown ids are dropped and logged.** If this warning ever appears in the
  server log, the model returned an id that does not exist, which is precisely
  the failure mode this design makes harmless.
- **Selection needs a non-empty pool.** With nothing to choose from it falls
  back to `phrase` — an empty grounding block is what produced invented
  complaints earlier.
- **It degrades to `phrase`** if the provider rejects `response_format`, since
  without a JSON id list there is nothing to trust.

### API mode: the model is the assistant

`GROQ_ASSISTANT_MODE=api` turns the local engine **off** as an answerer. The
model receives the entire catalogue, the category list, and store policy, and
returns both the reply and the product selection. Intent parsing, BM25 ranking,
scope gating and the templated responder are all bypassed — the model reads the
intent, applies the filters, and decides what to show.

```
engine: api
> show me headphones under 500
  We have a wireless noise-cancelling headphone priced at Rs 349.99,
  which fits your budget under Rs 500.
  cards: Wireless Noise-Cancelling Headphones @ Rs 349.99
```

`source` reports which path ran: `api`, `api-fallback-products`,
`local-fallback`, or `unavailable`.

**What is still enforced locally**, and why it is not "the local engine":

- **Id validation.** Every returned id is checked against the catalogue. Without
  it the UI renders a card linking to a 404 — that is input sanitisation, not
  answering.
- **Reply normalisation.** Prices, markdown and typography are corrected
  regardless of what the model wrote.

**What is no longer enforced**, and this is the real trade:

- The guarantee that *every* product in a reply exists in the database now rests
  on the prompt ("the catalogue is exhaustive") plus id validation. A model
  could still *describe* a product it does not sell in prose, without selecting
  its id.
- Policy answers are only as good as the `storePolicy` block. It is always sent
  in API mode, but a question the policy does not cover is the model's to
  answer.
- Off-topic handling is the model's judgement, not a hard gate.

### Mode comparison

| Mode | Who answers | Who picks products | Needs the API per message |
| --- | --- | --- | --- |
| `phrase` (default) | local templates, model rewords | local BM25 | only for product questions |
| `select` | model writes the reply | model, from a ranked pool of 12 | yes, for product questions |
| `api` | **model only** | model, from the whole catalogue | **every message** |

### API mode and rate limits

This is the practical cost of moving answering off the local engine. `phrase`
and `select` answer chit-chat, off-topic questions and policy questions locally
without spending a call; `api` spends one on **every** message, including
`"thanks"`. On the Groq free tier that fills the quota quickly.

Mitigations in place: a `429` is retried once after a short pause (honouring
`Retry-After` when sent), and if that still fails the local engine answers
instead — reported as `local-fallback` and logged as
`[ai] api mode failed`, so degradation is never silent. For a production
deployment, either raise the Groq tier or add response caching, since the same
question is otherwise re-asked on every visit.

The model is asked for a validated JSON envelope rather than bare prose:

```json
{ "reply": "We have the Wireless Headphones at Rs 349.99." }
```

`response_format` uses `json_schema`, not the looser `json_object`, so the
provider validates the shape: the model cannot return prose, a markdown fence,
or an extra key. `extractReply()` still refuses anything that is not
`{"reply": <non-empty string>}` and returns `null`, which falls back to the
templated reply — raw JSON can never reach the chat bubble, because a shopper
reading `{"reply":""}` sees a bug.

`response_format` is not universal across OpenAI-compatible endpoints, and
`GROQ_BASE_URL` is overridable. A `400`/`422` whose body names
`response_format` / `json_schema` / structured output triggers one retry
without it and disables it for the life of the process, so an unsupported
provider costs one wasted request rather than one per message. The **status
alone is not sufficient evidence** — Groq intermittently answers `400` for
unrelated reasons, and treating those as "unsupported" turned one transient
blip into a permanent silent downgrade. `GROQ_JSON_MODE=false` skips it
entirely.

`json_validate_failed` is handled separately: the model ran out of `max_tokens`
mid-object (reasoning tokens are drawn from the same budget as the answer), so
the retry doubles the ceiling with structured output still enabled.

A `429` is deliberately *not* treated as a schema rejection — retrying a rate
limit without JSON would double the request against an already rate-limited
endpoint.

```env
GROQ_API_KEY=            # leave unset to disable the layer entirely
GROQ_MODEL=openai/gpt-oss-120b
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_TIMEOUT_MS=12000
GROQ_MAX_TOKENS=2048     # sent as max_completion_tokens
GROQ_TEMPERATURE=1
GROQ_TOP_P=1
GROQ_REASONING_EFFORT=medium
GROQ_JSON_MODE=true      # ask for a validated { "reply": "..." } envelope
GROQ_ASSISTANT_MODE=phrase  # or `select` to let the model pick the products
```

### Measured parameters

| Setting | Effect |
| --- | --- |
| `temperature: 1` | Most varied phrasing, so the assistant does not sound scripted. Also the most chances to drift from the grounding rules — which is safe here because id validation and reply normalisation run regardless of how creative the prose got. |
| `reasoning_effort: low` | ~0.5s per reply. |
| `reasoning_effort: medium` | ~2.6s, roughly **5x slower**. Reasoning tokens rise from ~20 to ~120. Worth it for a hard question, noticeably sluggish for an easy one. |
| `max_completion_tokens` | Sent under the current OpenAI name. Verified against Groq that it is enforced exactly like the older `max_tokens`: a 40-token ceiling fails identically with `json_validate_failed`. That enforcement is what the truncation retry relies on. |

Observed end-to-end latency with `medium` and `select`: a one-product query
answered in 1.5s, a six-product gift query in 3.2s. `"tell me a joke"` still
returns in ~10ms because it is declined locally without an API call.

**Retrieval runs entirely locally.** No key, no network call, no cost. A
request is handled in four stages:

1. **Understand** (`utils/nlp/understand.js`) — intent and entity extraction:
   price ranges, category, discount, stock, sort order, and product keywords.
   Spans already interpreted as price or intent are masked out of the text, so
   the leftovers are genuinely just the words being searched for.
2. **Retrieve** (`utils/nlp/engine.js`) — filter the catalogue by the hard
   constraints (category, price, stock, discount), then rank with **BM25**
   (`utils/nlp/bm25.js`) so a title match outranks a description match and rare
   terms count for more.
3. **Correct** — query terms are fuzzy-matched against the catalogue vocabulary,
   so `wireles headphons` still finds the headphones. Corrections are reported
   back to the UI rather than applied silently.
4. **Respond** (`utils/nlp/respond.js`) — compose the reply from what was
   actually found. If `GROQ_API_KEY` is set, `utils/nlp/llm.js` then rephrases
   that same result — see the LLM section below.

**Why it cannot hallucinate:** there is no generative step. Every product name,
price, discount, and rating in a reply comes from a database row, and the links
rendered in the chat are that same query result. If nothing matches, it says so
and widens the search explicitly rather than inventing a plausible answer.

**Trade-off:** replies are templated, so phrasing is predictable and repeats
across similar questions. It handles the shopping domain well; it is not a
general-purpose conversational model.

Understood: category (with synonyms and prefix matching, so `cloths` resolves to
`fashion`), price (`under`, `between X and Y`, `above`), `deals`, `in stock`,
colour/material/brand attributes, sorting by cheapest / most expensive / best
rated / most reviewed / newest, and gift framing (`gift for my dad under 2000`,
where the recipient is understood as context rather than a product keyword).

Adding vocabulary — a category synonym, an attribute, a brand — is a single line
in `utils/nlp/ontology.js`. Categories themselves are **not** listed there: they
are read from the database at query time, so a category added through the admin
panel is understood immediately with no code change.

### Testing the assistant

```bash
cd backend
npm run test:ai
```

Checks that every product is reachable through the phrasings a shopper would
actually type, and prints any probe that fails so a vocabulary gap is visible
rather than guessed at. It exits non-zero if a product cannot be found at all.

### When nothing matches

The reply names what was actually missing, rather than the first thing it
thinks of:

| Query | Reply |
| --- | --- |
| `waterproof jacket` | "I don't stock "jacket". Here is the closest we have in the store." |
| `gold necklace` | "Nothing here matches "gold"." |
| `running shoes` | "I don't stock "running" or "shoes"." |
| `newest arrivals` | Browses, sorted — "arrivals" was treated as a stray noun, not a product |

A request for a colour or material the catalogue does not document returns
nothing rather than guessing, which is the intended trade-off: no product in the
store records a material, so asking for a "gold necklace" will not match one.

## Admin Access

The admin panel is at `/admin` and requires a user account with the `admin` role.

Seed the database first, then promote an account you own:

```sql
-- In the Neon SQL editor / psql:
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

Do not commit real credentials — admin accounts are created locally and seeded
only in your own database.

## Deployment (Vercel)

The project is configured for Vercel deployment via `vercel.json`:

- **API**: The `api/` directory is deployed as a serverless function handling `/api/*`
- **Frontend**: Built as a static SPA (`frontend/dist`), all non-API routes fall back to `index.html`

### Environment variables

Set these in the Vercel dashboard:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon pooled PostgreSQL connection string (`sslmode=require`) |
| `JWT_SECRET` | Yes | Server refuses to boot in production without it |
| `CLIENT_URL` | Yes | Your deployed origin, used for CORS and reset links |
| `UPSTASH_REDIS_REST_URL` | Yes | Shared rate-limit counters — see below |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | No | Stripe endpoints return 503 without them |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | No | Without them, reset links print to the function log |

### Rate limiting on serverless

`express-rate-limit` counts in process memory by default. On Vercel every cold
start gets a fresh instance, so the limit is effectively **not applied** — an
attacker can cycle through login and password-reset by forcing cold starts.
Setting the two `UPSTASH_REDIS_*` variables switches the limiters to shared
Redis counters over HTTP, which needs no TCP connection from a lambda.

If Redis becomes unreachable the limiters **fail open** (requests are allowed
without counting). That is deliberate: a Redis outage must not lock every
customer out of signing in. Losing throttling briefly is a far smaller problem
than a total login outage. `GET /api/ai/health` reports the active backend as
`in-memory`, `upstash`, or `upstash(degraded)`.

### Known limitation: image uploads

`POST /api/upload` writes to `backend/uploads/`, but the serverless filesystem
is read-only outside `/tmp`, so **uploaded images will not persist on Vercel**.
Point multer at object storage (S3, Cloudinary, Vercel Blob) before relying on
uploads in production.

### Verifying the deployment surface

```bash
cd backend
npm run verify:deploy
```

Asserts that `api/index.js` mounts every route `backend/server.js` does, and
that the serverless bundle can be imported. The AI assistant, admin panel,
coupons and uploads were all mounted only locally at one point, which is
exactly the class of bug this catches.

## Continuous Integration

`.github/workflows/ci.yml` runs on every push and pull request:

- installs all four workspaces
- `verify:deploy` — route parity and serverless import check
- `test:ai` — assistant coverage against a seeded PostgreSQL service container
- `npm run build` — frontend production build
- a credential-shape scan that fails if a key-shaped string is committed
  (lockfiles and `.env.example` are excluded; verified against known key
  formats so it does not fire on placeholders)

## Testing

```bash
cd backend
npm test          # unit + integration
npm run test:unit # pure functions only, no database needed
```

Tests use the **Node built-in runner** (`node:test` + `node:assert`) rather
than Jest. The backend is ESM (`"type": "module"`), and Jest requires a Babel
or transform layer to test that; the built-in runner needs no configuration and
adds no dependency.

| Path | Scope | Needs a database |
| --- | --- | --- |
| `tests/unit/` | Pure functions: text primitives, intent parsing, BM25 ranking, topic scope, LLM fallback, env guard | No |
| `tests/integration/` | Auth middleware, RBAC, cache, vertical order slice | Yes (in-process PGlite) |
| `scripts/ai-coverage.mjs` | Asserts every product is findable by natural phrasings | Yes |
| `scripts/verify-deployment.mjs` | Route parity between `server.js` and `api/index.js` | No |

Integration tests run against PGlite (`pglite://memory`) — the real
PostgreSQL engine compiled to WebAssembly, started in-process — so they
exercise the production schema, constraints and transactions without a database
server. CI's AI coverage and smoke jobs additionally run against a real
PostgreSQL service. Everything runs in CI on every push.

## E2E Testing Checklist

A comprehensive E2E testing checklist covering responsiveness, functional flows, auth, API integration, and performance is available in the project documentation. Key areas:

- **Responsiveness**: Mobile (<640px), tablet, desktop — layout, touch targets, states
- **Cart**: localStorage persistence, quantity limits, badge sync
- **Auth**: JWT expiry, route protection, input validation
- **API**: CRUD error handling, edge cases (negative stock, missing fields)
- **Performance**: Loading skeletons, broken images, slow network behavior
