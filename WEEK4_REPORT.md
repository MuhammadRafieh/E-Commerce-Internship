# Week 4 — Database Modeling & UI Wireframes

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 4
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

All four Week 4 deliverables have been **produced**. Three new documents were
written this week from the source code rather than from existing documentation.

| Required deliverable | Status | Artefact |
| --- | --- | --- |
| ERD | ✅ **Delivered** | `ERD.md` §1 |
| REST/GraphQL API contracts | ✅ **Delivered** — REST, with reasoning recorded | `API_CONTRACTS.md` |
| Screen wireframes (4–6 views) | ✅ **Delivered** — 6 views | `WIREFRAMES.md` |
| ERD-derived design justification | ✅ **Delivered** | `ERD.md` §3–§5 |

Verification: the ERD and all four architecture diagrams were parsed
programmatically with Mermaid 11 — **5/5 blocks OK**. A diagram that does not
render is not a deliverable.

---

## 1. Work Completed

### `ERD.md` — created from the Mongoose schemas

No ERD existed. Every attribute was read from `backend/models/*.js` rather than
transcribed from `SRS-Complete.md` §5, because the requirements document has
drifted (see §4). The result is a 6-entity diagram covering `User`, `Category`,
`Product`, `Cart` (+ embedded `CartItem`), `Order` (+ embedded `OrderItem`) and
`Coupon`, with cardinality, foreign keys, uniqueness and required-field
constraints.

The document also records **why** the schema is shaped as it is — three
decisions that would otherwise look like mistakes:

1. **Order items denormalise product data.** `name`, `price` and `image` are
   snapshotted onto the order item. A price is a fact about the transaction, not
   the product — editing a product later must not rewrite what a customer was
   charged.
2. **`originalPrice` presence marks a deal**, with no `isDeal` boolean. A stored
   boolean could disagree with the prices it claims to compare; deriving it means
   it cannot drift.
3. **`statusHistory` is an append-only array** over a six-state order lifecycle,
   so the fulfilment path stays reconstructable.

### `API_CONTRACTS.md` — REST, chosen and justified

Full contracts for all 10 route modules: method, path, auth middleware, rate-limit
budget, request schema, success response, and error responses per endpoint.
Includes the shared error envelope, the four rate-limit budgets, and the
convention that **prices are never accepted from the client**.

GraphQL was considered and rejected in writing — no view needs a
non-resource-shaped query, the route modules already match resource boundaries,
and per-route rate limiting is harder with a single endpoint.

### `WIREFRAMES.md` — 6 primary views

| View | Covers |
| --- | --- |
| WF-1 Shop / PLP | Search, category, price, deals, sort, grid/list, pagination, mobile filter drawer |
| WF-2 Product Detail | Gallery, discount display, stock state, quantity selector, related products |
| WF-3 Cart | Quantity controls, remove, coupon entry, totals |
| WF-4 Checkout | Shipping form, payment selection, guest vs authenticated |
| WF-5 AI Assistant | Chat panel, inline product cards, engine caption |
| WF-6 Admin Sales | KPI tiles, charts, order table |

Plus a shared design system, a shared shell, and a cross-view consistency table
(money formatting, empty states, touch targets, breakpoints).

### Core features

The five MVP capabilities remain implemented: browse and filter, product detail,
cart and checkout, authentication, and the natural-language assistant.

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration tests | `npm test` | **202 pass, 0 fail, 1 skipped** |
| Pure unit tests | `npm run test:unit` | **167 pass**, no database needed |
| Assistant reachability | `npm run test:ai` | **11/11 products** reachable |
| Deployment route parity | `npm run verify:deploy` | Consistent |
| Production build | `npm run build` | Clean |
| **Mermaid validity** | Mermaid 11 + jsdom | **5/5 blocks parse** |

### Code review

`REVIEW.md` holds the internal architecture and security pass. CI runs a
credential-shape scan that fails the build on committed key-shaped strings, and
installs all four workspaces before running the suite.

---

## 3. Findings: five defects in the data model

Reading the schemas against how the controllers actually use them surfaced real
problems. These are **model-level, not cosmetic** — two are latent bugs.

### Gap 1 — `category` is a string, not a foreign key · *high*

`Product.category` is a required lowercase `String`. Nothing references
`Category`.

- Renaming or deleting a category **orphans products** silently — no error, no
  cascade.
- Category values can drift from `Category.name`. Because the assistant reads
  categories from the live product collection, a mismatch surfaces as "we don't
  have a section yet" rather than as a data error.

**Fix:** store an `ObjectId` referencing `Category`, or add a startup integrity
check that reports products whose category is unknown.

### Gap 2 — Coupon usage is not recorded on the order · *high*

`Order.discount` is a bare `Number`. **No coupon code is stored.** The order
controller writes `discount: discount || 0`; nothing links the order to the
coupon.

- "Which orders used `SAVE20`?" is **unanswerable** afterwards.
- A disputed discount has no evidence of what code applied or what it was worth.
- `Coupon.usedCount` is maintained by application code, not the database, so it
  can drift from the history it purports to reflect.

**Fix:** add `couponCode` and `couponDiscountAmount` to `Order`. A financial
adjustment belongs in the transaction record.

### Gap 3 — `Order.totalPrice` is stored with no constraint · *medium*

Four money fields are persisted and `totalPrice` is not computed by the database,
so nothing prevents a stored total from disagreeing with its components. It *is*
computed in application code — it needs a test pinning the arithmetic, not a
second source of truth.

### Gap 4 — `Cart.items[].price` is an unexplained snapshot · *medium*

Cart items store `price` at add-time. There is no comment explaining why, and no
code path refreshes it. **A stale snapshot means a wrong total at checkout** if a
product's price changed after being added.

**Fix:** derive cart pricing from the live `Product.price` at read time, or
document why the snapshot exists. As written this is a latent pricing bug.

### Gap 5 — Coupon code case-folding relies on application behaviour · *low*

`code` is `uppercase: true` **and** `unique: true`. Mongoose folds case on
write, so `save10` and `SAVE10` should not coexist — but that is enforced by the
ODM, not the database. A direct `db.coupon.insertOne()` would bypass it.

**Fix:** add a test asserting both forms cannot coexist.

### Additional observation — text search index is narrow

`Product` indexes `{ name: 'text', category: 'text' }` only. `description` and
`tags` are **not** in the text index, so a search for a word appearing only in a
description will not match. This may contradict FR-2.2 ("search across product
name, description, category, and tags"). Worth confirming.

### Facts corrected during this week's documentation

Writing contracts from the routes exposed three errors in my own draft, caught by
checking the source:

| Draft claim | Actual |
| --- | --- |
| Products use an `uploadLimiter` | **No such limiter exists** — only 4 limiters; product writes use `generalLimiter` |
| Coupons expose only `/validate` + CRUD | There is also **`POST /api/coupons/apply`**, which commits the discount |
| `adminOnly` alone protects admin routes | Always paired with `protect` — both middlewares apply |

---

## 4. Carried forward — still open

The requirements drift first identified in **Week 2** remains uncorrected and is
now contradicted by three documents:

| ID | Defect | Where it now conflicts |
| --- | --- | --- |
| **D1** | `SRD.md` §9.2, `SRS.md` REQ-AI-1 specify **Google Gemini** (`gemini-2.0-flash`); the code uses **Groq** (`openai/gpt-oss-120b`) | `ARCHITECTURE.md` §4 and `API_CONTRACTS.md` both document Groq |
| **D2** | SRS scope calls the assistant "local NLP" only | Contradicted by `ARCHITECTURE.md` §3 |
| **D3** | NFR-29 claims 121 tests | Actual: 202 |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s | `ARCHITECTURE.md` §4 shows the model as a dependency with a fallback |
| **D5** | `SRD.md` §4 titled "Data Flow Diagrams" holds process flows | Real DFDs now in `ARCHITECTURE.md` §2 |
| **D6** | Use case specs live in `SRD.md`, not the SRS (IEEE 830) | — |
| **D7** | Use case diagram is textual only | — |
| **D8** | NFR-33 overstates cache coverage — only the *unfiltered* catalogue is cached, and it is skipped entirely when Redis is absent | — |
| **D9** | No Node `engines` field in any `package.json` | Runtime version on Vercel is platform-default |

**Week 1 interviews also remain outstanding.** Personas and the problem statement
in `WEEK1_REPORT.md` are still labelled as unvalidated drafts.

---

## 5. Next Week Objectives — Week 5

**Expected deliverable:** Project Scaffolding & Core Auth Layer — repository
setup with branch protection, directory structure, database connection, and
secure multi-tenant user authentication.

### Starting position — what already exists

| Requirement | Current state | Gap |
| --- | --- | --- |
| **Repository setup** | Remote on GitHub, `main` only, 8 conventional commits, CI workflow green | **No branch protection** — cannot be verified from the CLI without admin; must be confirmed in GitHub Settings |
| **Branch protection** | Unknown | Only one branch exists (`main`), so no `develop`/feature-branch workflow is in evidence |
| **Directory structure** | 4 workspaces (`api`, `backend`, `frontend`, root) | No documented architecture decision record explaining the split |
| **Database connection** | `config/db.js` with 3 retries, 5 s backoff, graceful SIGINT | Adequate. **No `engines` pin**, no connection-pool guidance, no documented Atlas IP allow-list |
| **Auth** | JWT in HttpOnly cookie, bcrypt 12 rounds, 7-day expiry, `tokenVersion` revocation, hashed single-use reset tokens, RBAC | **Not multi-tenant** — see below |

### Objectives

**W5.1 — Confirm and document branch protection.** Cannot be verified from the
command line, so check GitHub → Settings → Branches and record what is actually
enabled. Required settings: require a PR before merge, require status checks to
pass (CI already provides four), require branches to be up to date, block force
pushes, and restrict deletion. Add a second branch to make the workflow real
rather than theoretical.

**W5.2 — Establish a branching strategy.** Only `main` exists. Introduce
`develop` plus short-lived feature branches, or document deliberately staying on
`main` with trunk-based development and PR review. Either is defensible; having
no stated strategy is not.

**W5.3 — Record the directory-structure decision.** The four-workspace split
(`api` for serverless, `backend` for the long-running server, `frontend` for the
SPA, root for tooling) is a real architectural choice with a real cost — it
duplicates dependencies and forces the route-parity check to exist at all
(`verify:deploy`). Write down why it was chosen and what it costs.

**W5.4 — Address multi-tenancy head-on.** This is the substantive item. The
brief asks for *"secure multi-tenant user authentication"*, and **the system is
currently single-tenant**: one shared catalogue, one `admin` role, and no
`tenantId` on any model.

Three options, and the choice should be recorded rather than assumed:

1. **Single-tenant, documented as such** — valid if the project is one store.
   Write down that decision and why, and what would have to change to go
   multi-tenant.
2. **Add `tenantId` to every model now** — correct isolation, but it touches
   all 6 models, every query, and the assistant's catalogue reads. Significant.
3. **Defer, with a written migration plan** — the pragmatic internship choice:
   note the columns and indexes that would be needed.

Silently claiming multi-tenancy would be the only unacceptable option.

**W5.5 — Harden the auth layer against the findings already recorded.**
`REVIEW.md` holds unresolved items; close them, or state why each remains open.
Also worth adding: account lockout after repeated failures, and an audit trail
of admin actions.

**W5.6 — Fix the data-model defects from this week** (carry forward, ordered by
severity): coupon code not stored on orders (Gap 2), cart price snapshot (Gap 4),
category foreign key (Gap 1). Each is small on its own and all three touch data
that should not be wrong.

**W5.7 — Close the accumulated documentation drift.** Nine items (D1–D9) have
now been carried for three weeks and are contradicted by four separate
documents. Correcting them is cheaper than explaining them later.