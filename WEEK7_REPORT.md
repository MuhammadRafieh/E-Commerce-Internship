# Week 7 — Live Working Prototype Milestone Gate

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 7
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Milestone status

| Expected deliverable | Status | Artefact |
| --- | --- | --- |
| End-to-end smoke testing | ✅ **Delivered and passing** | `backend/scripts/smoke.mjs` — 46/46 |
| Mid-term prototype demonstration | ✅ **Ready to run** | `backend/scripts/demo.mjs` |
| Supervisor evaluation | ⚠️ **Requires you** | See §5 — items only you can action |

The prototype is demonstrable. This report covers what to show, what state it is
in, and what a supervisor is most likely to probe.

---

## 1. Work Completed

### 1.1 End-to-end smoke testing — the gate before every demo

Every other suite tests the application in pieces. This one starts the assembled
server and drives it over HTTP, exactly as a browser does — the only way to
catch *"all tests pass but the app does not boot"*, which is the failure mode
that matters most before standing in front of someone.

```bash
cd backend
npm run smoke                 # against localhost:5000
npm run smoke -- --json       # machine-readable, for CI artefacts
SMOKE_URL=https://your-app.vercel.app npm run smoke
```

**46 checks across 9 sections**, all passing:

| Section | Checks |
| --- | --- |
| 1. Reachability | Health responds, database connected, service ready, frontend serving |
| 2. Catalogue | Products, categories, detail, 404 on unknown id, price filter |
| 3. Authentication | Register, wrong password, account enumeration, short password, self-assigned role, session cookie, profile never leaks the password |
| 4. Cart | Read, add, **rejects a client-supplied price**, remove |
| 5. Checkout | Guest order succeeds, **price tampering blocked**, server-computed total, total consistent with line items, overselling refused |
| 6. Coupons | Invalid coupon reported not crashed, requires a session |
| 7. Authorisation | Admin rejects anonymous (401), rejects a normal user (403) |
| 8. Assistant | Engine reported, catalogue indexed, replies, only real product ids, declines off-topic, empty message rejected |
| 9. Security posture | Forgot-password leaks no account existence, unknown route returns JSON not a stack trace, path traversal blocked |

### 1.2 Wired into CI

A new `smoke` job starts the server, waits for readiness, seeds the database,
and runs the suite. It runs **without `GROQ_API_KEY` on purpose** — the
assistant must answer without one, and CI should not depend on a paid API to
verify the app boots.

### 1.3 Demonstration walkthrough — `npm run demo`

A scripted tour through the flows worth showing, in the order that tells the
story: readiness → browse → discover with the assistant → buy → administer.
Each step prints what it did and what to look at on screen.

It is a *tour*, not a test — it continues past a failure and reports it, because
a demonstration that aborts halfway is worse than one that finishes and notes the
problem. `npm run smoke` is the pass/fail gate.

### 1.4 Four gaps found by building the smoke test

All four were found by checking the *running* application, not by unit tests.

| Gap | Why it mattered |
| --- | --- |
| `/api/health` was **not mounted in `api/index.js`** | The serverless deploy would not have had a readiness endpoint. Caught by the route parity check — the **third** deployment break it has found |
| `/api/ai/health` reported `indexed: false, vocabulary: 0` | The BM25 index built lazily on the first question, so a perfectly healthy server looked broken until someone happened to ask something. Now warmed at boot (`[ai] catalogue indexed in 11ms`) |
| The smoke suite was **not repeatable** | Running it twice inside the 15-minute rate-limit window failed 14 checks. A demo tool that breaks on the second run is worse than no tool |
| `seed.js` created **no admin account** | `/admin` could not be demonstrated at all — there was previously no way to get an admin short of a manual `mongosh` update |

### 1.5 Additions made while here

| Added | Why |
| --- | --- |
| `GET /api/health` | Readiness probe; returns **503** when the database is down, so a platform can act on it. Cheap — no queries, no external calls, so the probe does not depend on what it probes |
| `warmIndex()` in `engine.js` | Makes `/api/ai/health` truthful. Failure is logged, not fatal — the index rebuilds lazily anyway |
| Demo accounts and coupon in `seed.js` | `admin@demo.local` / `customer@demo.local`, plus `DEMO10` (10% off orders over Rs 500). Configurable via env, and `SEED_DEMO_USERS=false` skips them entirely. **Do not seed a public deployment with the defaults** |
| `--json` output | CI should not parse a coloured table |

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| **End-to-end smoke** | `npm run smoke` | **46 passed, 0 failed, 0 skipped** |
| Smoke repeatability | three consecutive runs | 37 passed, 0 failed, 7 skipped *(limiters engaged — expected)* |
| Unit + integration | `npm test` | **290 pass, 0 fail, 1 skipped** |
| Deployment surface | `npm run verify:deploy` | Consistent, including route and dependency parity |
| Assistant reachability | `npm run test:ai` | **11/11 products** |
| Production build | `npm run build` | Clean |

### The prototype's measured state

| Property | Value |
| --- | --- |
| Test suites | 291 tests across unit, integration, and E2E smoke |
| Backend routes | 11 modules |
| MongoDB models | 6 |
| React pages / components | 20 / 17 |
| Deployable units | 4 (SPA, serverless API, model layer, data access) |
| Architecture diagrams | 5 Mermaid blocks, all parse-validated |
| Critical vulnerabilities found and fixed | 2 (price tampering, privilege escalation on demotion) |

---

## 3. What to demonstrate

`npm run demo` walks all of it. In priority order, the things most worth saying
out loud:

### 3.1 The assistant cannot invent a product

```
"gift for my dad under 2000"
→ 6 real product cards, every price from a database row
```

Then ask it for something you do not stock — *"a gold necklace"* — and it says
so rather than offering the nearest unrelated item.

**Say:** "Every id it returns is validated against the catalogue before display.
If it invented one, the id is discarded."

### 3.2 The browser cannot set a price

Place an order, then edit the request to claim `totalPrice: 1`.

```
400 "Unrecognized keys: itemsPrice, shippingPrice, discount, totalPrice"
```

**Say:** "This was a real vulnerability. `POST /api/orders/guest` accepted the
total from the request body, on an unauthenticated route — a Rs 15,000 necklace
could be bought for Rs 1. The fix was structural: one module now owns every
number a shopper pays."

That demonstration — showing a bug you found and fixed — is worth more than any
feature.

### 3.3 Authorisation is immediate

Sign in as a normal user, request `/api/admin/orders`, get a 403. Explain that
role is read from the **database** on every request, not from the token, so a
demotion takes effect at once rather than at token expiry.

### 3.4 It degrades instead of breaking

With no `GROQ_API_KEY`, the assistant still answers using local BM25 retrieval.
Show `/api/ai/health` reporting `local-nlp` instead of `api`.

---

## 4. Outstanding

### Requires your action — a supervisor may ask about these

| # | Item | Why it cannot be automated |
| --- | --- | --- |
| **A1** | **Apply branch protection** | Server-side GitHub state. `docs/BRANCH_PROTECTION.md` is the checklist. Without it, the CI security scan is advisory rather than enforced |
| **A2** | Create the `develop` branch | Only `main` exists, so the branching model in `CONTRIBUTING.md` is theoretical |
| **A6** | **Rotate the Groq API key** | Pasted in plaintext twice in this conversation. Assume compromised |
| **A7** | Pin the MongoDB Atlas region | Currently the cluster default, which may not match the deployment region |
| **A8** | Run `npm run seed` before the demo | Creates the demo admin, customer and coupon |

### Known limitations to state honestly if asked

| Limitation | Detail |
| --- | --- |
| **Image uploads do not persist on Vercel** | The serverless filesystem is read-only outside `/tmp`. Needs object storage |
| **Single-tenant** | One catalogue, one global `admin`. Scaffolding exists but is disabled; see `docs/adr/0003-single-tenant.md` |
| **Rate limits need Redis in production** | In-process counters reset on every serverless cold start, so the limit is not applied |
| **Assistant is rate-limit sensitive on the free tier** | `api` mode costs one call per message. Falls back to local retrieval, reported as `local-fallback` |

### Documentation drift — D1–D8, carried for six weeks

Six documents now disagree with the code and with each other. **A supervisor
reading the SRS will find this.** The most serious:

| ID | Defect |
| --- | --- |
| **D1** | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify **Google Gemini** (`gemini-2.0-flash`); the code uses **Groq** |
| **D3** | NFR-29 claims 121 tests; actual is **290** |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s |
| **D6** | Use case specs live in `SRD.md`, not the SRS (IEEE 830) |
| **D7** | Use case diagram is textual only |

This is the highest-value remaining work. It is cheap to fix and it is the kind
of inconsistency a reviewer finds first.

### Week 1 interviews — nine weeks outstanding

Still not done, and it now affects scope rather than only the report.

---

## 5. Next Week Objectives — Week 8

**Expected deliverable:** not yet supplied. Proposed, in priority order:

**W8.1 — Close the documentation drift (D1–D8).** The single highest-value
item. An SRS that contradicts the code undermines every deliverable that
references it.

**W8.2 — Multi-tenant query scoping.** The last blocker on ADR 0003. Scope every
query by `tenantId` via model query helpers, so a filter cannot be forgotten at
a call site — a forgotten filter is a data leak across tenants.

**W8.3 — Browser-level E2E.** The smoke suite stops at HTTP. Playwright over the
real SPA would cover the layer above: the checkout form, admin order
confirmation, and the assistant widget as a user actually experiences it.

**W8.4 — Deploy to Vercel.** The prototype has never been deployed, so
`UPSTASH_REDIS_*`, the `GEMINI`/`GROQ` drift, and the upload limitation have
never been exercised against a real serverless environment. Everything verified
so far is local.

**W8.5 — Remaining data-model defect.** `Product.category` is a string, not a
foreign key. Deleting a category silently orphans products. Needs a migration:
backfill an `ObjectId`, then enforce it.

**W8.6 — Performance evidence.** NFR-2 and NFR-4 state targets with no
measurement. Load-test the catalogue and assistant endpoints and record actual
p95 figures against them.