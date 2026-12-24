# Project Dossier

## ShopAI — Intelligent E-Commerce Platform with Local NLP Shopping Assistant

| Field | Detail |
| --- | --- |
| **Project** | E-Commerce Platform (MERN) — ShopAI |
| **Institution** | Punjab Tianjin University of Technology |
| **Department** | Department of Software Engineering Technology |
| **Course / Subject** | Technical Report Writing / Project 1 (Lab) |
| **Prepared by** | Muhammad Rafieh |
| **Programme duration** | 12 weeks (Week 1 – Week 12) |
| **Document** | Consolidated project dossier, version 1.0 |
| **Primary stack** | MongoDB, Express, React 18, Node.js, Vercel serverless |

> **Integrity note.** This dossier is a new, standalone document set added to
> the repository as `DOSSIER.md`, `DOSSIER.pdf`, and `DOSSIER.docx`. It does
> **not** modify, move, overwrite, or delete any existing project file. All
> twelve weekly reports (`WEEK1_REPORT.md` to `WEEK12_REPORT.md`) and all other
> documentation remain intact in their original locations. Where this dossier
> summarises or links to them, the original files remain the authoritative
> sources.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Introduction & Problem Statement](#2-introduction--problem-statement)
3. [Objectives & Scope](#3-objectives--scope)
4. [Users, Personas & Core MVP Features](#4-users-personas--core-mvp-features)
5. [Requirements Summary](#5-requirements-summary)
6. [System Design & Architecture](#6-system-design--architecture)
7. [Data Model & API Surface](#7-data-model--api-surface)
8. [Implementation Summary](#8-implementation-summary)
9. [AI Shopping Assistant](#9-ai-shopping-assistant)
10. [Security & Quality Controls](#10-security--quality-controls)
11. [Testing & Verification](#11-testing--verification)
12. [Deployment, CI/CD & Monitoring](#12-deployment-cicd--monitoring)
13. [Weekly Report Dossier — Weeks 1 to 12](#13-weekly-report-dossier--weeks-1-to-12)
14. [Project Deliverables Index](#14-project-deliverables-index)
15. [Known Limitations, Outstanding Actions & Documentation Drift](#15-known-limitations-outstanding-actions--documentation-drift)
16. [Demonstration & Defense Guide](#16-demonstration--defense-guide)
17. [Conclusion & Next Steps](#17-conclusion--next-steps)
18. [Detailed Requirements & Use Case Traceability](#18-detailed-requirements--use-case-traceability)
19. [Data Dictionary & API Reference](#19-data-dictionary--api-reference)
20. [Architecture, UI & Flow Reference](#20-architecture-ui--flow-reference)
21. [Testing, Security & Code Reference](#21-testing-security--code-reference)
22. [Operations & Deployment Runbook](#22-operations--deployment-runbook)
23. [Appendices](#23-appendices)

---

## 1. Executive Summary

ShopAI is a production-ready, full-stack e-commerce platform built with the MERN
stack. It provides a customer storefront, an AI-powered natural-language
shopping assistant, Stripe Checkout payments, JWT authentication, a protected
admin workstation with role-based access control (RBAC) and telemetry charts,
and a zero-cost cloud deployment design on Vercel with SSL, automated GitHub
Actions CI/CD, and scheduled health monitoring.

The project ran across twelve weekly milestones. The final Week 12 report
records the following consolidated delivery status:

| Deliverable | Status | Evidence |
| --- | --- | --- |
| Automated test suite (≥ 70% coverage) | ✅ **Exceeded** | 290 pass, 0 fail; 86.37% line coverage |
| Static security scans | ✅ **Delivered** | `npm audit` in CI; OWASP sanitisation middleware |
| Third-party integrations (AI, notifications, payments) | ✅ **Delivered** | Optional Groq, Nodemailer, Stripe |
| Background tasks & fallbacks | ⚠️ **Partial** | Redis configured; job queue not yet wired |
| Admin portal with RBAC | ✅ **Delivered** | `protect` + `adminOnly`, database-read roles |
| Telemetry charts | ✅ **Delivered** | Recharts KPIs, revenue trend, category performance |
| Mobile responsive CSS | ✅ **Delivered** | Tailwind responsive utilities throughout |
| CI/CD pipeline | ✅ **Delivered** | GitHub Actions: verify → smoke → security |
| Cloud deployment (Vercel, SSL) | ⚠️ **Ready** | `vercel.json` configured; env vars documented |
| Health monitoring | ✅ **Delivered** | Scheduled `/api/health` probes every 15 minutes |

**Final measured quality position (as recorded in Weeks 10–12):**

- **290 automated tests passing**, 0 failing, 1 self-skipping integration test.
- **86.37% line coverage**, 81.33% branch coverage, 77.99% function coverage.
- **46/46 end-to-end smoke checks** passing against the assembled server.
- **11/11 catalogue products reachable** through natural-language phrasing.
- Four critical vulnerabilities found and fixed during development
  (price tampering, privilege escalation on demotion, Redis outage 500,
  timing-based user enumeration).

> Note: the weekly reports are point-in-time records. Some earlier reports
> mention 202 tests, 222 tests, 20 pages and 10 route modules; later reports and
> the current tree show 290 tests, 21 page components and 11 route modules.
> Those historical figures are preserved verbatim in the weekly archives and are
> not rewritten by this dossier.

---

## 2. Introduction & Problem Statement

### 2.1 Problem

Small businesses entering e-commerce face a false choice: pay recurring platform
fees (Shopify, WooCommerce) or assemble fragmented tools that do not connect
inventory, cart, and payments. Neither option gives a developer-owned,
deployable, open-source stack with AI assistance and a protected admin
workstation.

At the customer-experience level, product discovery is typically limited to
fixed filters (category dropdown, price range, brand checkbox). A shopper who
does not already know the exact product name or category — for example, someone
asking for *"something for my dad under 2000"* — cannot express that need in the
interface and abandons the search.

### 2.2 Solution

ShopAI addresses both gaps with a complete e-commerce ecosystem serving three
personas:

| Persona | Capabilities |
| --- | --- |
| **Customer** | Browse/search/filter products, persistent cart, Stripe Checkout, order tracking, password reset |
| **AI-assisted shopper** | Natural-language queries ("headphones under ₹500"), local BM25 ranking, optional Groq rephrasing |
| **Admin** | Product/category CRUD, image upload, stock management, order status transitions, coupon management, telemetry dashboards |

### 2.3 Design Constraints

1. **No invented facts.** Every product, price, discount, and rating in an
   assistant reply originates from a database row. A language model may phrase
   the answer, but it does not decide what exists.
2. **Degrade, never break.** Missing API keys, rate limits, or timeouts fall
   back to the local BM25 engine. The store works without the assistant.
3. **Decisions stay observable.** Topic scope, refusal, and store-policy answers
   are handled in code rather than left to a prompt.

---

## 3. Objectives & Scope

### 3.1 Objectives

1. Build a full-stack MERN e-commerce platform with separate frontend and
   backend workspaces.
2. Implement secure JWT authentication with database-verified roles (no
   token-trust privilege escalation).
3. Build a server-owned pricing engine that rejects client-supplied totals.
4. Add an AI shopping assistant that cannot hallucinate products (local-only
   selection, id validation).
5. Protect admin routes with RBAC on both client and server.
6. Achieve ≥ 70% test coverage with automated CI/CD.
7. Deploy to production cloud (Vercel) with SSL and health monitoring.

### 3.2 In Scope

- Customer storefront: home/landing, shop with search and filters, product
  detail, cart, checkout, authentication, profile, order history.
- Natural-language shopping assistant backed by local retrieval with optional
  model rephrasing.
- Admin workstation: products, categories, orders, coupons, sales analytics.
- Payments through Stripe Checkout (INR) with server-computed totals.
- Password-reset email through Nodemailer, with console fallback.
- Automated testing, security scanning, CI/CD, and health monitoring.
- Vercel-ready deployment configuration.

### 3.3 Explicitly Out of Scope / Not Yet Implemented

- Multi-tenancy (scaffolding exists but is disabled by default — ADR 0003).
- Maps integration, store locator, and delivery zones.
- Background job queue (order transitions, coupon reconciliation, cart cleanup
  currently run inline or not at all).
- Persistent image storage on serverless (local disk upload works in
  development; Vercel's filesystem is read-only).
- Transactional order creation (requires MongoDB replica-set transactions).

---

## 4. Users, Personas & Core MVP Features

### 4.1 Draft Personas (from Week 1 — awaiting interview validation)

| Persona | Context | Goal | Frustration | Maps to |
| --- | --- | --- | --- | --- |
| **Ayesha, 27, Lahore** — time-poor gift buyer | Marketing coordinator, shops on her phone in short gaps | Find a presentable gift quickly within budget | Category menus follow store taxonomy, not occasion; natural-language search returns nothing useful | FR-9, FR-2, FR-8 |
| **Bilal, 35, Karachi** — comparing before spending | Runs a small team, buys peripherals/equipment himself | Confirm spec and price before committing | One sort control at a time; no side-by-side comparison, price history, or clear stock signal | FR-2, FR-3, FR-6 |

> **Validation status:** The Week 1 report explicitly marks the interviews as
> **not done** and the personas/problem statement as **desk-research drafts**.
> No interview quotes or participant counts were fabricated. This gap is
> recorded honestly and remains outstanding for pre-submission closure.

### 4.2 Five Core MVP Features

| # | Feature | Requirement | Implementation | Verified by |
| --- | --- | --- | --- | --- |
| 1 | **Browse & filter catalogue** — category, price range, deals, sorting, search, pagination | FR-2 | `routes/productRoutes.js`, `pages/Shop.jsx` | integration tests; `test:ai` coverage probe |
| 2 | **Product detail with gallery and stock state** | FR-3 | `pages/ProductDetail.jsx` | build passes |
| 3 | **Cart and checkout** — persistent cart, coupons, guest and authenticated checkout | FR-7, FR-8 | `routes/cartRoutes.js`, `routes/orderRoutes.js`, `pages/Checkout.jsx` | integration tests |
| 4 | **Auth with protected routes** — register, login, JWT with 7-day expiry and revocation on password change, forgot/reset, role-based admin gate | FR-10 | `middleware/auth.js`, `routes/authRoutes.js` | `tests/integration/auth.test.js` |
| 5 | **Natural-language shopping assistant** — BM25 retrieval with intent parsing, typo correction, scope gating, optional LLM phrasing | FR-9 | `utils/nlp/*` | `npm run test:ai` — 11/11 products reachable |

### 4.3 Additional Delivered Features

- **Wishlist** (`WishlistContext`), product recommendations, product wheel.
- **Order lifecycle tracking**: ordered → confirmed → dispatched → delivered,
  with append-only `statusHistory`.
- **Password reset** with 256-bit single-use, SHA-256-hashed, 1-hour tokens.
- **Session invalidation** via `tokenVersion` claim on every JWT.
- **Admin analytics**: revenue, orders, items, AOV, growth %, revenue trend,
  category performance, top products, recent orders, low-stock alerts.
- **Coupon management**: percentage/flat discounts, expiry, max uses, minimum
  order value, active toggle.
- **Informational pages**: About, Contact, FAQs, LandingPage, NotFound.
- **UX polish**: dark design system, toasts, skeletons, error boundary, lazy
  page loading, mobile navigation drawer.

---

## 5. Requirements Summary

The formal requirements artefacts are:

| Artefact | File | Extent |
| --- | --- | --- |
| SRS (IEEE 830 / ISO 29148 structure) | `SRS-Complete.md` | 10 sections, FR-1…FR-12, NFR-1…NFR-34 |
| Earlier SRS draft | `SRS.md` | Superseded by `SRS-Complete.md` |
| Software Requirements / Design Document | `SRD.md` | 12 sections: architecture, use cases, flows, state machines, business rules, integrations, security |
| API Contracts | `API_CONTRACTS.md` | All route modules: method, path, auth, rate limit, request/response schemas, error envelope |
| Entity Relationship Diagram | `ERD.md` | 6 entities, cardinality, keys, constraints, design rationale |
| UI Wireframes | `WIREFRAMES.md` | 6 primary views + shared design system and consistency table |
| Architecture | `ARCHITECTURE.md` | 3-tier diagram, DFD Level 0/1, trust boundaries, cloud topology |
| Sequence Diagrams | `Sequence_Diagrams.md` | Flow-level interaction diagrams |

### 5.1 Non-Functional Requirement Themes

The 34 NFRs cover six classes: performance, availability/reliability,
security, scalability, usability/accessibility, and maintainability.

Representative measurable targets recorded in the SRS include:

- p95 API response under 500 ms for standard endpoints.
- 99.5% uptime target.
- bcrypt password hashing with 12 salt rounds.
- Upload size limit of 5 MB.
- Explicit per-route rate-limit budgets.
- Automated tests with coverage threshold ≥ 70%.

**Known drift:** NFR-4's 200 ms assistant-response target and NFR-29's stale
test count are tracked in the documentation-drift register (see §15). The
requirements documents were written before the final implementation and have
not been fully reconciled; the code is the source of truth for this dossier.

---

## 6. System Design & Architecture

### 6.1 Three-Tier Architecture

```
Presentation Tier (React SPA, Vercel CDN)
     │ HTTPS / JSON
Application Tier (Express server in dev; Vercel serverless function in prod)
     │ Mongoose ODM
Data Tier (MongoDB Atlas; optional Upstash Redis)
```

The application is organised as a **four-workspace monorepo** (ADR 0001):

| Workspace | Purpose |
| --- | --- |
| Root (`package.json`) | Toolchain and orchestration (`concurrently`, build/dev scripts) |
| `frontend/` | React 18 + Vite + Tailwind CSS single-page application |
| `backend/` | Express + Mongoose API — the full implementation |
| `api/` | Thin Vercel serverless wrapper that mounts the same routes as `backend/server.js` |

Route parity and dependency parity between `backend` and `api` are enforced by
`backend/scripts/verify-deployment.mjs` (`npm run verify:deploy`).

### 6.2 Trust Boundaries

| Boundary | Crosses | Enforcement |
| --- | --- | --- |
| Browser → API | Yes | Untrusted; all input re-validated server-side; HttpOnly JWT cookie |
| API → Database | No | Not network-exposed; credentials server-side only |
| API → Third party | Yes | Outbound only; keys server-side; responses parsed before use |
| Client assets → CDN | Yes | Public by design; no secrets bundled |

### 6.3 Request Pipeline (Backend)

`server.js` applies, in order:

1. Security headers and NoSQL sanitiser (`middleware/security.js`).
2. CORS configuration (`config/cors.js`) and JSON/cookie parsing.
3. Rate limiters (`middleware/rateLimiter.js` + `rateLimitStore.js`).
4. Route modules (11 modules under `/api`).
5. Not-found handling and centralised error handler
   (`middleware/errorHandler.js`) returning JSON — never stack traces.

### 6.4 Cloud Topology & Degradation

| Component | Deployment | Failure behaviour |
| --- | --- | --- |
| Frontend SPA | Vercel edge CDN (static) | Public; no secrets bundled |
| API | Vercel serverless function (256 MB, 30 s) | Returns JSON errors; health returns 503 if DB down |
| Database | MongoDB Atlas free tier | App cannot serve data; `/api/health` reports 503 |
| Rate-limit store | Upstash Redis (optional) | Falls back to in-memory counters |
| AI provider | Groq API (optional) | Falls back to local BM25 (`local-nlp` / `local-fallback`) |
| Payments | Stripe Checkout (optional) | Checkout endpoints return 503 without keys |
| Email | Nodemailer SMTP (optional) | Reset link printed to server log |

### 6.5 Architecture Decision Records

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](docs/adr/0001-monorepo-layout.md) | Four-workspace monorepo layout | Accepted |
| [0002](docs/adr/0002-local-retrieval-before-llm.md) | Local retrieval stays the source of truth for the assistant | Accepted |
| [0003](docs/adr/0003-single-tenant.md) | Single-tenant deployment, with tenancy scaffolding disabled | Accepted |
| [0004](docs/adr/0004-role-from-database.md) | Authorisation reads the role from the database, not the token | Accepted |

---

## 7. Data Model & API Surface

### 7.1 Collections (6 Mongoose Models)

| Collection | Purpose | Notable fields / design choices |
| --- | --- | --- |
| `User` | Customers and admins | bcrypt password hash, `role`, `tokenVersion`, indexed `tenantId` (scaffolding), reset-token hash + expiry |
| `Product` | Catalogue items | price, `originalPrice` (presence marks a deal), stock, category string, images |
| `Category` | Product grouping | name, image |
| `Cart` | Per-user cart | embedded `CartItem` with product snapshot |
| `Order` | Order lifecycle | embedded `OrderItem` snapshot (name/price/image), status, `statusHistory` append-only array |
| `Coupon` | Discount codes | code, type (percentage/flat), amount, `minOrderValue`, `maxUses`, `usedCount`, expiry, `isActive` |

Design rationale recorded in `ERD.md`:

1. **Order items denormalise product data** — the price charged is a fact about
   the transaction, not the mutable product row.
2. **`originalPrice` presence marks a deal** — avoids a stored boolean that can
   drift from the prices it compares.
3. **`statusHistory` is append-only** — fulfilment path remains reconstructable.

> Known defect: `Product.category` is a string, not a foreign key to `Category`,
> so deleting a category can orphan products. Tracked as engineering debt (B3).

### 7.2 API Modules (11 Route Modules, prefix `/api`)

| Module | Route file | Purpose |
| --- | --- | --- |
| Auth | `authRoutes.js` | Register, login, logout, profile, password change, forgot/reset password |
| Products | `productRoutes.js` | Public listing/detail; admin create/update/delete |
| Categories | `categoryRoutes.js` | List and admin CRUD |
| Cart | `cartRoutes.js` | Per-user cart operations |
| Orders | `orderRoutes.js` | Guest and authenticated checkout, order lookup, admin status transitions |
| Payments | `paymentRoutes.js` | Stripe Checkout session creation (server-computed amounts) |
| Coupons | `couponRoutes.js` | Coupon validation and admin CRUD |
| Admin | `adminRoutes.js` | Sales analytics and admin-only operations |
| AI | `aiRoutes.js` | `POST /ai/chat`, `GET /ai/health` |
| Upload | `uploadRoutes.js` | Admin image upload (local disk in development) |
| Health | `healthRoutes.js` | Unauthenticated readiness probe, 200/503 |

Full request/response schemas, rate-limit budgets, and error envelopes are in
`API_CONTRACTS.md`.

### 7.3 Key Auth Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Register new user |
| POST | `/api/auth/login` | Public | Login, returns JWT (HttpOnly cookie) |
| GET | `/api/auth/profile` | Protected | Get profile |
| PUT | `/api/auth/profile` | Protected | Update profile |
| PUT | `/api/auth/password` | Protected | Change password (invalidates sessions) |
| POST | `/api/auth/forgot-password` | Public | Email a reset link; identical response whether address exists |
| POST | `/api/auth/reset-password/:token` | Public | Single-use, 1-hour token, sets new password |

**Products:** `GET /api/products` supports `search`, `category`, `minPrice`,
`maxPrice`, `sort`, `deals`, `page`, `limit`; admin mutations are protected.

**AI:** `POST /api/ai/chat` accepts `{ message, previous?, history? }`;
`GET /api/ai/health` reports engine status and index size.

---

## 8. Implementation Summary

### 8.1 Backend (`backend/`, Express + Mongoose)

```
config/        db, env, CORS, upload, redis, tenant
controllers/   admin, ai, auth, cart, category, coupon, order, payment, product
middleware/    auth (protect/adminOnly), validate (Zod), errorHandler,
               rateLimiter, rateLimitStore, cacheMiddleware, tenant,
               security (OWASP sanitisation + headers)
models/        User, Product, Order, Cart, Category, Coupon
routes/        11 route modules
schemas/       Zod validation schemas (strict, no price fields in orders)
utils/         pricing (server-owned totals), nlp/ (BM25 + scope + LLM),
               sendEmail, generateToken, loginLockout, AppError
scripts/       smoke.mjs (46 checks), demo.mjs, verify-deployment.mjs,
               ai-coverage.mjs, prove-price-tampering.mjs
seed.js        Seeds 12 products, 6 categories, demo accounts and DEMO10 coupon
```

### 8.2 Frontend (`frontend/`, React 18 + Vite + Tailwind CSS)

**Pages (21 components in the current tree):** LandingPage, Home, Shop,
ProductDetail, Cart, Checkout, Login, Register, ForgotPassword, ResetPassword,
MyProfile, MyOrders, OrderSuccess, About, Contact, FAQs, NotFound,
AdminDashboard, AdminOrders, AdminSalesDashboard, AdminCoupons.

**Route protection:**

- Public routes: storefront, auth, informational pages.
- Authenticated routes: `/profile`, `/orders` via `ProtectedRoute`.
- Admin routes: `/admin`, `/admin/orders`, `/admin/sales`, `/admin/coupons` via
  `ProtectedRoute requireAdmin`; non-admins are redirected; server returns 403.

**State and services:** `AuthContext`, `CartContext`, `WishlistContext`; Axios
service modules under `src/services/`; custom hooks `useProduct` and
`useDebounce`.

**Charts:** Recharts — KPI cards, revenue trend, category performance pie, top
products bar, low-stock alerts.

### 8.3 Serverless (`api/`)

Single Express handler (`api/index.js`) that:

- Connects to MongoDB using a cached connection (`global._mongooseCache`) to
  avoid a new connection per cold start.
- Mounts the same routes as `backend/server.js` (parity checked by
  `verify:deploy`).
- Declares every runtime dependency in `api/package.json` (dependency parity
  checked as well).

### 8.4 Developer Tooling & Scripts

| Scope | Script | Purpose |
| --- | --- | --- |
| Root | `npm run dev` | Run backend (5000) + frontend (5173) concurrently |
| Root | `npm run build` | Build frontend for production |
| Root | `npm run start` | Run backend only |
| Backend | `npm test` | Unit + integration tests (sequential) |
| Backend | `npm run test:unit` | Unit tests only (no database) |
| Backend | `npm run test:coverage` | Coverage report with Node test runner |
| Backend | `npm run test:ai` | Assistant reachability probe (11 products) |
| Backend | `npm run smoke` | 46-check E2E smoke suite against running server |
| Backend | `npm run demo` | Scripted demonstration walkthrough |
| Backend | `npm run verify:deploy` | Route and dependency parity for serverless |
| Backend | `npm run security:audit` | `npm audit --audit-level=moderate` |
| Backend | `npm run seed` / `seed:force` | Seed catalogue and demo accounts |

---

## 9. AI Shopping Assistant

### 9.1 Architecture

```
User message
   │
   ▼
Text normalisation, tokenisation, intent parsing (understand.js / text.js)
   │
   ▼
Scope check (scope.js) ──► off-topic → code-owned refusal
   │
   ▼
Local BM25 retrieval over catalogue (bm25.js / engine.js / ontology.js)
   │
   ▼
Product selection — ids validated against the database
   │
   ├── Optional Groq layer (llm.js): rephrase or choose among retrieved rows
   │
   ▼
Response assembly (respond.js) with real product cards
```

### 9.2 Guarantees

- **Cannot hallucinate products:** selection happens locally; every returned id
  is validated against the catalogue.
- **Works without a paid API key:** Groq is optional; `/api/ai/health` reports
  `local-nlp` (or fallback) when no key is configured.
- **Scope-aware:** off-topic requests ("tell me a joke", unstocked products)
  receive an honest refusal/decline.
- **Conversational continuity:** `previous` and `history` support follow-ups
  such as "cheaper" and "is it in stock?".
- **Warm index at boot:** `warmIndex()` makes `/api/ai/health` truthful from
  startup rather than lazily on first query.
- **CI proves fallback:** the CI smoke job runs deliberately without
  `GROQ_API_KEY`.

### 9.3 Supporting Files

- Backend: `utils/nlp/{bm25,engine,llm,ontology,respond,scope,text,understand}.js`
- Route/controller: `routes/aiRoutes.js`, `controllers/aiController.js`
- Frontend: `components/common/AIAssistant.jsx`
- Tests: `tests/unit/{bm25,llm,scope,text,understand}.test.js`

---

## 10. Security & Quality Controls

### 10.1 Security Controls

| Control | Implementation |
| --- | --- |
| Input validation | Zod schemas, `.strict()` on endpoints; unknown keys rejected by name |
| No price fields in orders | Order schemas exclude all monetary fields; server computes totals |
| NoSQL injection | `nosqlSanitize` strips `$` keys and keys containing `.` from body/query/params |
| XSS | HTML/script stripping + `X-XSS-Protection` header; React escaping |
| Clickjacking | `X-Frame-Options: DENY` |
| MIME sniffing | `X-Content-Type-Options: nosniff` |
| HSTS | `Strict-Transport-Security` |
| CSP | Self-only scripts/styles; `frame-ancestors 'none'` |
| Auth | HttpOnly JWT cookie, `tokenVersion` check, bcrypt 12 rounds |
| Role authorisation | Role read from database on every request, not from JWT claim |
| Account lockout | 5 failed attempts per account in 15 minutes locks for 15 minutes; same message as wrong password |
| Enumeration resistance | Constant-time password comparison against dummy hash; uniform forgot-password response |
| Rate limiting | Per-endpoint limiters with Upstash Redis + in-memory fallback |
| Password reset | 256-bit token stored as SHA-256 hash, 1-hour expiry, single use |
| Secret scan | CI rejects committed credential-shaped strings |
| Dependency scan | `npm audit --audit-level=moderate` in CI |

### 10.2 Critical Vulnerabilities Found and Fixed

| # | Vulnerability | Fix |
| --- | --- | --- |
| 1 | **Price tampering** — `POST /api/orders/guest` accepted client-supplied `totalPrice` on an unauthenticated route (a Rs 15,000 necklace could be bought for Rs 1) | Server-owned pricing via `pricing.js`; Zod `.strict()` schemas reject unknown keys before handlers run |
| 2 | **Privilege escalation on demotion** — role read from JWT while `tokenVersion` came from DB, leaving up to 7 days of stale admin access after demotion | `protect` reads `role` from `User` alongside `tokenVersion` |
| 3 | **Catalogue 500 on Redis outage** — unguarded `redis.setex` crashed requests | Re-check `redis` at point of use; catch synchronous throws |
| 4 | **User enumeration via response timing** — `||` short-circuit made non-existent accounts respond faster | Constant-time password comparison against a real dummy bcrypt hash |

### 10.3 Pricing Engine (`backend/utils/pricing.js`)

Pure, database-free functions:

| Function | Responsibility |
| --- | --- |
| `money()` | Rounds to paise at every boundary to prevent float drift |
| `buildLineItems()` | Aggregates duplicate lines, validates quantities/stock, snapshots line data |
| `applyCoupon()` | Percentage and flat discounts clamped to subtotal; checks expiry, `maxUses`, `minOrderValue`, `isActive` |
| `shippingFor()` | Free above threshold, never negative |
| `calculateOrder()` | Single authoritative order total |

**Invariants:**

- A 100% coupon produces Rs 0, never a negative order.
- Shipping is assessed **after** the discount.
- Duplicate product lines are aggregated before stock validation (prevents
  `6 + 6` bypassing a stock of 10).
- Fractional quantities are rejected rather than silently floored.

### 10.4 Engineering Debt

- B1: `products` and `categories` routes still validate in-controller instead of
  through Zod middleware.
- B3: `Product.category` is a string, not a foreign key.
- B4: Order creation is not transactional.
- B5: `Coupon.usedCount` is incremented by application code, not derived.
- B6: No maps integration.
- B7: No background job queue.
- B8: 9 transitive-dependency audit findings (3 critical, 3 high, 3 moderate) —
  `nodemailer`, `proxy-addr`, `qs`, `semver`; remediable with `npm audit fix`.
- B9: Admin modals/tables usable on mobile but not fully touch-optimised.

---

## 11. Testing & Verification

### 11.1 Test Suite

The backend uses Node's built-in test runner (`node:test`) — no Jest or Babel
layer. Integration tests target an isolated MongoDB test database per test file
and **self-skip rather than fail** when MongoDB is unavailable.

| Suite | Tests | Pass | Fail | Skip | Database |
| --- | --- | --- | --- | --- | --- |
| Unit | 243 | 243 | 0 | 0 | No |
| Integration | 47 | 47 | 0 | 0 | Yes (self-skips) |
| **Total** | **290** | **290** | **0** | **1** | |

**Test files in the current tree:**

- Unit: `bm25.test.js`, `env.test.js`, `llm.test.js`, `loginLockout.test.js`,
  `pricing.test.js`, `schemas.test.js`, `scope.test.js`, `tenant.test.js`,
  `text.test.js`, `understand.test.js`.
- Integration: `auth.test.js`, `cache.test.js`, `rateLimit.test.js`,
  `verticalSlice.test.js`.

### 11.2 Coverage (Week 10, final recorded figure)

| Metric | Value | Threshold |
| --- | --- | --- |
| Lines | 86.37% | ≥ 70% ✅ |
| Branches | 81.33% | ≥ 70% ✅ |
| Functions | 77.99% | ≥ 70% ✅ |

Models (User, Product, Order, Coupon), pricing engine, Zod schemas, and rate
limiter are at or near 100% coverage; auth middleware is 96.1%.

### 11.3 End-to-End Smoke Suite (46 Checks)

`backend/scripts/smoke.mjs` starts from the assembled server and drives it over
HTTP — catching the "all unit tests pass but the app does not boot" failure
mode. Sections:

1. Reachability (health, database, service readiness, frontend serving)
2. Catalogue (products, categories, detail, 404, price filter)
3. Authentication (register, wrong password, enumeration resistance, password
   rules, self-assigned role rejection, session cookie, profile sanitisation)
4. Cart (read, add, reject client-supplied price, remove)
5. Checkout (guest order, price tampering blocked, server-computed total, total
   consistency, overselling refused)
6. Coupons (invalid coupon handled, session required)
7. Authorisation (401 anonymous, 403 normal user)
8. Assistant (engine reported, catalogue indexed, replies, only real product
   ids, off-topic decline, empty-message rejection)
9. Security posture (forgot-password non-disclosure, JSON errors not stack
   traces, path traversal blocked)

Repeatability: three consecutive runs yield 37 passed, 0 failed, 7 skipped once
rate limiters engage (expected behaviour).

### 11.4 Other Verification Commands

| Check | Command | Recorded result |
| --- | --- | --- |
| Assistant reachability | `npm run test:ai` | 11/11 products reachable |
| Deployment parity | `npm run verify:deploy` | Route + dependency parity consistent |
| Anti-tampering proof | `node scripts/prove-price-tampering.mjs` | Tampered order blocked (400) |
| Production build | `npm run build` | Clean |
| Demo walkthrough | `npm run demo` | Tour runs end-to-end |
| Mermaid diagram validation | Mermaid 11 + jsdom | 5/5 blocks parse (Weeks 3–4) |

### 11.5 Bugs Caught by the Test Process

- Duplicate-line stock bypass (`6 + 6` against stock 10) — fixed by aggregating
  quantities before validation.
- Fractional quantities silently floored — now rejected.
- `getOrderById` reading `order.user._id` unconditionally — 500 on guest orders
  for admins, fixed to proper 403 handling.
- Order status accepting arbitrary strings with unhandled write errors — now a
  400 validation failure.
- Missing `zod` and `@upstash/redis` declarations in `api/package.json` — caught
  by the extended `verify:deploy` dependency-parity check.
- `/api/health` missing from serverless handler — caught by route-parity check.
- `/api/ai/health` reporting unindexed state before first query — fixed with
  `warmIndex()`.
- Smoke suite non-repeatability under rate limits — fixed for repeatable runs.

---

## 12. Deployment, CI/CD & Monitoring

### 12.1 Production Deployment (Vercel)

| Component | Deployment | Cost |
| --- | --- | --- |
| Frontend SPA | Static files on Vercel edge CDN | Free tier |
| API | Serverless function (256 MB, 30 s) | Free tier |
| Database | MongoDB Atlas (managed) | Free tier |
| Rate-limit store | Upstash Redis (optional) | Free tier |
| SSL | Managed certificates (automatic) | Free |

`vercel.json` configuration:

| Setting | Value |
| --- | --- |
| Build command | `npm run build --prefix frontend` |
| Output directory | `frontend/dist` |
| Install command | `npm install --prefix api && npm install --prefix frontend` |
| API rewrites | `/api/*` → `/api` |
| SPA fallback | `/*` → `/index.html` |
| Function limits | 256 MB memory, 30 s max duration |

**Deployment status:** configured and verified, but **not yet triggered** — it
requires Vercel credentials and dashboard environment variables (outstanding
action A9). Deployment steps:

```bash
npm install -g vercel
vercel login
vercel
# Set environment variables in the Vercel dashboard, then:
vercel --prod
```

### 12.2 Required / Optional Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Server refuses to boot in production without it |
| `CLIENT_URL` | Yes | CORS origin and password-reset link domain |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Recommended | Shared rate-limit counters across cold starts |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | No | Payments (endpoints return 503 without keys) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | No | Password-reset email (link logged without SMTP) |
| `GROQ_API_KEY` | No | AI rephrasing (local BM25 without it) |

Deeper reference: `.env.example`, `backend/.env.example`, `README.md`.

### 12.3 CI/CD Pipeline (`.github/workflows/ci.yml`)

Triggered on every push and pull request to `main`, with concurrency
cancellation for superseded runs.

| Job | Depends on | Steps |
| --- | --- | --- |
| **verify** | — | Install all 4 workspaces → `verify:deploy` → `test:ai` → unit/integration tests → **coverage threshold ≥ 70%** → **security audit** → frontend build |
| **smoke** | verify | Seed MongoDB 7 service → start server → wait for `/api/health` → 46-check E2E smoke suite (deliberately without `GROQ_API_KEY`) |
| **security** | — | Secret scan rejecting committed credential-shaped strings |

### 12.4 Health Monitoring (`.github/workflows/monitor.yml`)

- Schedule: every 15 minutes (`*/15 * * * *`) plus manual dispatch.
- Probes `${vars.PRODUCTION_URL}/api/health`, requires HTTP 200 and `ok: true`.
- Fails the workflow with an error annotation when unhealthy.
- Supports an optional `HEALTH_ALERT_WEBHOOK` secret for Slack/Discord alerts.
- Skips gracefully with a warning if `PRODUCTION_URL` is not set.

### 12.5 Repository Governance

- `CONTRIBUTING.md` — setup, branching model, commit convention, PR checklist.
- `.github/PULL_REQUEST_TEMPLATE.md` — what changed, why, how verified, risk.
- `.github/CODEOWNERS` — review routing for auth, payments, orders, deploy, CI.
- `docs/BRANCH_PROTECTION.md` — manual branch-protection checklist (not yet
  applied on GitHub).
- `.gitattributes`, `.editorconfig`, `LICENSE`.
- `engines.node: >=18.0.0` pinned in all four `package.json` files.

---

## 13. Weekly Report Dossier — Weeks 1 to 12

Each week below has its original markdown report preserved unchanged in the
project root. The links point to those files.

### Week-by-Week Overview

| Week | Theme | Primary deliverables / outcome | Report |
| --- | --- | --- | --- |
| 1 | Problem Discovery & User Personas | Five MVP features; draft personas and problem statement (awaiting interviews); initial verification baseline | [WEEK1_REPORT.md](WEEK1_REPORT.md) |
| 2 | Requirements Engineering | IEEE 830 SRS (`SRS-Complete.md`), SRD, gap analysis; 4 documentation-drift defects identified | [WEEK2_REPORT.md](WEEK2_REPORT.md) |
| 3 | High-Level Architecture & Cloud Topology | `ARCHITECTURE.md` — 3-tier diagram, DFD L0/L1, boundaries, cloud topology; 4/4 Mermaid blocks validated | [WEEK3_REPORT.md](WEEK3_REPORT.md) |
| 4 | Database Modeling & UI Wireframes | `ERD.md`, `API_CONTRACTS.md` (REST chosen over GraphQL), `WIREFRAMES.md` (6 views); 5 model defects identified | [WEEK4_REPORT.md](WEEK4_REPORT.md) |
| 5 | Project Scaffolding & Core Auth Layer | Contributing/CODEOWNERS/PR template, hardened DB config, auth fixes (role from DB, timing, lockout), tenancy scaffolding, serverless dependency fix | [WEEK5_REPORT.md](WEEK5_REPORT.md) |
| 6 | Core Business Logic & Vertical Slice | Critical price-tampering fix, `pricing.js`, Zod schemas, 12-test vertical slice, 68 new tests | [WEEK6_REPORT.md](WEEK6_REPORT.md) |
| 7 | Live Working Prototype Milestone Gate | 46-check smoke suite, demo script, CI smoke job, seeded admin/customer/coupon, health endpoint wiring | [WEEK7_REPORT.md](WEEK7_REPORT.md) |
| 8 | Secondary Modules & Third-Party APIs | Groq + local BM25 fallback, Nodemailer, Stripe server-owned; maps and background queue not implemented | [WEEK8_REPORT.md](WEEK8_REPORT.md) |
| 9 | Admin Workstation & Consumer UX Polish | Client + server RBAC, admin CRUD/orders/coupons/analytics, Recharts telemetry, responsive Tailwind UI, dark design system | [WEEK9_REPORT.md](WEEK9_REPORT.md) |
| 10 | Automated Testing & Security Audits | 86.37% coverage, coverage threshold, `npm audit` script, OWASP sanitiser and security headers, test isolation | [WEEK10_REPORT.md](WEEK10_REPORT.md) |
| 11 | Zero-Cost Cloud Deployment & CI/CD | CI jobs with coverage + security gates, scheduled health monitor, production-ready `vercel.json` | [WEEK11_REPORT.md](WEEK11_REPORT.md) |
| 12 | Final Project Report & Live Defense | Consolidated final report, rubric alignment, limitations, demo script, supervisor Q&A preparation | [WEEK12_REPORT.md](WEEK12_REPORT.md) |

---

### Week 1 — Problem Discovery & User Personas

**Deliverable status:** 2 complete, 2 drafted (awaiting validation); interviews
not done.

- **Work completed:** requirements/architecture documentation written and the
  core feature set implemented end to end.
- **Documentation produced:** `SRS.md`, `SRS-Complete.md`, `SRD.md`, `README.md`,
  `REVIEW.md`, `Sequence_Diagrams.md`, Project Proposal, User Scenarios.
- **Implemented baseline:** route modules, 6 Mongoose models, React pages and
  components, auth, catalogue, cart, orders, coupons, categories, payments,
  admin CRUD/analytics, upload, BM25 assistant.
- **Personas:** Persona A (Ayesha — time-poor gift buyer) and Persona B (Bilal —
  comparing before spending), explicitly marked as desk-research drafts.
- **Problem statement:** drafted around discovery failure in taxonomy-based
  search and the no-invented-facts constraint.
- **Five core MVP features:** browse/filter, product detail, cart/checkout,
  auth with protected routes, natural-language assistant.
- **Verification recorded:** 202 pass, 0 fail, 1 skipped; 167 unit tests; AI
  reachability 11/11; deploy parity; clean production build.
- **Outstanding:** real user interviews to validate personas and problem
  statement (remains open across the full internship).

---

### Week 2 — Requirements Engineering

**Deliverable status:** 1 substantially complete, 2 partial, 1 not produced.

- **Artefacts:** `SRS-Complete.md` (IEEE 830 / ISO 29148: FR-1…FR-12,
  NFR-1…NFR-34), `SRD.md` (12 sections), earlier `SRS.md` superseded.
- **Gap analysis:**
  - Only 4 of ~12 use case specifications present, and placed in `SRD.md`
    rather than the SRS.
  - Use case diagram exists only as text, not as a real diagram with
    `<<include>>` / `<<extend>>`.
  - NFRs are measurable but lack a verification column; 4 had drifted from code.
- **Documentation defects logged:**
  - D1: documents specify Google Gemini while code uses Groq.
  - D2: SRS scope omits the model-backed assistant layer.
  - D3: NFR-29 claims 121+ tests vs 202 passing.
  - D4: NFR-4 requires <200 ms assistant response vs measured 1.5–3.2 s.
- **Verification recorded:** 202 pass, 0 fail, 1 skipped; 167 unit; 11/11 AI;
  deploy parity; clean build.

---

### Week 3 — High-Level Architecture & Cloud Topology

**Deliverable status:** all four deliverables produced and validated.

- **Artefacts:** `ARCHITECTURE.md`:
  - 3-tier architecture diagram (Presentation / Application / Data).
  - DFD Level 0 (context) with external entities and data stores.
  - DFD Level 1 with 10 processes and 7 data stores.
  - System boundaries (inside / outside-but-integrated / explicitly outside),
    including why third-party model inference sits inside the trust boundary.
  - Cloud topology with failure and degradation behaviour.
- **Verification:** 4/4 Mermaid blocks parsed with Mermaid 11 + jsdom.
- **Corrections made from source:** controller count corrected to 9; unpinned
  Node version claim removed; Atlas region claim corrected; DFD naming
  clarified.
- **Carried forward:** D1–D4 documentation drift.

---

### Week 4 — Database Modeling & UI Wireframes

**Deliverable status:** all four deliverables produced.

- **`ERD.md`:** 6 entities read from Mongoose schemas (User, Category, Product,
  Cart, Order, Coupon), cardinality, keys, constraints, and three design
  rationales (denormalised order items, derived deal status, append-only status
  history).
- **`API_CONTRACTS.md`:** contracts for all 10 route modules at that time;
  REST chosen over GraphQL with written reasoning; shared error envelope;
  four rate-limit budgets; rule that prices are never accepted from clients.
- **`WIREFRAMES.md`:** six primary views — Shop/PLP, Product Detail, Cart,
  Checkout, AI Assistant, Admin Sales — plus shared design system and
  cross-view consistency table.
- **Verification:** ERD + architecture Mermaid blocks 5/5 parse-valid.
- **Model defects found:** category string instead of FK; coupon usage not
  recorded on order; unconstrained `Order.totalPrice`; unexplained cart price
  snapshot; coupon case-folding reliance; narrow text-search index.

---

### Week 5 — Project Scaffolding & Core Auth Layer

**Deliverable status:** repository setup, directory structure, DB connection
delivered; branch protection unapplied; multi-tenancy partial by honest design.

- **Repository setup:** `CONTRIBUTING.md`, PR template, `CODEOWNERS`,
  `docs/BRANCH_PROTECTION.md` checklist, `.gitattributes`, `.editorconfig`,
  Node engine pin in all four `package.json` files.
- **ADR 0001:** four-workspace monorepo with costs documented (dependency
  duplication, route-parity risk).
- **Database hardening:** `maxPoolSize: 10`, `minPoolSize: 1`,
  `retryWrites: true`, `syncIndexes()` in development, `SIGTERM` handling.
- **Auth defects fixed:**
  - Privilege escalation after demotion (role now read from DB — ADR 0004).
  - Timing-based user enumeration (dummy bcrypt hash comparison).
  - No per-account login limit (5 failures / 15 min lockout, same response as
    wrong password).
- **Multi-tenancy:** tenant resolution, middleware, `tenantGuard`, indexed
  `tenantId`, 12 tests — deliberately disabled by default (ADR 0003) because
  query scoping is not implemented.
- **Deployment bug fixed:** `@upstash/redis` imported but missing from
  `api/package.json`; `verify:deploy` extended to check dependency declarations.
- **Verification recorded:** 222 pass, 0 fail, 1 skipped; 187 unit; deploy
  surface consistent; clean build; 20 new tests.

---

### Week 6 — Core Business Logic & Vertical Slice

**Deliverable status:** all three deliverables delivered; one critical
vulnerability found and fixed.

- **Critical fix — price tampering:** `POST /api/orders/guest` accepted
  client-supplied `itemsPrice`, `shippingPrice`, `totalPrice`, `discount` on an
  unauthenticated route. Proven with `prove-price-tampering.mjs` (before: Rs 1
  stored; after: 400 blocked).
- **`backend/utils/pricing.js`:** `money`, `buildLineItems`, `applyCoupon`,
  `shippingFor`, `calculateOrder`; clamping, post-discount shipping,
  duplicate-line aggregation, fractional-quantity rejection.
- **`backend/schemas/index.js`:** 20 Zod schemas; `.strict()` on every schema;
  no order schema accepts price fields; handlers read `req.validated`.
- **Vertical slice:** guest checkout → order created → admin confirms → stock
  deducted; 12 tests across validation, controller, pricing, coupons, Mongoose,
  state machine, stock accounting, audit history.
- **Additional fixes:** guest-order admin lookup 500 → 403; order status
  validation 400; checkout rate limiter added; coupon logic deduplicated.
- **Verification recorded:** 290 pass, 0 fail, 1 skipped; 243 unit; 11/11 AI;
  deploy parity (now catching missing `zod` in `api/package.json`); clean build;
  exploit attempt blocked.

---

### Week 7 — Live Working Prototype Milestone Gate

**Deliverable status:** smoke testing delivered and passing; demo ready;
supervisor evaluation actions remain with the project owner.

- **Smoke suite:** `backend/scripts/smoke.mjs` — 46 checks across 9 sections
  (reachability, catalogue, auth, cart, checkout, coupons, authorisation,
  assistant, security posture).
- **CI integration:** smoke job seeds DB, starts server, waits for readiness,
  runs suite without `GROQ_API_KEY`.
- **Demo script:** `backend/scripts/demo.mjs` scripted tour
  (readiness → browse → assistant → buy → administer).
- **Four gaps found by running the app:**
  - `/api/health` not mounted in `api/index.js` (third parity-caught deploy
    break).
  - `/api/ai/health` falsely reported unindexed before first query — fixed by
    `warmIndex()`.
  - Smoke suite not repeatable inside rate-limit window — fixed.
  - `seed.js` created no admin — added demo accounts and `DEMO10` coupon,
    configurable and disableable via `SEED_DEMO_USERS=false`.
- **Prototype measured state at that point:** 291 total checks/tests across
  suites, 11 backend route modules, 6 models, 20 pages / 17 components,
  5 Mermaid diagrams, 2 critical vulnerabilities fixed.
- **Verification recorded:** smoke 46/46; 290 pass unit/integration; 11/11 AI;
  deploy parity; clean build.

---

### Week 8 — Secondary Modules & Third-Party APIs

**Deliverable status:** AI, notifications, payments integrated; maps not
integrated; background tasks in progress; error fallbacks delivered.

- **Third-party integrations:**
  - AI model (Groq) for assistant phrasing — optional enhancement.
  - Local BM25 fallback engine — authoritative product selection.
  - Notifications via Nodemailer for password-reset emails.
  - Payments via Stripe Checkout (INR), server-computed amounts.
  - Maps — not integrated (gap B6).
- **Background tasks:** Redis configured; no queue or scheduled tasks wired yet
  (B7). Candidate tasks documented: order transitions, coupon reconciliation,
  abandoned-cart cleanup.
- **Error fallbacks:** central JSON error handler, local BM25 fallback,
  conditional Stripe initialisation; errors never expose stack traces.
- **Verified:** smoke 46/46; 290 pass; AI 11/11; clean build; deploy parity;
  smoke passes without `GROQ_API_KEY`; app boots without `STRIPE_SECRET_KEY`.
- **Outstanding actions:** branch protection (A1), `develop` branch (A2),
  rotate Groq key (A6), pin Atlas region (A7), seed before demo (A8).

---

### Week 9 — Admin Workstation & Consumer UX Polish

**Deliverable status:** RBAC admin portal, telemetry charts, mobile responsive
CSS delivered; visual polish mostly delivered.

- **Admin RBAC:**
  - Server: `protect` (JWT + `tokenVersion` + DB role) and `adminOnly` (403);
    all admin routes protected.
  - Client: `ProtectedRoute({ requireAdmin })` redirects unauthenticated users
    to `/login` and non-admins to `/`; four admin pages wrapped.
  - `AuthContext` derives `isAdmin` and hydrates from HttpOnly cookie.
- **Admin pages:** Dashboard (product/category CRUD, upload, stock, search,
  pagination), Orders (search, status filters, mark paid, transitions, price
  breakdown, address), Sales Dashboard (KPIs, revenue trend, category pie, top
  products, recent orders), Coupons (CRUD, type, amount, limits, expiry,
  active toggle).
- **Telemetry:** `GET /api/admin/sales-analytics` MongoDB aggregations; Recharts
  visualisations; low-stock alert bar chart.
- **Responsive CSS:** Tailwind breakpoints across navbar, admin grids, tables,
  analytics, forms/modals; verified no horizontal overflow at 375–1024 px.
- **Visual polish:** dark palette, shared component library, toasts, skeletons,
  error boundary, hover/focus states, lazy-loaded routes.
- **Verified:** smoke 46/46; 290 pass; RBAC 401/403 behaviour; analytics endpoint
  shape; clean build; responsive layout.
- **Known gap:** admin modals/tables not fully touch-optimised (B9).

---

### Week 10 — Automated Testing & Security Audits

**Deliverable status:** all three deliverables delivered.

- **Automated tests:** `npm test` → 290 pass, 0 fail, 1 skip;
  `npm run test:coverage` → 86.37% lines, 81.33% branches, 77.99% functions,
  above the 70% gate.
- **Coverage by layer:** models 100%, pricing 100%, schemas 100%, rate limiter
  100%, auth middleware 96.1%, NLP engine ~90–100%.
- **Test isolation fix:** each integration test file uses its own database name
  so parallel files do not clobber data; duplicate-email test syncs indexes and
  asserts MongoDB error 11000.
- **Static security scan:** `npm run security:audit`
  (`npm audit --audit-level=moderate`); first run reported 9 findings —
  3 critical (`proxy-addr`), 3 high (`nodemailer`), 3 moderate (`qs`, `semver`)
  — all in transitive dependencies.
- **OWASP sanitisation (`backend/middleware/security.js`):**
  - NoSQL operator stripping (`$` keys and dot keys removed from
    body/query/params).
  - Security headers: CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
    `Strict-Transport-Security`, `Referrer-Policy`, `X-XSS-Protection`.
  - HTML/script stripping from string values as second line of defence.
  - Mounted before all routes in `server.js`.
- **Verified:** 290 pass; coverage figures; audit runs; smoke 46/46; clean build.

---

### Week 11 — Zero-Cost Cloud Deployment & CI/CD

**Deliverable status:** CI pipeline and health monitoring delivered; production
deployment ready but not triggered.

- **CI pipeline extension:** `verify` includes coverage gate (fails below 70%)
  and security audit (fails on moderate+); `smoke` seeds DB, starts server, runs
  46 checks; `security` runs credential-shape scan.
- **Health monitoring:** `.github/workflows/monitor.yml` scheduled every 15
  minutes; probes `${PRODUCTION_URL}/api/health`; requires HTTP 200 and
  `ok: true`; optional webhook alerting.
- **Vercel configuration:** production-ready `vercel.json` with build, output,
  install, rewrites, SPA fallback, function limits; SSL automatic.
- **Required dashboard env vars documented:** `MONGO_URI`, `JWT_SECRET`,
  `CLIENT_URL`, Stripe keys, optional Groq, optional Upstash.
- **Verified:** 290 pass; 86.37% coverage; audit runs; deploy parity; clean
  build; both workflow YAML files valid.
- **Outstanding actions:** A1 branch protection, A2 develop branch, A6 rotate
  Groq key, A7 Atlas region, A8 seed before demo, **A9 deploy to Vercel**,
  **A10 set `PRODUCTION_URL` repository variable**.

---

### Week 12 — Final Project Report & Live Defense

**Deliverable status:** consolidated final report and defense preparation
completed.

- **Executive summary:** full 12-week project consolidated; table of deliverable
  statuses (see §1).
- **Problem/solution/objectives:** restated across three personas.
- **System design:** three-tier architecture, trust boundaries, six collections,
  key design decisions (DB-read role, single pricing owner, local-only
  selection, graceful AI degradation, fail-open rate limiting, serverless
  connection caching).
- **Implementation:** backend layout, frontend layout, serverless handler.
- **Testing/QA:** 290 tests (243 unit, 47 integration), coverage figures, OWASP
  controls, four critical vulnerabilities fixed.
- **Deployment:** Vercel architecture, verification parity, env vars, CI/CD jobs,
  health monitoring.
- **Rubric alignment:** problem definition, requirements analysis, system
  design, implementation quality, testing rigor, security, deployment,
  documentation, critical thinking.
- **Known limitations:** serverless image persistence, single-tenant scope,
  Redis needed for production rate limits, no job queue, no maps, category
  string not FK, non-transactional order creation.
- **Final report conclusion:** complete demonstrable MVP meeting all 12 weekly
  milestone gates; next steps are closing documentation drift (D1–D10),
  deploying to Vercel, applying branch protection, remediating `npm audit`
  findings, and fixing the category FK defect.
- **Defense preparation:** 10-minute demo script, five key talking points,
  anticipated supervisor questions with answers (see §16).

---

## 14. Project Deliverables Index

All files stay in their existing locations; this index is a reading guide only.

### 14.1 Weekly Reports (preserved intact)

- `WEEK1_REPORT.md` — Problem Discovery & User Personas
- `WEEK2_REPORT.md` — Requirements Engineering
- `WEEK3_REPORT.md` — High-Level Architecture & Cloud Topology
- `WEEK4_REPORT.md` — Database Modeling & UI Wireframes
- `WEEK5_REPORT.md` — Project Scaffolding & Core Auth Layer
- `WEEK6_REPORT.md` — Core Business Logic & Vertical Slice
- `WEEK7_REPORT.md` — Live Working Prototype Milestone Gate
- `WEEK8_REPORT.md` — Secondary Modules & Third-Party APIs
- `WEEK9_REPORT.md` — Admin Workstation & Consumer UX Polish
- `WEEK10_REPORT.md` — Automated Testing & Security Audits
- `WEEK11_REPORT.md` — Zero-Cost Cloud Deployment & CI/CD
- `WEEK12_REPORT.md` — Final Project Report & Live Defense

### 14.2 Specification & Design Documents

| Document | Purpose |
| --- | --- |
| `README.md` | Setup, tech stack, features, environment variables, API overview, project structure |
| `SRS-Complete.md` | IEEE 830 / ISO 29148 software requirements specification |
| `SRS.md` | Earlier SRS draft (superseded) |
| `SRD.md` | Software requirements/design document |
| `ARCHITECTURE.md` | Three-tier diagram, DFDs, boundaries, cloud topology |
| `ERD.md` | Entity relationship diagram and data-model rationale |
| `API_CONTRACTS.md` | Endpoint contracts, error envelopes, rate-limit budgets |
| `WIREFRAMES.md` | Six primary UI wireframes and design system |
| `Sequence_Diagrams.md` | Interaction sequence diagrams |
| `REVIEW.md` | Internal architecture and security review (git-ignored; holds unfixed vulnerability details) |
| `CONTRIBUTING.md` | Contribution workflow and standards |
| `docs/ADR.md` + `docs/adr/0001–0004` | Architecture decision records |
| `docs/BRANCH_PROTECTION.md` | Manual branch-protection checklist |

### 14.3 Course / Presentation Artefacts

| File | Description |
| --- | --- |
| `Introduction.html` / `.docx` / `.doc` | Course introduction document — ShopAI problem, objectives, scope |
| `Project_Proposal.html` / `.docx` | Project proposal (problem, architecture, stack, roadmap) |
| `User_Scenarios.html` | User scenario walkthroughs |
| `README-PRESENTATION.md` / `.pdf` | Presentation companion guide |
| `DOSSIER.md` | This consolidated dossier (new file; no existing files changed) |

### 14.4 Source Code Map

| Path | Contents |
| --- | --- |
| `backend/server.js` | Long-running Express entry point |
| `api/index.js` | Vercel serverless entry point |
| `backend/config/` | `db.js`, `env.js`, `cors.js`, `upload.js`, `redis.js`, `tenant.js` |
| `backend/controllers/` | 9 controllers (admin, ai, auth, cart, category, coupon, order, payment, product) |
| `backend/middleware/` | auth, validate, errorHandler, rateLimiter, rateLimitStore, cacheMiddleware, tenant, security |
| `backend/models/` | User, Product, Category, Cart, Order, Coupon |
| `backend/routes/` | 11 route modules |
| `backend/schemas/index.js` | Zod request validation schemas |
| `backend/utils/` | pricing, NLP engine modules, email, tokens, lockout, AppError |
| `backend/scripts/` | Smoke, demo, deploy verification, AI coverage, price-tampering proof |
| `backend/tests/` | 10 unit files + 4 integration files + DB helper |
| `frontend/src/pages/` | 21 page components |
| `frontend/src/components/` | Admin analytics, auth guard, common components, layout, UI library |
| `frontend/src/context/` | AuthContext, CartContext, WishlistContext |
| `frontend/src/hooks/` | useProduct, useDebounce |
| `frontend/src/services/` | Axios API clients |
| `frontend/src/routes/AppRoutes.jsx` | Lazy-loaded route table and guards |
| `.github/workflows/` | `ci.yml`, `monitor.yml` |
| `.github/` | CODEOWNERS, PR template |

---

## 15. Known Limitations, Outstanding Actions & Documentation Drift

### 15.1 Known Limitations

| Limitation | Detail | Priority |
| --- | --- | --- |
| Image uploads don't persist on Vercel | Serverless filesystem is read-only; needs object storage (S3/Cloudinary/Vercel Blob) | High |
| Single-tenant only | One catalogue, one global admin; multi-tenancy scaffolding disabled | Medium |
| Rate limits need Redis in production | In-memory counters reset on cold start or per instance | Medium |
| No background job queue | Order transitions, coupon reconciliation, cart cleanup run inline | Medium |
| No maps integration | Store locator / delivery zones unimplemented | Low |
| `Product.category` is a string | Not a foreign key; deletion orphans products | Medium |
| Order creation not transactional | Partial failures possible without replica-set transactions | Medium |

### 15.2 Actions Requiring Human / External Access

| ID | Item | Reason it cannot be automated |
| --- | --- | --- |
| A1 | Apply branch protection on GitHub | Server-side GitHub repository setting; checklist in `docs/BRANCH_PROTECTION.md` |
| A2 | Create `develop` branch | Only `main` exists; branching model currently theoretical |
| A6 | Rotate the Groq API key | Pasted in plaintext during development; assume compromised |
| A7 | Pin MongoDB Atlas region | Cluster default may differ from deployment region |
| A8 | Run `npm run seed` before demo | Creates demo admin, customer, and `DEMO10` coupon |
| A9 | Deploy to Vercel | Needs Vercel account + dashboard env vars |
| A10 | Set `PRODUCTION_URL` repository variable | Required by health monitor workflow |
| — | Conduct user interviews (Week 1) | Requires real participants; no interviews have been performed |
| — | Remediate `npm audit` findings | Run `npm audit fix` and verify lockfiles/versions |

### 15.3 Documentation Drift Register (D1–D10)

Carried across Weeks 2–11 and acknowledged in Week 12. Highest-value remaining
work before academic submission.

| ID | Drift |
| --- | --- |
| D1 | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify Google Gemini; code uses Groq |
| D2 | SRS scope describes assistant as local NLP only, omitting the model-backed layer |
| D3 | NFR-29 claims "121+ tests"; current suite is 290 |
| D4 | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s |
| D5 | `SRD.md` §4 is titled "Data Flow Diagrams" but contains business process flows; real DFDs are in `ARCHITECTURE.md` §2 |
| D6 | Use case specifications live in `SRD.md`, not the SRS (IEEE 830 placement) |
| D7 | Use case diagram is textual only, not a rendered diagram |
| D8 | NFR-33 overstates cache coverage — only the unfiltered catalogue is cached, and caching is skipped when Redis is absent |
| D9 | Documents claim "background tasks" and "maps" are in scope; neither implemented |
| D10 | SRS/payment section should state totals are always server-computed |

---

## 16. Demonstration & Defense Guide

### 16.1 Ten-Minute Demo Script

| Minute | Flow | What to Show |
| --- | --- | --- |
| 0–1 | **Storefront** | Home page, product grid, category filters |
| 1–3 | **AI Assistant** | "gift for my dad under 2000" → real product cards; "gold necklace" → honest decline; `/api/ai/health` showing `local-nlp` |
| 3–5 | **Security demo** | Tamper with checkout total → `400 "Unrecognized keys"`; non-admin → `/admin` → 403/redirect |
| 5–7 | **Admin workstation** | Product CRUD, order status transitions, telemetry charts (revenue, low stock) |
| 7–9 | **CI/CD & deployment** | `npm test` (290 pass), `npm run test:coverage` (86.37%), `verify:deploy`, smoke suite (46/46) |
| 9–10 | **Q&A** | Architecture, limitations, future work |

Useful supporting commands:

```bash
# From repository root
npm install
npm run install:all

# Backend verification
cd backend
npm test
npm run test:coverage
npm run test:ai
npm run verify:deploy
npm run security:audit
npm run seed
npm start            # terminal 1

# In another terminal, with server running
npm run smoke
npm run demo
node scripts/prove-price-tampering.mjs

# Frontend
cd frontend
npm run dev
```

### 16.2 Key Talking Points

- **"Every product the assistant shows comes from a database row."** — id
  validation makes hallucination impossible.
- **"The server decides what you pay."** — a real price-tampering vulnerability
  was found, fixed structurally, and is demonstrable.
- **"Role is read from the database on every request."** — demotion takes effect
  immediately, not after token expiry.
- **"Works without a paid API key."** — local BM25 fallback; CI proves it.
- **"86.37% test coverage."** — exceeds the 70% gate; all key models at 100%.
- **"It degrades instead of breaking."** — AI, Redis, Stripe, and SMTP all have
  documented fallbacks.

### 16.3 Anticipated Supervisor Questions

| Question | Answer |
| --- | --- |
| Why is it single-tenant? | Honest scope decision: half-done multi-tenancy gives appearance without substance. Scaffolding exists, disabled by default (ADR 0003). |
| What if Groq goes down? | Local BM25 answers everything; `/api/ai/health` reports `local-nlp`. CI runs without `GROQ_API_KEY`. |
| How do you know tests cover enough? | 86.37% line coverage, above the 70% gate enforced in CI; key layers at ~100%. |
| Can images be uploaded in production? | Not on Vercel's read-only filesystem — needs object storage. Documented limitation. |
| What is still unfinished? | Branch protection (manual GitHub setting), Vercel deploy (needs env vars), documentation drift (D1–D10), Week 1 interviews, and `npm audit` fixes. |
| Did you find any real bugs? | Yes — four critical vulnerabilities plus multiple model/validation gaps, each documented with root cause and fix. |

---

## 17. Conclusion & Next Steps

ShopAI is a complete, demonstrable MVP built over twelve weeks. It includes
secure authentication, server-owned business logic, an unhallucinating AI
assistant, a protected admin workstation with telemetry, automated tests at
86.37% coverage, OWASP-aligned security controls, and a CI/CD pipeline with
health monitoring, all deployable to zero-cost cloud infrastructure with SSL.

### Recommended Next Steps Before Submission

1. Close documentation drift D1–D10 and reconcile the SRS with the implemented
   system.
2. Deploy to Vercel and set `PRODUCTION_URL` so health monitoring becomes live.
3. Apply branch protection and create the `develop` branch.
4. Remediate `npm audit` findings with `npm audit fix` and verify.
5. Fix the `Product.category` foreign-key defect and consider transactional
   order creation.
6. Conduct the Week 1 user interviews and revise personas/problem statement.
7. Rotate any secrets exposed during development.
8. Consider object storage for production image uploads.

---

## 18. Detailed Requirements & Use Case Traceability

### 18.1 Functional Requirements Traceability

All functional requirements from `SRS-Complete.md` are grouped below with their
implementation evidence in the current repository. Priorities follow the SRS
(MoSCoW). Differences between the SRS and code are stated explicitly.

| IDs | Requirement Summary (Priority) | Implementation / Status |
| --- | --- | --- |
| FR-1.1–1.5 | Home: hero CTA, category grid, featured products, Product Wheel, category navigation (3 High, 1 Medium) | LandingPage components, `GET /api/categories`, `GET /api/products`, `ProductWheel.jsx` |
| FR-2.1–2.9 | PLP: pagination, full-text search, category/price/deals filters, sorting, grid/list toggle, mobile drawer, page size (6 High, 3 Medium) | `Shop.jsx`; query params `search`, `category`, `minPrice`, `maxPrice`, `deals`, `sort`, `page`, `limit`; text index covers name/category; Redis caches unfiltered queries only |
| FR-3.1–3.7 | PDP: gallery, price/discount, stock, quantity capped at stock, add to cart, wishlist, related products (5 High, 2 Medium) | `ProductDetail.jsx`, `image`+`images`, derived `isDeal`/`inStock`, `CartContext`, `WishlistContext`, `/products/:id/recommendations` |
| FR-4.1–4.7 | Cart: versioned localStorage, quantity edit, remove, summary, coupon validation, guest cart, free-shipping indicator (5 High, 1 Medium, 1 Low) | `CartContext`, cart service/routes, `pricing.js`; checkout recomputes live prices (Gap 4) |
| FR-5.1–5.6 | Checkout: address, guest checkout, Stripe, JazzCash, session verification, confirmation page (High) | Checkout form, `POST /orders/guest`, payment routes; Stripe is demonstrated path; JazzCash route surface present; `/order-success` |
| FR-6.1–6.12 | Auth: register/login, HttpOnly cookie, 7-day JWT, logout, profile, password change, token invalidation, protected routes, reset flow (High/Medium) | `authController`, `protect`, bcrypt 12 rounds, `tokenVersion`, SHA-256 single-use reset token, Nodemailer with console fallback; lockout added beyond SRS |
| FR-7.1–7.4 | Order tracking: six-stage visual tracker, order details, status history, order history (2 High, 2 Medium) | `OrderTracker.jsx`, `MyOrders.jsx`, `GET /orders/mine`, `statusHistory` |
| FR-8.1–8.3 | Wishlist: toggle, localStorage persistence, dedicated page (Medium) | Context and persistence delivered; standalone wishlist page absent — **partial** |
| FR-9.1–9.12 | Assistant: local NLP/BM25 retrieval, fuzzy matching, synonyms, price/deal/attribute/sort/gift intents, catalogue-only results, health check (High/Medium/Low) | `utils/nlp/*`, `POST /ai/chat`, `GET /ai/health`; optional Groq layer disabled without key (drift D2) |
| FR-10.1–10.7 | Admin dashboard: role guard, 4 KPIs, growth %, revenue/category charts, top products, recent orders (High/Medium) | `AdminSalesDashboard.jsx`, `GET /api/admin/sales-analytics`; aggregation pipelines |
| FR-11.1–11.7 | Product admin: CRUD, multi-image upload ≤5 MB, type/MIME validation, search/pagination, stock edit (High/Medium) | `AdminDashboard.jsx`, product routes, Multer config; Vercel filesystem limitation documented |
| FR-12.1–12.5 | Order admin: list/filter, status updates, mark paid, stock deduction on confirmation, customer/payment detail (High) | `AdminOrders.jsx`, order routes; six-state transition validation and all-or-nothing stock deduction |
| FR-13.1–13.4 | Category admin: create/edit/delete with name/slug/image, unique names/slugs (High) | `Category` model and routes; string FK gap (Gap 1) |
| FR-14.1–14.5 | Coupon admin: CRUD, unique code, min order/expiry/usage/active validation (High) | `AdminCoupons.jsx`, `pricing.js`, coupon routes/toggle |

### 18.2 Non-Functional Requirements Matrix

| IDs / Area | Requirement & Target | Verification / Status |
| --- | --- | --- |
| NFR-1–6 Performance | UI load <3 s on 4G; API p95 <500 ms; assistant p95 <4 s (model) / <200 ms (local); DB p95 <100 ms; boot index <500 ms; bundle <500 KB gzip | Bundle ~87 KB gzip; index warm 11 ms; load test for NFR-5 (100+ users) outstanding; other timings not formally re-measured |
| NFR-7–9 Availability | 99.5% uptime; separate rate budgets; limiters fail open | Monitor workflow configured; limiters implemented and tested |
| NFR-10–20 Security | bcrypt 12, HttpOnly/Secure/SameSite JWT, 7-day expiry, tokenVersion, hashed reset token, single-origin CORS, server validation, upload checks, production secret guard, generic errors, non-enumeration | Implemented and covered by tests/smoke; product/category writes still partly controller-validated (B1) |
| NFR-21–25 Usability | Responsive 375–1024 px, modern browsers, WCAG 2.1 AA, Framer Motion, toasts | Responsive/motion/toasts delivered; WCAG audit not formal — partial |
| NFR-26–30, 35–36 Maintainability | Consistent tooling, ESM, node:test, coverage floor, documentation, smoke suite, CI gates | ESM + node:test; 290 pass + 1 skip; 46-check smoke; CI configured; branch protection manual |
| NFR-31–34, 37–38 Scalability | Vercel limits, Atlas, Redis for limits/unfiltered cache only, lazy routes, optional model with local fallback, shared Redis counters in production | `vercel.json` + `verify:deploy`; lazy routes; fallback tested; shared counters documented as production requirement |

Additional controls beyond the SRS: per-account lockout (5 failures/15 min), DB-read
role on every request, constant-time login comparison, NoSQL operator stripping,
security headers (CSP/HSTS/X-Frame-Options/nosniff) and CI secret scanning.
**Rate budgets:** auth 10/15 min; password reset 5/hour; checkout 20/hour;
general 100/15 min. Limiters are separate so login abuse cannot block recovery.

### 18.3 Use Case Catalogue

| Use Case | Actors | Goal | Key Flow / Rules | Priority |
| --- | --- | --- | --- | --- |
| UC-01 Browse & Search | Guest, User | Find products without knowing taxonomy | Filters/sort/pagination; inclusive price bounds; unknowns → 404; empty state with Clear filters; filtered queries bypass cache | Must |
| UC-02 View Product | Guest, User | Evaluate product details | Gallery/price/stock; quantity capped at stock; out-of-stock disables cart | Must |
| UC-03 Manage Cart | User (guest client-side) | Assemble order and see cost | Client price rejected by schema; one cart per user (unique index); stock error names remaining | Must |
| UC-04 Apply Coupon | Guest, User | Reduce payable amount | Checks active/expiry/maxUses/minOrder; percentage clamped; 100% → zero, never negative | Should |
| UC-05 Checkout | Guest, User | Place order | Server recomputes from Product rows; strict schemas reject price fields; guest needs email; initial history entry | Must |
| UC-06 Process Payment | User, Guest, Provider | Pay securely | Stripe session or JazzCash surface; raw-body webhook; public verify returns no user data | Must |
| UC-07 Register/Login/Reset | Guest, User | Account access/recovery | bcrypt, HttpOnly JWT, role never client-set; 5 failures locks 15 min; reset uniform response, hashed token | Must |
| UC-08 Profile & Password | User | Maintain account | Name-only profile update; current password required; tokenVersion increments | Should |
| UC-09 Order History | User | Track purchases | Own orders only; six-state tracker; guest order admin access → 403 not 500 | Should |
| UC-10 Assistant | Guest, User | Describe need in natural language | Scope → intent → BM25 → validated products; off-topic declined locally; provider failure → `local-fallback` | Should |
| UC-11 Manage Products/Categories | Admin | Keep catalogue accurate | `protect`+`adminOnly`; DB role; product delete keeps order snapshots; validation names field | Must |
| UC-12 Fulfil Order | Admin | Progress order and stock | Forward-only states; `confirmed` deducts all-or-nothing; duplicate state rejected (no double deduction) | Must |
| UC-13 Manage Coupons | Admin | Create/retire promotions | Percentage ≤100, amount >0; code uppercase unique; couponCode recorded on order | Should |
| UC-14 Upload Image | Admin | Extend product creation | Extension/MIME + 5 MB; local disk only, not persistent on Vercel | Should |
| UC-15 Sales Analytics | Admin | Understand performance | Aggregation KPIs/charts; explicit empty state when no orders | Should |

### 18.4 End-to-End Flow Walkthroughs

| Flow | Steps Summary |
| --- | --- |
| 1. Guest buys with Stripe | Browse `GET /products` → PDP `GET /products/:id` → cart in localStorage → checkout sends address → backend verifies prices/stock and creates Stripe session from DB line items → user pays → raw-body webhook marks order paid → `/order-success` |
| 2. Register & profile | Register → duplicate check, bcrypt hash, default role user → JWT cookie 7 days → profile load → name-only update → password change increments tokenVersion retiring old tokens |
| 3. Forgot/reset password | Submit email → uniform response regardless of existence → found user gets 256-bit token, stored as SHA-256 hash with 1 h expiry → reset validates hash/expiry/single use, updates password + tokenVersion |
| 4. AI assistant | Chat POST → normalise text → scope gate → intent/entity parse → BM25 rank with fuzzy correction → optional model phrasing among retrieved rows → validate ids against DB → render cards + source label; follow-ups use recent history |
| 5. Track order | `GET /orders/mine` newest first → detail ownership check → six-stage tracker + statusHistory; refresh shows admin updates |
| 6. Admin adds product | Admin role verified from DB → fill fields → upload images (type/size checks) → POST product validated → list refreshes |
| 7. Admin processes order | `GET /orders` filtered → detail with guest/customer info → confirm triggers all-or-nothing stock deduction → advance dispatched → arrived_at_city → assigned_to_rider → delivered sets delivery flags |
| 8. Coupon at checkout | Cart subtotal → `POST /coupons/validate {code, orderTotal}` → check active/expiry/uses/min order, clamp discount → display new total → order creation re-validates, stores code/discount, increments usage |
| 9. Guest JazzCash surface | Guest address/email → payment initiation validates/recomputes → provider redirect → safe public verification matching order only → payment flags update |
| 10. Typo correction | Query with typo (e.g. "snikers under 3000") → vocabulary edit-distance correction → retrieval within price bound → product cards plus correction note |

### 18.5 Business Rules & State Machines

| Area | Enforced Rules |
| --- | --- |
| Pricing (`utils/pricing.js`) | Non-negative prices; deal derived from `originalPrice > price`; total = subtotal − discount + shipping; paise rounding boundaries; invalid/NaN money coerced, fractional quantities rejected; percentage clamped to subtotal; shipping assessed after discount and never negative; duplicate lines aggregated; client price/total fields rejected |
| Stock | Non-negative integer; deducted only on `confirmed`; all-or-nothing per order with shortfall named; duplicate current status rejected; out-of-stock disables add-to-cart; admin low-stock indicator ≤10 |
| Order | Six forward-only states; paid flags set by verification/webhook/admin; delivered flags set at `delivered`; guest requires email; totals server-owned; item name/price/image snapshotted; users own-order only |
| Coupon | Uppercase unique code; percentage ≤100; rejects inactive/expired/exhausted/below minimum; discount never exceeds subtotal; one coupon per order, `couponCode` stored; partial admin update omitting `discountType` must pass validation |
| Images & Access | Product requires primary image, gallery `images[]`; extension/MIME + 5 MB; Vercel upload not persistent; `/admin/*` client `requireAdmin` + server `protect, adminOnly`; role read from DB; password change/reset revokes via tokenVersion |

**Order state machine:**

```text
ordered → confirmed → dispatched → arrived_at_city → assigned_to_rider → delivered
```

`confirmed` deducts stock; `delivered` sets `isDelivered`/`deliveredAt`; each
transition appends `{ status, note, timestamp }` to `statusHistory`. Auth states:
Unauthenticated → Login/Register → Authenticated ↔ Expired (logout, expiry,
tokenVersion). Cart states: Empty → Has Items → Coupon Applied → Order Placed
(cart cleared). Guest carts live in localStorage; user carts in MongoDB.

---

## 19. Data Dictionary & API Reference

### 19.1 Collections & Field Dictionary

| Collection | Fields & Constraints | Indexes / Notes |
| --- | --- | --- |
| **User** | `_id`; `name` required; `email` required unique lowercase; `password` bcrypt 12 rounds (removed by toJSON); `role` enum user/admin default user; `tokenVersion` default 0; `resetPasswordToken` SHA-256 hash (`select:false`); `resetPasswordExpires` (`select:false`); `tenantId` default null; timestamps | Unique `email`; `tenantId` index; role read from DB each request; tenancy disabled by default |
| **Product** | `_id`; `name` required max 200; `price` required min 0; `description` required max 2000; `category` required lowercase **string, not FK**; `stock` required min 0 default 0; `originalPrice` optional min 0 (presence > price marks deal); `image` required; `images[]` default []; `rating` 0–5 default 0; `numReviews` default 0; `tags[]`; timestamps | Text index `{name, category}`; `price`, `category` indexes; derived `isDeal`, `inStock`; Gap 1 category orphans; search index lacks description/tags |
| **Category** | `_id`; `name` required unique trim max 100; `slug` required unique lowercase; `image` required; timestamps | Unique `name`, `slug`; deletion can orphan products |
| **Cart** | `_id`; `user` ObjectId→User required unique; `items[]` embedded `{ product: ObjectId→Product required; quantity: Number required min 1; price: snapshot }`; timestamps | Unique `user` (one cart per user); Gap 4 snapshot may be stale, checkout recomputes |
| **Order** | `_id`; `user` ObjectId→User nullable (guest); `guestEmail`; `items[]` embedded `{ product, name, price, quantity min 1, image }` snapshots; `shippingAddress {fullName, phone, address, city, postalCode, country}`; `paymentMethod` default stripe; `itemsPrice`, `shippingPrice`, `discount` default 0, `couponCode`, `totalPrice` server-computed; `isPaid`/`paidAt`; `isDelivered`/`deliveredAt`; `status` enum six states default ordered; `statusHistory [{status, note, timestamp}]`; timestamps | Order snapshots survive product edits/deletes; no DB constraint on totals (Gap 3); couponCode added for audit; history append-only |
| **Coupon** | `_id`; `code` required unique uppercase max 20; `discountType` percentage/flat; `discountAmount` required min 0 (percentage ≤100); `minOrderValue` default 0; `maxUses` default null; `usedCount` default 0 (application-maintained); `expiresAt` default null; `isActive` default true; timestamps | Unique `code`; case-fold uniqueness relies on uppercase casting (Gap 5); validation in `utils/pricing.js` |

**Design decisions:** order items denormalise product data intentionally so history
records what was charged; `originalPrice` presence marks a deal (no contradictory
boolean); nullable `user` enables guest checkout; reset tokens are hashed;
`tokenVersion` gives instant session revocation; `statusHistory` is an
append-only audit trail. **Open gaps:** (1) `Product.category` string not FK;
(2) ensure discount amount retained for coupon audit; (3) totals lack DB
constraint; (4) cart price snapshot may be stale; (5) coupon uniqueness test for
`save10` vs `SAVE10`; plus search-index coverage.

### 19.2 API Conventions & Error Envelope

REST was chosen over GraphQL: views match resource boundaries, HTTP caching is
native, per-route rate limiting is simple, and GraphQL would add schema/resolver
cost without a driving requirement. Base URL `/api` (Vite proxies to `:5000`);
JSON; JWT in HttpOnly `SameSite=Strict` cookie; ids are Mongo ObjectId; dates ISO
8601 UTC; money numeric rupees without symbol; pagination `?page=1&limit=20` →
`{ products, page, pages, total }`. **Error shape:** `{ "message": "...", "field": "..." }`.

| Status | Meaning | Status | Meaning |
| --- | --- | --- | --- |
| 400 | Validation failed; unknown key named | 403 | Wrong role or not owner |
| 401 | Missing/invalid session | 404 | Resource/route not found |
| 409 | Duplicate email/coupon code | 429 | Rate limited; message states window |
| 500 | Unexpected; generic in production, no stack trace | 503 | Health DB down / payment provider unconfigured |

**Rate limiters:** `authLimiter` 10/15 min (login/register);
`passwordResetLimiter` 5/hour; `checkoutLimiter` 20/hour (orders/payment
creation); `generalLimiter` 100/15 min (rest, incl. AI chat). Upstash Redis
shared counters in production; fail-open on Redis outage.

### 19.3 Endpoint Catalogue

**Auth (`/api/auth`)**

| Method & Path | Auth / Limiter | Purpose |
| --- | --- | --- |
| POST `/register` | Public / auth | Create user; 201 token + safe user; 409 duplicate; password min 6 |
| POST `/login` | Public / auth | Verify, set HttpOnly cookie; identical failure for unknown email/wrong password |
| POST `/logout` | Public | Clears session cookie |
| GET `/profile` | protect | `{ id, name, email, role, createdAt }` |
| PUT `/profile` | protect | `{ name }` only; email/role not updatable |
| PUT `/password` | protect | `{ currentPassword, newPassword }`; increments tokenVersion |
| POST `/forgot-password` | Public / reset | Sends reset link or logs it; uniform response |
| POST `/reset-password/:token` | Public / reset | `{ password }`; hashed token, expiry, single use; increments tokenVersion |

**Products, Cart & Coupons**

| Method & Path | Auth | Purpose |
| --- | --- | --- |
| GET `/api/products` | Public | Filters `search`, `category`, `minPrice`, `maxPrice`, `deals`, `sort` (newest/price-asc/price-desc/rating), `page`, `limit`; unfiltered cached in Redis |
| GET `/api/products/:id` | Public | Product detail; 404 unknown id |
| GET `/api/products/:id/recommendations` | Public | Related product objects (same category/co-purchase heuristic) |
| POST `/api/products`, PUT/DELETE `/api/products/:id` | Admin | Product CRUD; allowlist/validation blocks mass assignment; delete keeps order snapshots |
| GET `/api/cart` | User | Cart with populated items and total |
| POST `/api/cart` | User | `{ productId, quantity }`; add/increment; strict schema rejects price |
| DELETE `/api/cart/:productId`, DELETE `/api/cart/clear` | User | Remove line / clear cart |
| POST `/api/coupons/validate` | User | `{ code, orderTotal }` → `{ valid, discount, finalTotal, coupon, message }` without committing |
| POST `/api/coupons/apply` | User | Commit validated discount to cart/order flow |
| GET `/api/coupons`, GET `/api/coupons/:id` | Admin | List / fetch coupon |
| POST `/api/coupons`, PUT/DELETE `/api/coupons/:id`, PATCH `/:id/toggle` | Admin | Coupon CRUD + activate/deactivate |

**Orders, Payments & AI**

| Method & Path | Auth / Limiter | Purpose |
| --- | --- | --- |
| POST `/api/orders/guest` | Public / checkout | Strict schema rejects price fields; requires guest email + address; server recomputes totals |
| POST `/api/orders` | User / checkout | Authenticated order; server recomputes prices/coupon |
| GET `/api/orders/mine` | User | Own orders newest first |
| GET `/api/orders` | Admin | All orders with filters/pagination |
| GET `/api/orders/:id` | User/Admin | Detail; ownership/admin; guest order misuse returns 403 |
| PUT `/api/orders/:id/pay` | Admin | Mark paid (`isPaid`, `paidAt`) |
| PUT `/api/orders/:id` | Admin | Validated status transition; appends statusHistory; stock logic on confirm |
| POST `/api/payments/create-checkout-session` | User / checkout | Stripe session from server-owned line items |
| POST `/api/payments/create-guest-checkout-session` | Public / checkout | Guest Stripe session |
| GET `/api/payments/verify-session` | Public | Verify payment for matching order; no user data returned |
| POST `/api/payments/create-jazzcash-order`, `/create-guest-jazzcash-order` | User/Public / checkout | JazzCash initiation route surface |
| POST `/api/payments/verify-jazzcash-payment` | Public | Safe public confirmation route |
| POST Stripe `/webhook` | Stripe signature | Raw-body webhook mounted before JSON parser; confirms payment |
| POST `/api/ai/chat` | Public / general | `{ message (1–500 chars), previous?, history? }` → `{ reply, products, source, meta }` |
| GET `/api/ai/health` | Public | `{ ok, engine, llm, rateLimit, products, indexed, vocabulary }` |

`source` values: `local`, `local+llm`, `local+llm+select`, `api`,
`local-fallback`, `unavailable`. Returned product ids are validated against the
database; `history` is untrusted (only user/assistant roles, non-empty, capped
recent turns). Payment routes are mounted under `/api`.

**Categories, Admin, Upload, Health, Gaps**

| Method & Path | Auth | Purpose |
| --- | --- | --- |
| GET `/api/categories` | Public | List categories |
| POST/PUT/DELETE `/api/categories[/:id]` | Admin | Category CRUD |
| GET `/api/admin/sales-analytics` | Admin | KPIs, revenue trend, category performance, top products, recent orders |
| POST `/api/upload` | Admin | Multipart image upload; extension/MIME + 5 MB; local disk only |
| GET `/api/health` | Public | 200 `ok:true` or 503 when database down |

Contract gaps: no full cart-replace endpoint; no shopper cancellation; no
shopper coupon listing; recommendation heuristic unspecified; no shipping quote
before checkout; orders pagination envelope differs from products; upload route
relies on general limiter; some older SRS endpoint names differ from implemented
routes — `API_CONTRACTS.md` and route files are implementation truth.

---

## 20. Architecture, UI & Flow Reference

### 20.1 Three Tiers, Trust Boundaries & DFD

| Tier | Responsibility | Technology / Deployment |
| --- | --- | --- |
| Presentation | Render, client state, UX-only validation | React 18, Vite, React Router, Tailwind, axios, Framer Motion, Recharts; static SPA on Vercel CDN |
| Application | Business rules, authN/authZ, validation, orchestration | Node/Express, Mongoose, jsonwebtoken, bcryptjs, multer, Zod; Vercel serverless (256 MB, 30 s) |
| Data | Durable storage, indexing, cache | MongoDB Atlas; optional Upstash Redis REST |

Tiers speak only to neighbours. Trust boundaries: **B1 browser→API** is
untrusted (server re-validates; HttpOnly cookie unreadable by JS; `protect`/
`adminOnly`; price/role never trusted); **B2 API→database** not crossed by
browser; **B3 API→third party** outbound only with server-side keys; **B4
assets→CDN** public with no secrets. `protect` reads role and tokenVersion from
the User collection each request.

**DFD Level 0** external entities: Shopper, Administrator, Stripe, JazzCash,
Model API, SMTP, D1 MongoDB, D2 Redis. **Level 1 processes:** 1.0 Browse/Search
(reads Products D1, Categories D6, cache D7); 2.0 Authenticate (Users/Sessions
D2); 3.0 Manage Cart (Carts D3); 4.0 Apply Coupon (Coupons D5); 5.0 Place Order
(writes Orders D4, reads Cart); 6.0 Process Payment (Stripe/JazzCash, writes
Orders); 7.0 Query Assistant (Products D1, optional Model API, cache D7); 8.0
Manage Catalogue (admin writes D1/D6); 9.0 Manage Orders (admin D4/D1); 10.0
Sales Analytics (aggregates D4). Auth checks are middleware, not processes; P4
and P6 are separate because they fail independently.

### 20.2 System Boundaries, Cloud Topology & Degradation

Inside boundary: React SPA, Express API, local assistant engine, models.
Integrated outside: Stripe, JazzCash, optional Groq API, SMTP, Redis/Upstash.
Explicitly outside: third-party auth, payment custody, logistics integrations,
inventory forecasting, product feeds. **Third-party inference boundary:** in
hosted-model modes, catalogue fields (id, name, price, category, rating, stock,
short description), shopper message and up to four prior turns leave the
boundary; credentials, JWTs, email addresses, shipping addresses and payment
data never do. Provider is optional; failure falls back to local BM25 reported
as `local-fallback`; returned ids are validated against the candidate pool.

Cloud topology: Vercel CDN/edge rewrites SPA static files and `/api/*` to a
serverless Express function; MongoDB Atlas stores six collections; Upstash
Redis over HTTPS REST provides shared counters/cache (serverless cannot hold
long-lived TCP); external outbound HTTPS/SMTP to providers. Raw-body Stripe
webhook is mounted before JSON parsing; SPA fallback prevents deep-link 404s.

| Failure | Behaviour | Rationale |
| --- | --- | --- |
| Redis unreachable | Limiters fail open; caching skipped; health degraded | Cache outage must not lock out users |
| Model API down/rate-limited | Local BM25 answers as `local-fallback` | Shop works without paid assistant |
| MongoDB unreachable | API 500; `/api/health` 503 | No partial-data mode |
| Stripe key missing | Payment routes 503; rest boots | Optional provider |
| SMTP missing | Reset link logged to server console | Dev-friendly fallback |
| Vercel uploads | File not persistent outside `/tmp` | Needs object storage |
| In-memory limits on serverless | Counters reset per cold start | Why Upstash is production requirement |

Development: Vite 5173, `node server.js` 5000, local/Atlas Mongo, optional local
Redis. Production: CDN static, serverless API, Atlas, Upstash, optional model
key, SSL automatic.

### 20.3 UI Routes, Design System & Wireframes

| Route | Page | Access | Route | Page | Access |
| --- | --- | --- | --- | --- | --- |
| `/` | LandingPage | Public | `/profile` | MyProfile | Protected |
| `/shop` | Shop | Public | `/orders` | MyOrders | Protected |
| `/product/:id` | ProductDetail | Public | `/order-success` | OrderSuccess | Public |
| `/cart` | Cart | Public | `/admin` | AdminDashboard | requireAdmin |
| `/checkout` | Checkout | Public | `/admin/orders` | AdminOrders | requireAdmin |
| `/login` | Login | Public | `/admin/sales` | AdminSalesDashboard | requireAdmin |
| `/register` | Register | Public | `/admin/coupons` | AdminCoupons | requireAdmin |
| `/forgot-password` | ForgotPassword | Public | `/about` | About | Public |
| `/reset-password/:token` | ResetPassword | Public | `/contact` | Contact | Public |
| `*` | NotFound | Public | `/faqs` | FAQs | Public |

A `Home` component exists for reuse; `/` uses `LandingPage`. All pages are lazy
via `React.lazy` (initial bundle ~87 KB gzip). Design tokens: dark surfaces
(`night-950/900/800`), `night-700` borders, green `primary-600/700` actions,
`gray-100/500` text, `rounded-xl/2xl`, 4 px Tailwind spacing. Shared top navbar
(logo, nav, search, auth, cart) and 56 px chat FAB on every view. Money always
via `formatCurrency`; images `object-cover` with error fallback; every list has
empty/loading(error)/skeleton states; touch targets ≥44 px; breakpoints 640/768/
1024/1280.

| Wireframe | Layout & Key Behaviour |
| --- | --- |
| WF-1 Shop | Desktop sidebar filters + grid/list toggle; mobile full-screen filter drawer with active count; URL is source of truth for filters/sort; card shows image, 2-line name, rating only if reviews >0, struck originalPrice only if deal, disabled out-of-stock action; empty state with Clear filters; skeleton cards |
| WF-2 Product Detail | Desktop two columns (gallery/thumbnails + purchase panel), stacked mobile; breadcrumbs; swipe/arrow gallery; discount % only when `originalPrice > price`; stock line and quantity capped/disabled at zero; Add to cart + Buy now; related strip; wishlist toggle; image-error fallback |
| WF-3 Cart | Line items with stepper/remove; summary with Subtotal/Discount/Shipping/Total; coupon input with inline validation; localStorage guest cart syncs on sign-in; empty state links Shop; totals recompute; checkout recomputes live prices |
| WF-4 Checkout | Three-step indicator Shipping → Payment → Done; sticky summary desktop; required fields validate on blur; guest email field; Stripe card redirect; server-owned totals; `/order-success` confirmation; inline errors + toasts |
| WF-5 AI Assistant | Persistent FAB chat; bottom sheet mobile, Escape closes; header caption reflects real engine (`api`, `local+llm`, `local-nlp`); user/assistant bubbles + product cards linking PDP; typo-correction note; honest-decline empty state; 1–500 char input, clear/loading states |
| WF-6 Admin Sales | Admin tab nav (Products/Orders/Coupons/Sales); 4 KPI cards with growth; revenue AreaChart, category PieChart, top-products and low-stock bars with empty states; recent orders table with badges; six-state fulfilment detail; server-side adminOnly is the real gate; responsive grids/scroll tables |

---

## 21. Testing, Security & Code Reference

### 21.1 Test Inventory & Verification Results

| Test File(s) | Scope / Coverage |
| --- | --- |
| `unit/pricing.test.js` (30) | Rounding, coupon clamping, shipping thresholds, total invariant |
| `unit/schemas.test.js` | Zod strict rejection of unknown keys; no price fields in orders |
| `unit/bm25.test.js`, `text.test.js`, `understand.test.js`, `scope.test.js`, `llm.test.js` | BM25 scoring/field weights, normalisation/tokenisation, intents/entities, topic gate, model fallback/output validation |
| `unit/env.test.js`, `loginLockout.test.js`, `tenant.test.js` | Production JWT secret guard; lockout threshold/case-insensitive email/reset/dummy hash; tenant resolution/no-op/fail-closed |
| `integration/auth.test.js` | Auth middleware, register/login, duplicate email, RBAC, tokenVersion |
| `integration/cache.test.js` (7) | Redis cache path + regression for null-client outage |
| `integration/rateLimit.test.js` | Route budgets and limiter behaviour |
| `integration/verticalSlice.test.js` (12) | Guest checkout → order created → admin confirms → stock deducted |
| `helpers/db.js` | Per-file isolated test DB helper; integration suites self-skip without Mongo |

Node's built-in `node:test` runner with `--test-concurrency=1`. **Result: 290
passing, 0 failing, 1 self-skipping** (243 unit, 47 integration). **Coverage:
86.37% lines, 81.33% branches, 77.99% functions**; models, pricing, schemas and
limiter at/near 100%; auth middleware 96.1%; NLP ~90–100%.

**Smoke suite (`scripts/smoke.mjs`): 46 checks over HTTP** — sections: service
reachability (health/DB/ready/frontend), catalogue (list non-empty, categories,
detail, 404, price filter), authentication (register, wrong password,
enumeration, short password, self-assigned role, cookie, profile excludes
password, protected 401), cart (read/add/reject client price/remove), checkout
and orders (guest order, price tampering blocked, plausible/consistent total,
overselling refused), coupons, authorisation (admin anonymous 401/customer 403),
assistant (health/index/replies existing ids/off-topic/empty rejected), admin
panel (seeded admin), security posture (forgot non-disclosure, unknown route
JSON, path traversal blocked). Repeat runs skip checks once rate limits engage
(expected). CI smoke runs without `GROQ_API_KEY` to prove fallback.

| Supporting Script | Result / Purpose |
| --- | --- |
| `test:ai` (`ai-coverage.mjs`) | 11/11 catalogue products reachable by natural language |
| `verify:deploy` | Route parity `server.js` vs `api/index.js`; dependency parity with `api/package.json` |
| `demo` | Scripted tour: readiness → browse → assistant → buy → administer |
| `prove-price-tampering.mjs` | Legitimate order accepted vs tampered order blocked (400) |
| `npm run build --prefix frontend` | Vite production build passes |
| `security:audit` | `npm audit --audit-level=moderate`; 9 transitive findings noted |

**Verification gaps:** load test for 100+ users not run; WCAG audit not formal;
audit findings not yet remediated; Week 1 user interviews not conducted. The
weekly archive records progression: 202 tests (Weeks 1–4), 222 (Week 5), 290
(Week 6 onward); 46/46 smoke and 11/11 AI reachability from Weeks 7–12.

### 21.2 Security Review & Remediation

`REVIEW.md` documents an internal review of `backend/` (~2,894 LOC at review),
`api/`, and `frontend/src/`; exploits were run locally before fixes. It stays
out of git because it contains exploit detail for then-unfixed flaws.

| Severity / Finding | Status / Fix |
| --- | --- |
| Critical: unguarded Redis dereference crashed `GET /api/products` with 500 | **Fixed:** null check at point of use + sync throw catch; regression tests fail if reverted |
| Critical: client-controlled prices (Rs 15,000 item for Rs 1) | **Fixed structurally:** server-owned pricing, strict schemas reject price fields, Stripe sessions from DB prices, webhook verification, tampering proof script |
| High: NoSQL operator injection (`{"$gt":""}`) in auth | **Fixed:** type validation + `nosqlSanitize` strips `$`/dot keys from body/query/params |
| High: mass assignment on product update | **Fixed:** allowlisted fields; strict write schemas |
| High: no central validation layer | **Fixed:** Zod `.strict()` + `req.validated` for auth/cart/coupons/orders; products/categories partly controller-validated (open B1) |
| High: demoted admin retained JWT role | **Fixed:** `protect` reads role from DB with tokenVersion (ADR 0004) |
| High: timing-based user enumeration on login | **Fixed:** constant-time compare against dummy bcrypt hash |
| Medium: no per-account limit; guest route unthrottled | **Fixed:** 5 failures/15 min lockout with generic message; checkout limiter on order/payment creation |
| Medium: 9 transitive audit findings (proxy-addr, nodemailer, qs, semver) | **Open:** CI audit gate active; `npm audit fix` outstanding |
| Low/feature: uploads not persistent on Vercel; unused Redis path | **Open:** object storage needed; document/remove unused path |

**Implemented controls:** HTTPS/HSTS/secure cookies; CSP, X-Frame-Options DENY,
nosniff, Referrer-Policy, X-XSS-Protection; strict input validation; NoSQL
sanitiser + script stripping; bcrypt 12, HttpOnly cookie JWT, hashed single-use
reset tokens, tokenVersion revocation; DB-read RBAC + ownership; separate
limiters with fail-open; server-owned payment totals + raw-body webhook; secrets
env-only + production boot guard + CI credential scan; central generic error
handler; dependency audit; assistant scope gate + retrieval-only products +
id validation; route/dependency parity check. **Threat coverage:** price
tampering, stolen JWT reuse, demoted admin, credential stuffing/enumeration,
NoSQL injection, XSS, clickjacking, malicious upload, prompt
injection/hallucination, secret leakage, Redis-outage DoS.

**Residual actions:** run `npm audit fix`; migrate product/category writes to
Zod; add transactions/idempotency for order+stock; object storage; branch
protection; rotate Groq key pasted during development; pin Atlas/Redis config;
periodic dependency review and retest.

### 21.3 Module Map

| Area | Modules / Files |
| --- | --- |
| Backend bootstrap/config | `server.js` (middleware order, mounts, graceful shutdown); `config/db.js` (pool 10, dev index sync), `env.js` (prod JWT guard), `cors.js` (single origin credentials), `redis.js` (best-effort), `upload.js` (Multer filters/5 MB), `tenant.js` (disabled by default) |
| Middleware | `auth.js` (`protect` JWT/tokenVersion/DB role, `adminOnly`), `validate.js` (Zod → `req.validated`), `rateLimiter.js` + `rateLimitStore.js` (4 budgets, Redis/memory), `cacheMiddleware.js`, `tenant.js`, `security.js` (NoSQL sanitise, headers, XSS strip), `errorHandler.js` |
| Controllers | `authController`, `productController` (filter/sort/pagination/recommendations/CRUD), `categoryController`, `cartController`, `orderController` (guest/auth create, mine, detail, admin pay/status), `paymentController` (Stripe/JazzCash), `couponController`, `adminController` (analytics), `aiController` |
| Domain / utilities | `schemas/index.js` (Zod), `utils/pricing.js` (`money`, `buildLineItems`, `applyCoupon`, `shippingFor`, `calculateOrder`), `utils/nlp/{text,understand,scope,ontology,bm25,engine,respond,llm}.js`, `generateToken.js`, `loginLockout.js`, `sendEmail.js`, `AppError.js`, `seed.js`/`seed.json` |
| Scripts | `smoke.mjs`, `demo.mjs`, `ai-coverage.mjs`, `verify-deployment.mjs`, `prove-price-tampering.mjs` |
| Frontend core | `main.jsx`, `App.jsx`, `routes/AppRoutes.jsx` (lazy pages, public/protected/admin guards), `components/layout/{Layout,Navbar,Footer}.jsx`, `ProtectedRoute.jsx`, contexts `AuthContext`, `CartContext`, `WishlistContext`, `ErrorBoundary`, services `api/auth/product/category/order/payment/admin`, hooks `useProduct`/`useDebounce`, utils `formatCurrency`/`constants`/`products`, Tailwind dark tokens |
| Frontend UI | `ProductCard`, `ProductWheel`, `ProductSkeleton`, `RecommendedProducts`, `StarRating`, `QuantitySelector`, `AIAssistant`, `OrderTracker`, `AdminAnalytics`, `Button`, `Icons`, `ModalDrawer`; pages: 21 including storefront, auth, account, order, and four admin screens |

Seed: 12 products across six categories (electronics, fashion, home-living,
beauty, sports, books), demo admin/customer accounts (skip with
`SEED_DEMO_USERS=false`) and `DEMO10` coupon (10% off orders over Rs 500).
Seed refuses destructive truncate without `--force`. Example rows include
headphones Rs 349.99, cotton T-shirt Rs 29.99, leather watch Rs 189.99,
bluetooth speaker Rs 79.99, coffee set Rs 54.99, serum Rs 42.99, yoga mat
Rs 68.99, clean-code book Rs 34.99; inspect `backend/seed.json` for exact values.

---

## 22. Operations & Deployment Runbook

### 22.1 Setup & Environment

```bash
npm run install:all                 # root + frontend + backend + api (or npm install --prefix each)
cp .env.example backend/.env       # configure values below
npm run seed --prefix backend      # catalogue, categories, demo users, DEMO10
npm run dev                        # backend :5000 + frontend :5173 via Vite proxy
```

| Variable | Required / Notes | Variable | Required / Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | production enforces guards | `JWT_SECRET` | **Yes in production**; refuses boot if absent |
| `MONGO_URI` | **Yes** local/Atlas | `PORT` / `JWT_EXPIRES_IN` | 5000 / 7d defaults |
| `CLIENT_URL` | **Yes** CORS + reset link | `STRIPE_SECRET_KEY` | Optional; absent → 503 |
| `STRIPE_WEBHOOK_SECRET` | Optional raw-body verification | `SMTP_*`, `MAIL_FROM` | Optional; absent → console link |
| `GROQ_API_KEY` / `GROQ_MODEL` / `GROQ_ASSISTANT_MODE` | Optional model rephrasing; local fallback | `UPSTASH_REDIS_REST_URL` / `_TOKEN` | Production recommended for shared limits/cache |
| `SEED_DEMO_USERS` | `false` skips demo users on seed | | |

Prerequisites: Node 18+ (CI Node 20), MongoDB 5+, optional Stripe/SMTP/Groq/
Upstash. Demo accounts default `admin@demo.local`/`customer@demo.local` and
`DEMO10`; development/demo only — never seed defaults into public deployment.

### 22.2 Production Deployment & CI/CD

1. Link repo to Vercel and set env vars (`MONGO_URI`, `JWT_SECRET`,
   `CLIENT_URL`, optional providers/Redis).
2. Confirm `vercel.json`: build frontend, output `frontend/dist`, install `api`
   + `frontend`, `/api/*` rewrite, SPA fallback, function 256 MB/30 s.
3. Run `npm run verify:deploy --prefix backend` for route/dependency parity.
4. Deploy `vercel --prod`; confirm SSL and `GET /api/health` → 200 `ok:true`.
5. Set GitHub repo variable `PRODUCTION_URL` for `monitor.yml` (every 15 min);
   optional `HEALTH_ALERT_WEBHOOK` secret for Slack/Discord alerts.

| Workflow Job | Steps / Gates |
| --- | --- |
| `verify` (CI) | Node 20 + npm cache; install root/backend/frontend/api; `verify:deploy`; `test:ai`; `npm test`; coverage ≥70% gate; `security:audit`; frontend build; MongoDB 7 service |
| `smoke` (needs verify) | Install backend; seed Mongo; start server and poll `/api/health` up to 30 s; run smoke without Groq key (`SMOKE_FRONTEND` informational) |
| `security` | `git grep` credential-pattern scan (Stripe/Groq/GitHub/AWS), excluding lockfiles and `.env.example` |
| `monitor.yml` | Every 15 min/manual; reads `PRODUCTION_URL` (warns if unset); curl `/api/health` 10 s timeout; requires 200 + `ok:true`; fails with annotation/optional webhook |

CI runs on push and PR to `main` with concurrency cancellation.

### 22.3 Troubleshooting & Pre-Submission Checklist

| Symptom | Cause / Fix |
| --- | --- |
| Products 500/blank | Redis (fixed regression) or MongoDB unreachable; check `/api/health` |
| Server refuses production boot | `JWT_SECRET` missing; set in environment |
| Payments 503 | Stripe keys absent; set keys or ignore in dev |
| Assistant `local-nlp`/unavailable | No `GROQ_API_KEY`; expected local degradation |
| Reset email missing | SMTP unset; check server log for link |
| Rate limits hit during repeated smoke | In-memory window active; wait or rerun later |
| Vercel module import error | Dependency absent from `api/package.json`; run `verify:deploy` |
| Upload disappears on Vercel | Read-only filesystem; use object storage |
| Duplicate-email test fails locally | Index not built; tests call `syncIndexes()`; ensure Mongo running |
| Integration tests skip | MongoDB unreachable; starts self-skip by design |

**Pre-submission checklist:** close drift D1–D10; deploy to Vercel, verify SSL,
health and `PRODUCTION_URL`; enable branch protection and create `develop`;
rotate Groq key and audit `.env`; run `npm audit fix`; migrate product/category
validation to Zod; fix `Product.category` FK/integrity; consider transactions
for orders; adopt object storage for uploads; run Week 1 interviews, load test
and accessibility audit; archive weekly reports untouched.

---

## 23. Appendices

### Appendix A — Repository File Integrity Statement

- **New files added by this dossier:** `DOSSIER.md`, `DOSSIER.pdf`, and
  `DOSSIER.docx` (repository root). PDF and DOCX are renderings of the same
  source content.
- **Files intentionally left unchanged:** every pre-existing file, including
  `WEEK1_REPORT.md` through `WEEK12_REPORT.md`, all `SRS*.md`, `SRD.md`,
  `ARCHITECTURE.md`, `ERD.md`, `API_CONTRACTS.md`, `WIREFRAMES.md`,
  `Sequence_Diagrams.md`, `README.md`, `README-PRESENTATION.md`, `REVIEW.md`,
  `CONTRIBUTING.md`, source code, tests, workflows, and all course artefacts.
- Pre-existing uncommitted modifications in the working tree were not touched.

### Appendix B — Report Archive Quick Reference

| Report | Title | Link | Report | Title | Link |
| --- | --- | --- | --- | --- | --- |
| Week 1 | Problem Discovery & User Personas | [WEEK1_REPORT.md](WEEK1_REPORT.md) | Week 7 | Live Working Prototype Milestone Gate | [WEEK7_REPORT.md](WEEK7_REPORT.md) |
| Week 2 | Requirements Engineering | [WEEK2_REPORT.md](WEEK2_REPORT.md) | Week 8 | Secondary Modules & Third-Party APIs | [WEEK8_REPORT.md](WEEK8_REPORT.md) |
| Week 3 | High-Level Architecture & Cloud Topology | [WEEK3_REPORT.md](WEEK3_REPORT.md) | Week 9 | Admin Workstation & Consumer UX Polish | [WEEK9_REPORT.md](WEEK9_REPORT.md) |
| Week 4 | Database Modeling & UI Wireframes | [WEEK4_REPORT.md](WEEK4_REPORT.md) | Week 10 | Automated Testing & Security Audits | [WEEK10_REPORT.md](WEEK10_REPORT.md) |
| Week 5 | Project Scaffolding & Core Auth Layer | [WEEK5_REPORT.md](WEEK5_REPORT.md) | Week 11 | Zero-Cost Cloud Deployment & CI/CD | [WEEK11_REPORT.md](WEEK11_REPORT.md) |
| Week 6 | Core Business Logic & Vertical Slice | [WEEK6_REPORT.md](WEEK6_REPORT.md) | Week 12 | Final Project Report & Live Defense | [WEEK12_REPORT.md](WEEK12_REPORT.md) |

### Appendix C — Glossary

| Term | Meaning | Term | Meaning |
| --- | --- | --- | --- |
| BM25 | Probabilistic ranking function for local product retrieval | CI/CD | Continuous Integration / Deployment via GitHub Actions |
| DFD / ERD | Data Flow / Entity Relationship Diagram | RBAC | Role-Based Access Control |
| SRS / SRD | Software Requirements Specification / Requirements & Design | ADR | Architecture Decision Record |
| p95 | 95th percentile latency target | Smoke suite | End-to-end HTTP checks on assembled app |
| Fallback | Documented degraded mode when optional dependency fails | Server-owned pricing | Totals computed on server from catalogue data |

### Appendix D — Source Document Traceability

| Dossier Content | Primary Source(s) |
| --- | --- |
| Summary, problem, objectives, personas, requirements (§1–5, §18) | `README.md`, `README-PRESENTATION.md`, `SRS-Complete.md`, `SRD.md`, Weeks 1–2 |
| Architecture, flows, data model, API (§6–7, §18.4, §19–20) | `ARCHITECTURE.md`, `ERD.md`, `API_CONTRACTS.md`, `WIREFRAMES.md`, `Sequence_Diagrams.md`, `docs/adr/*`, Weeks 3–4 |
| Implementation, assistant, quality, security (§8–12, §21) | `backend/`, `frontend/src/`, `backend/utils/nlp/`, `REVIEW.md`, workflows, Weeks 5–12 |
| Weekly dossier & operations (§13–17, §22) | `WEEK1_REPORT.md`–`WEEK12_REPORT.md`, `.env.example`, `vercel.json`, `.github/workflows/` |
| Detailed traceability (§18–22) | Direct reading of current models, routes, schemas, tests, scripts and `SRS-Complete.md` |

### Appendix E — Rubric Alignment & Viva Preparation

| Assessment Area | Evidence | Suggested Demonstration |
| --- | --- | --- |
| Problem/users | Personas, problem statement, MVP map (§2–4) | Explain pain points before UI |
| Requirements | 81 FRs, 38 NFRs, 15 UCs, traceability (§5, §18) | Show where FR-9/NFR-16/17 are enforced |
| Architecture | Tiers, trust boundaries, DFD, topology, degradation (§6, §20) | Trace browser → MongoDB/cache request |
| Data model | Six collections, snapshots, indexes, gaps (§7, §19) | Defend denormalised order items and `originalPrice` |
| API design | REST rationale, envelopes, rate budgets, catalogue (§19) | Trigger 400/401/403/404/409/429/503 |
| Implementation | Pricing engine, schemas, assistant, admin (§8–9, §21) | Demo guest checkout, coupon, fulfilment, AI query |
| Security | Threat model, fixed critical/high findings, controls (§10, §21) | Run tampering proof and generic login failure |
| Testing | 290 tests, 86.37% coverage, 46 smoke, 11/11 AI (§11, §21) | Show test/coverage/smoke output |
| Deployment | Vercel config, CI jobs, monitoring, runbook (§12, §22) | Show workflow files and `/api/health` |
| Reflection | Drift register, unmeasured NFRs, residual risks (§15, §21) | Explain next steps and trade-offs |

**Likely viva questions:** Why not GraphQL? (resource-shaped views, native HTTP
caching, per-route budgets; GraphQL adds cost with no driving requirement.) How
does the AI avoid inventing products? (local BM25 over MongoDB is authoritative;
model only phrases/selects among retrieved rows; returned ids validated; no key
→ local answer with source label.) Where are prices computed? (`pricing.js` on
server; strict schemas reject client price fields; payment sessions use DB
prices.) What if Redis is down? (caching skipped, limiters fail open, catalogue
stays available; null-client regression test.) How is demoted-admin escalation
prevented? (`protect` reads role from DB each request.) Why deduct stock at
confirmation? (fulfilment commitment; all-or-nothing and duplicate-state
rejection prevent double deduction.) Why order item snapshots? (prices/names
change; order must record what was bought and paid.) Main improvements? (object
storage, category FK, full Zod coverage, transactions, audit fixes, load/WCAG
audits, deployment with branch protection.)

---

*End of Project Dossier — compiled from the repository's Week 1–12 reports and
current source tree without altering any existing project file.*

