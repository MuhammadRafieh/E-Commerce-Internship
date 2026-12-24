# Week 8 — Secondary Modules & Third-Party APIs

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 8
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

| Expected deliverable | Status | Artefact |
| --- | --- | --- |
| Third-party services integration (AI models, notifications, maps, payments) | ⚠️ **Partially delivered** | AI (Groq + local BM25), notifications (Nodemailer), payments (Stripe) integrated; maps **not yet** |
| Background tasks | ⚠️ **In progress** | `backend/config/redis.js` exists; no job queue or scheduled tasks wired yet |
| Error fallbacks | ✅ **Delivered** | `backend/middleware/errorHandler.js`, local NLP fallback when `GROQ_API_KEY` absent |

---

## 1. Work Completed

### 1.1 Third-party services integration

Three of four named third-party categories are wired in. Maps is the gap.

| Service | Purpose | Implementation | Status |
| --- | --- | --- | --- |
| **AI model** (Groq) | Shopping-assistant chat, catalogue Q&A | `backend/utils/nlp/llm.js`, `backend/routes/aiRoutes.js`, `backend/controllers/aiController.js` | ✅ Integrated |
| **AI fallback** (local BM25) | Answers when Groq is unavailable or rate-limited | `backend/utils/nlp/engine.js`, `backend/utils/nlp/bm25.js`, warmed at boot via `warmIndex()` | ✅ Integrated |
| **Notifications** (Nodemailer) | Password-reset emails, order confirmations | `backend/utils/sendEmail.js`, `backend/controllers/authController.js` (forgot-password) | ✅ Integrated |
| **Payments** (Stripe Checkout) | INR card payments, order creation on success | `backend/routes/paymentRoutes.js`, `backend/controllers/paymentController.js` | ✅ Integrated |
| **Maps** | Store locator / delivery-zone lookup | None | ❌ **Not integrated** |

**AI fallbacks proven.** With no `GROQ_API_KEY`, `/api/ai/health` reports `local-nlp` and the assistant still returns real products from the BM25 index. Groq is a graceful enhancement, not a hard dependency — the app boots and the assistant answers without a paid key (this is also enforced in CI: the smoke job runs without `GROQ_API_KEY`).

**Payments are server-owned.** `POST /api/payments/create-checkout-session` builds the Stripe session from server-computed line items; the client never supplies a total. This closes the price-tampering vector found in Week 6 on the payment surface as well.

### 1.2 Background tasks

Redis is configured (`backend/config/redis.js`) and the rate-limit store can target it, but there is **no background job queue and no scheduled tasks** yet. Work this week was limited to:

- Confirming Redis connectivity and the in-memory → Redis swap path (one file, `rateLimitStore.js`).
- Documenting what a background task would need: order status transitions (pending → confirmed → shipped), coupon `usedCount` reconciliation, and abandoned-cart cleanup.

Nothing is running asynchronously outside the request/response cycle yet.

### 1.3 Error fallbacks

- `backend/middleware/errorHandler.js` catches unhandled errors and responds with JSON (never a stack trace to the client) — already covered by the smoke suite's security-posture checks.
- AI degrades to local BM25 when Groq is missing or rate-limited; reported as `local-fallback` in `/api/ai/health`.
- Stripe initialization is conditional on `STRIPE_SECRET_KEY`; checkout is unavailable but the rest of the app stays up when the key is absent.

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| End-to-end smoke | `npm run smoke` | **46 passed, 0 failed, 0 skipped** |
| Unit + integration | `npm test` | **290 pass, 0 fail, 1 skipped** |
| AI reachability | `npm run test:ai` | **11/11 products** reachable |
| Production build | `npm run build` | Clean |
| Deployment surface | `npm run verify:deploy` | Consistent, including route and dependency parity |
| AI fallback (no key) | `GROQ_API_KEY= npm run smoke` | Assistant answers via local-nlp; smoke still passes |
| Stripe without key | `STRIPE_SECRET_KEY=` | App boots; checkout gracefully unavailable |

---

## 3. What to demonstrate

### 3.1 The assistant never depends on a paid key

Remove `GROQ_API_KEY`, restart, ask *"gift for my dad under 2000"* — it returns real product cards from the local BM25 index. Restore the key and the same query is answered by Groq. Show `/api/ai/health` flipping between `api` and `local-nlp`.

**Say:** "Groq is an enhancement. The assistant works without it, so a missing or rate-limited key never breaks checkout or browsing."

### 3.2 Password reset email lands

Trigger forgot-password, confirm a reset email is delivered (Nodemailer to a catch-all/inbox you control), then set a new password and log in with it.

**Say:** "Notifications go through one module (`sendEmail.js`), so templating and transport are declared once."

### 3.3 Stripe never trusts the client total

Initiate checkout, then attempt to tamper with the amount client-side. The server rejects it because the session is built from server-computed line items (`pricing.js`).

**Say:** "The client sends what they want; the server decides what it costs — on the payment surface too."

### 3.4 Errors never leak internals

Hit an unknown route and a malformed payload; both return JSON with a safe message, never a stack trace.

---

## 4. Outstanding

### Requires your action — a supervisor may ask about these

| # | Item | Why it cannot be automated |
| --- | --- | --- |
| **A1** | **Apply branch protection** | Server-side GitHub state. `docs/BRANCH_PROTECTION.md` is the checklist |
| **A2** | Create the `develop` branch | Only `main` exists; branching model in `CONTRIBUTING.md` is theoretical |
| **A6** | **Rotate the Groq API key** | Pasted in plaintext twice; assume compromised |
| **A7** | Pin the MongoDB Atlas region | Cluster default; may not match deployment region |
| **A8** | Run `npm run seed` before the demo | Creates demo admin, customer, and `DEMO10` coupon |

### Engineering debt found or created this week

| # | Item |
| --- | --- |
| **B6** | **No maps integration** — store locator / delivery zones unimplemented |
| **B7** | **No background job queue** — order state transitions, coupon reconciliation, and cart cleanup run inline (or not at all) |
| **B8** | Redis rate-limit store configured but not yet connected to `rateLimitStore.js` in production build |
| **B1–B5** | From Week 6/7: controller-level validation for products/categories, transactional order creation, `Coupon.usedCount` derivation, category foreign key, free-shipping docs |

### Documentation drift — D1–D8, carried for six weeks

| ID | Defect |
| --- | --- |
| **D1** | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify **Google Gemini**; the code uses **Groq** |
| **D3** | NFR-29 claims 121 tests; actual is **290** |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s |
| **D6** | Use case specs live in `SRD.md`, not the SRS (IEEE 830) |
| **D7** | Use case diagram is textual only |

Plus Week 8 additions to correct:

| ID | Defect |
| --- | --- |
| **D9** | Documents claim "background tasks" and "maps" are in scope; neither is implemented |
| **D10** | SRS/payment section should state that totals are server-computed, never client-supplied |

### Week 1 interviews — ten weeks outstanding

Still not done, and it now affects scope rather than only the report.

---

## 5. Next Week Objectives — Week 9

**Expected deliverable:** not yet supplied. Proposed, in priority order:

**W9.1 — Close the documentation drift (D1–D10).** Highest value. An SRS that contradicts the code undermines every deliverable that references it; Week 8 added two new drift items (maps, background tasks) that must be either removed from scope or implemented.

**W9.2 — Integrate maps.** Add a store-locator / delivery-zone endpoint (static GeoJSON or a maps provider), with a graceful offline fallback so the shop still works without it.

**W9.3 — Add a background job queue.** Wire Redis + a queue (e.g. Bull/Agenda or a lightweight in-process scheduler) for order status transitions, coupon `usedCount` reconciliation, and abandoned-cart cleanup. Record the choice as an ADR.

**W9.4 — Deploy to Vercel.** The prototype has never been deployed; `UPSTASH_REDIS_*`, the Groq/Gemini drift, and the upload limitation have never been exercised against a real serverless environment.

**W9.5 — Performance evidence.** NFR-2 and NFR-4 state targets with no measurement. Load-test catalogue, assistant, and checkout endpoints and record p95 figures against them.

**W9.6 — Remaining data-model defect.** `Product.category` is a string, not a foreign key; backfill an `ObjectId`, then enforce it with a migration.
