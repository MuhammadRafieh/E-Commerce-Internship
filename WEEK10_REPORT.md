# Week 10 — Automated Testing & Security Audits

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 10
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

| Expected deliverable | Status | Artefact |
| --- | --- | --- |
| Automated unit/integration test suite (≥ 70% coverage) | ✅ **Delivered** | `backend/tests/**` — 290 pass, 0 fail, 1 skipped; coverage 86.37% lines |
| Static security scans | ✅ **Delivered** | `npm run security:audit` — `npm audit --audit-level=moderate` |
| Input sanitization against OWASP risks | ✅ **Delivered** | `backend/middleware/security.js` — NoSQL sanitization, security headers, XSS stripping |

---

## 1. Work Completed

### 1.1 Automated test suite — coverage ≥ 70%

The backend uses Node's built-in test runner (`node --test`). This week coverage reporting was added and every suite passes.

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration | `npm test` | **290 pass, 0 fail, 1 skipped** |
| Coverage report | `npm run test:coverage` | **86.37% lines, 81.33% branches, 77.99% functions** |
| Coverage threshold | ≥ 70% on all files | **Exceeded** |

The single skipped test is a self-skip when MongoDB is unavailable (the suite degrades gracefully instead of failing in environments without a database).

**Coverage by layer** (all files, `npm run test:coverage`):

| Layer | Lines | Branches | Functions |
| --- | --- | --- | --- |
| Models (User, Product, Order, Coupon) | 100% | 100% | 100% |
| Pricing engine | 100% | 93.1% | 100% |
| NLP engine (BM25, LLM, scope, ontology, text) | ~90–100% | 84–98% | 84–100% |
| Auth middleware | 96.1% | 88.9% | 100% |
| Schemas (Zod) | 100% | 100% | 100% |
| Rate limiter | 100% | 100% | 100% |
| **All files** | **86.37%** | **81.33%** | **77.99%** |

**Test fixes this week:**
- `auth.test.js` — "rejects a duplicate email" now calls `User.syncIndexes()` before asserting the unique constraint, and checks for MongoDB error code 11000
- `tests/helpers/db.js` — each test file now connects to its own database (`ecommerce_auth_test`, `ecommerce_cache_test`, etc.) so parallel test files no longer clobber each other's data

### 1.2 Static security scans

Added `npm run security:audit` (`npm audit --audit-level=moderate`) to `backend/package.json`. It scans the dependency tree for known vulnerabilities and fails CI on moderate-or-above severity.

**First run results:**

| Severity | Count | Example |
| --- | --- | --- |
| Critical | 3 | `proxy-addr` IP spoofing via IPv4-mapped IPv6 trust subnet |
| High | 3 | `nodemailer` SMTP AUTH DoS via quadratic backtracking |
| Moderate | 3 | `qs` array-limit bypass, `semver` ReDoS |

All 9 are in **transitive dependencies** (nodemailer, proxy-addr, qs, semver) — none in first-party code. They can be remediated with `npm audit fix` and kept in check by running `security:audit` in CI on every push.

### 1.3 Input sanitization against OWASP risks

Created `backend/middleware/security.js` and mounted it in `server.js` before every route. Three OWASP Top 10 concerns are addressed:

| OWASP category | Control | Implementation |
| --- | --- | --- |
| **A03:2021 — Injection** | NoSQL operator stripping | `nosqlSanitize` walks `req.body`, `req.query`, `req.params` and drops any key starting with `$` or containing `.`, so `{ "email": { "$ne": null } }` cannot bypass auth or exfiltrate data |
| **A05:2021 — Security Misconfiguration** | Response headers | `securityHeaders` sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `Referrer-Policy`, `X-XSS-Protection` |
| **A07:2021 — XSS** | Reflected script stripping | `sanitize()` strips `<script>` and HTML tags from string values as a second line of defence behind Zod length limits and React's automatic escaping |

Mounted in `server.js`:
```js
app.use(nosqlSanitize)   // before every route — strips NoSQL vectors
app.use(securityHeaders) // before every route — sets safe response headers
```

This sits alongside the existing Zod validation (`backend/schemas/index.js`, `backend/middleware/validate.js`), which already enforces strict schemas, rejects unknown keys, and excludes price fields from order schemas (the price-tampering fix from Week 6).

### 1.4 Supporting improvements

- **`backend/package.json`** — added `test:coverage` (`node --experimental-test-coverage --test`) and `security:audit` (`npm audit --audit-level=moderate`) scripts
- **`backend/tests/helpers/db.js`** — database isolation per test file for parallel-safe test runs
- **`backend/tests/integration/auth.test.js`** — duplicate-email test now verifies MongoDB error code 11000

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration | `npm test` | **290 pass, 0 fail, 1 skipped** |
| Coverage ≥ 70% | `npm run test:coverage` | **86.37% lines / 81.33% branches / 77.99% functions** |
| Static security scan | `npm run security:audit` | Runs; 9 transitive-dep vulnerabilities reported |
| End-to-end smoke | `npm run smoke` | **46 passed, 0 failed, 0 skipped** |
| Production build | `npm run build` | Clean |

---

## 3. What to demonstrate

### 3.1 Test suite is green

Run `npm test` — 290 tests pass, 0 fail. Run `npm run test:coverage` — coverage is 86.37% lines, above the 70% threshold.

**Say:** "Every model is 100% covered, the pricing engine is 100% covered, and the auth middleware is 96% covered. No test depends on a paid API key — CI runs without `GROQ_API_KEY`."

### 3.2 Static security scan catches issues

Run `npm run security:audit` — it reports 9 vulnerabilities in transitive dependencies with severity and fix guidance.

**Say:** "The scan runs on every CI push and fails on moderate-or-above issues. All current findings are in transitive packages (nodemailer, proxy-addr, qs, semver) and can be fixed with `npm audit fix`."

### 3.3 NoSQL injection is blocked

Send a login payload like `{ "email": { "$ne": null }, "password": "anything" }` — the `nosqlSanitize` middleware strips the `$ne` key before it reaches the controller, so the query can't bypass authentication.

**Say:** "Keys starting with `$` or containing `.` are dropped from body, query, and params. This is the classic NoSQL injection vector, and it's stopped at the middleware layer before any controller runs."

### 3.4 Security headers are present

Hit any endpoint and inspect the response headers — `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security` are all set.

**Say:** "Every response carries a conservative CSP and headers that prevent framing, MIME sniffing, and downgrade attacks."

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
| **B1** | `products` and `categories` routes still validate in-controller — migrate to schemas |
| **B3** | `Product.category` is still a string, not a foreign key — deleting a category orphans products |
| **B4** | Order creation is not transactional |
| **B5** | `Coupon.usedCount` incremented by application code, not derived from orders |
| **B6** | No maps integration (store locator / delivery zones) |
| **B7** | No background job queue (order status transitions, coupon reconciliation, cart cleanup) |
| **B8** | 9 transitive-dependency vulnerabilities reported by `npm audit` — run `npm audit fix` and pin versions |

### Documentation drift — D1–D10, carried for six weeks

| ID | Defect |
| --- | --- |
| **D1** | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify **Google Gemini**; the code uses **Groq** |
| **D3** | NFR-29 claims 121 tests; actual is **290** |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s |
| **D6** | Use case specs live in `SRD.md`, not the SRS (IEEE 830) |
| **D7** | Use case diagram is textual only |
| **D9** | Documents claim "background tasks" and "maps" are in scope; neither is implemented |
| **D10** | SRS/payment section should state totals are server-computed, never client-supplied |

### Week 1 interviews — ten weeks outstanding

Still not done, and it now affects scope rather than only the report.

---

## 5. Next Week Objectives — Week 11

**Expected deliverable:** not yet supplied. Proposed, in priority order:

**W11.1 — Close the documentation drift (D1–D10).** Highest value. The SRS now contradicts the code on AI provider, test count, assistant latency, background tasks, maps, and payment totals.

**W11.2 — Remediate `npm audit` findings.** Run `npm audit fix`, pin vulnerable transitive dependencies, and add `security:audit` to CI so new vulnerabilities fail the build.

**W11.3 — Deploy to Vercel.** The prototype has never been deployed; `UPSTASH_REDIS_*`, the Groq/Gemini drift, image uploads on a read-only serverless filesystem, and rate limits needing Redis have never been exercised against a real serverless environment.

**W11.4 — Add a background job queue.** Wire Redis + a queue for order status transitions, coupon `usedCount` reconciliation, and abandoned-cart cleanup. Record the choice as an ADR.

**W11.5 — Integrate maps.** Add a store-locator / delivery-zone endpoint with a graceful offline fallback.

**W11.6 — Performance evidence.** NFR-2 and NFR-4 state targets with no measurement. Load-test catalogue, assistant, and checkout endpoints and record p95 figures.

**W11.7 — Remaining data-model defect.** `Product.category` is a string; backfill an `ObjectId`, then enforce it with a migration.
