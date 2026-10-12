# Week 5 — Project Scaffolding & Core Auth Layer

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 5
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

| Required deliverable | Status | Evidence |
| --- | --- | --- |
| Repository setup | ✅ **Delivered** | `.github/CODEOWNERS`, PR template, CI on 4 workspaces |
| Branch protection | ⚠️ **Cannot be verified from the CLI** | `docs/BRANCH_PROTECTION.md` — manual checklist, **not yet applied** |
| Directory structure | ✅ **Delivered** | `docs/adr/0001-monorepo-layout.md` |
| Database connection | ✅ **Delivered and hardened** | `backend/config/db.js` |
| Secure multi-tenant authentication | ⚠️ **Partially delivered — and honestly so** | `docs/adr/0003-single-tenant.md` |

**The one thing to read before submitting:** the system is **single-tenant**. The
brief asked for multi-tenant; the code is not, and claiming otherwise would be
dishonest. Scaffolding is in place and **disabled by default**. Reasoning in
§3.1.

---

## 1. Work Completed

### 1.1 Repository setup

| Artefact | File | Purpose |
| --- | --- | --- |
| Contribution guide | `CONTRIBUTING.md` | Setup, branching model, commit convention, PR checklist |
| PR template | `.github/PULL_REQUEST_TEMPLATE.md` | What changed, why, how verified, risk level |
| Code owners | `.github/CODEOWNERS` | Review routing for auth, payments, orders, deploy, CI |
| Branch protection checklist | `docs/BRANCH_PROTECTION.md` | Manual configuration, with verification |
| Line endings | `.gitattributes` | LF enforced; `.docx`/images marked binary |
| Editor config | `.editorconfig` | 2-space, UTF-8, LF, trailing whitespace |
| Node pin | all 4 `package.json` | `engines.node: >=18.0.0` |

**CODEOWNERS** covers the high-risk paths specifically: `middleware/auth.js`,
`utils/loginLockout.js`, `config/tenant.js`, `middleware/tenant.js`,
`models/User.js`, the payment and order controllers, `vercel.json`, and CI.
It only *enforces* anything if "Require review from Code Owners" is enabled —
which the checklist covers, because a CODEOWNERS file that is not enforced is
just documentation.

### 1.2 Directory structure — documented, not just described

`docs/adr/0001-monorepo-layout.md` records why the repo is split into four
install roots, **including what it costs**: `express` and `mongoose` are
duplicated across `api/` and `backend/`, and route parity between the two entry
points is not free — `verify:deploy` exists precisely because they can drift,
and it has already caught the AI assistant, admin panel, coupons and uploads
being mounted only locally.

### 1.3 Database connection — hardened

| Change | Reason |
| --- | --- |
| `maxPoolSize: 10`, `minPoolSize: 1` | Mongoose defaults to 100. A serverless function cannot sustain that; the surplus sits in `TIME_WAIT` and exhausts ephemeral ports |
| `retryWrites: true` | Without it, a network blip mid-write can leave a write acknowledged but not durable |
| Explicit `syncIndexes()` in development | Index building no longer competes with the first real requests |
| `SIGTERM` handling added | Previously only `SIGINT`. Serverless invocations are killed **without** `SIGINT` — this was the actual gap |

### 1.4 Authentication — three defects found and fixed

**1. Privilege escalation on role change** · `backend/middleware/auth.js`

`protect` built `req.user.role` from the **token's claim** while checking
`tokenVersion` against the **database**. Only a password change increments
`tokenVersion`.

So demoting an admin: the database role changes, `tokenVersion` does not, the
existing token still says `role: 'admin'`, and `adminOnly` passes — **for up to
7 days**.

Fixed by reading `role` from the database alongside `tokenVersion`. The query
already existed, so this costs a projection, not a round trip. Recorded in
`docs/adr/0004-role-from-database.md`.

**2. User enumeration by response timing** · `backend/controllers/authController.js`

```js
if (!user || !(await user.comparePassword(password)))
```

The `||` short-circuits, so a **non-existent account returned measurably faster**
than a wrong password — an enumeration oracle needing no rate limit to exploit.
Now the password is compared against a real bcrypt hash of a random value when
no account matched, so both paths do the same work.

**3. No per-account login limit** · `backend/utils/loginLockout.js` (new)

`authLimiter` is 10 per 15 minutes **per IP**. A botnet gets 10 attempts from
every source, so it bounds one attacker against one account and nothing else.
Added a per-account bound: 5 failures in 15 minutes locks for 15 minutes. A
locked account returns the **same message** as a wrong password — a distinct
"locked" message would turn the lockout into a discovery oracle for registered
addresses.

### 1.5 Multi-tenancy — scaffolding, deliberately incomplete

| Added | File |
| --- | --- |
| Tenant resolution from header or subdomain | `backend/config/tenant.js` |
| Middleware attaching `req.tenant`, failing closed | `backend/middleware/tenant.js` |
| Cross-tenant token guard | `tenantGuard` |
| `tenantId` on `User` and `Product`, indexed | both models |
| 12 unit tests | `backend/tests/unit/tenant.test.js` |

**Query scoping is deliberately not implemented.** Scaffolding that is switched
on without scoping would have the *appearance* of isolation with none of the
substance — `MULTI_TENANT=true` would read as a guarantee while every query
still returned the whole catalogue. So it defaults to `false`, the config file
carries the warning, and ADR 0003 lists the five remaining steps.

### 1.6 Deployment bug found — and the guard that missed it

While documenting the dependency structure, I found that **`@upstash/redis`
was imported by `rateLimitStore.js` but not declared in `api/package.json`.**

The import chain is real: `api/index.js` → `authRoutes` → `rateLimiter` →
`rateLimitStore` → `@upstash/redis`. `vercel.json` installs the function with
`npm install --prefix api`, so on Vercel that module **would not exist** and the
cold start would fail — taking the whole API down.

**`verify:deploy` passed.** Its import check resolves dependencies from
`backend/node_modules`, so it succeeds for anything reachable locally. The check
now also compares *declarations*, which is what determines what gets installed.
Verified by removing the dependency again and confirming the check fails.

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration tests | `npm test` | **222 pass, 0 fail, 1 skipped** |
| Pure unit tests | `npm run test:unit` | **187 pass**, no database needed |
| Deployment surface | `npm run verify:deploy` | Consistent — now including dependency parity |
| Production build | `npm run build` | Clean |

**20 new tests** covering the auth layer and tenancy:

- 6 — failed-login lockout: threshold, per-account scope, case-insensitive email
  matching, reset on success, the dummy hash being a real bcrypt hash
- 12 — tenant resolution: disabled is a complete no-op, invalid values rejected,
  fail-closed, subdomain vs header precedence, `localhost` is not a subdomain
- 2 — the role-from-database fix and the lockout policy bounds

---

## 3. Design decisions

### 3.1 Why multi-tenancy is not enabled

The brief asked for *"secure multi-tenant user authentication"*. The system has
one catalogue, one global `admin` role, and no `tenantId` filter on any query.

Three options, and the reasoning is recorded in `docs/adr/0003-single-tenant.md`:

1. **Single-tenant, documented as such** — valid for a one-store deployment.
2. **Add `tenantId` everywhere and scope every query** — correct, but touches
   all 6 models, every query in 9 controllers, the unique indexes, *and* the
   assistant's catalogue reads. No customer requires it yet.
3. **Defer with the migration written down** — **chosen.**

Option 3 was chosen because the failure mode of a half-done job here is
specific and severe: a `tenantId` field that exists but is never filtered on
gives the *appearance* of isolation. Anyone reading the config would believe
isolation was in place. That is worse than not starting.

What remains before it is genuinely multi-tenant:

1. Scope every query by `tenantId` — via model query helpers, so a filter
   cannot be forgotten at a call site.
2. Compound unique indexes. `User.email` is globally unique today; it must be
   unique *within* a tenant.
3. Tenant claim in the token, checked by `tenantGuard`.
4. **Tenant-scope the assistant.** `utils/nlp/engine.js` reads the whole
   catalogue — without a filter, one tenant's products become visible to
   another's shoppers.
5. Tenant-aware admin roles. `role: 'admin'` is currently global.

### 3.2 Why the lockout is in-memory

Storing counters in a `Map` means they reset on every serverless cold start,
making lockout a speed bump rather than a hard guarantee. That is the same caveat
already documented for the in-memory rate-limit store, and it is deliberate: the
production configuration moves both to Redis, and keeping lockout in a module
means that swap touches one file.

---

## 4. Outstanding — needs your action

| # | Item | Why it cannot be automated |
| --- | --- | --- |
| **A1** | **Apply branch protection** | Server-side GitHub state. Work through `docs/BRANCH_PROTECTION.md` in Settings → Branches. Until then the CI security scan is advisory, not enforced |
| **A2** | Create the `develop` branch | Only `main` exists, so the branching model in `CONTRIBUTING.md` is currently theoretical |
| **A3** | Pin MongoDB Atlas region | Region is whatever the cluster defaults to. Pin it to the deployment region |
| **A4** | Move lockout counters to Redis | Same requirement as the rate limiters |
| **A5** | Week 1 user interviews | Still outstanding since Week 1 |

---

## 5. Carried forward — documentation drift

Nine items (D1–D9 from Week 2) remain uncorrected, now contradicted by five
documents:

| ID | Defect |
| --- | --- |
| **D1** | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify **Google Gemini**; the code uses **Groq** |
| **D2** | SRS scope calls the assistant "local NLP" only |
| **D3** | NFR-29 claims 121 tests; actual is now 222 |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s |
| **D5** | `SRD.md` §4 titled "Data Flow Diagrams" holds process flows |
| **D6** | Use case specs live in `SRD.md`, not the SRS (IEEE 830) |
| **D7** | Use case diagram is textual only |
| **D8** | NFR-33 overstates cache coverage — unfiltered catalogue only, skipped when Redis is absent |
| **D9** | ~~No Node `engines` pin~~ — **fixed this week** |

New this week:

| ID | Defect |
| --- | --- |
| **D10** | `api/package.json` missing a dependency — **fixed this week**, plus a guard so it cannot recur silently |
| **D11** | Three data-model defects from Week 4 remain open: coupon code not stored on orders, cart price snapshot, category not a foreign key |

---

## 6. Next Week Objectives — Week 6

**Expected deliverable:** Core Business Logic & Vertical Slice — primary
calculation engine / business logic, input validation schemas, and an end-to-end
frontend-to-database vertical slice.

### Starting position

| Requirement | Current state | Gap |
| --- | --- | --- |
| **Calculation engine** | Pricing, stock, coupon and order rules spread across `SRD.md` §7 and controller code | Rules are documented **and** implemented, but not extracted into one testable module. This is the natural target |
| **Input validation** | Ad-hoc per controller; `middleware/validate.js` exists | No schema library. Rules are not declared in one place, so a new endpoint can silently omit them |
| **Vertical slice** | Whole app works | No single flow traced end-to-end with a test at every layer |

### Objectives

**W6.1 — Extract the calculation engine.** One module owning money arithmetic:
line totals, shipping, coupon application (percentage with a cap, flat, minimum
order value, `maxUses`, expiry), and the order total. This directly addresses two
open defects at once — `Order.totalPrice` has no constraint tying it to its
components (ERD gap 3), and the cart price snapshot is a latent wrong-total bug
(ERD gap 4). Rules move out of the controllers and behind a tested interface.

**W6.2 — Introduce declarative validation schemas.** Every endpoint's input
declared once, with type, required, bounds and defaults — replacing per-controller
ad-hoc checks. Pick the library deliberately (Zod, Joi, or hand-rolled) and
record the choice as an ADR: the deciding factor is that the SPA and the API
should share one definition rather than maintaining two.

**W6.3 — Build the vertical slice.** Choose **guest checkout → order created →
admin confirms → stock deducted**, because it touches the most layers: cart,
pricing, coupons, payments, orders, stock, admin RBAC, and the state machine.
Trace it UI → API → service → model → database, with a test at each layer.

**W6.4 — Close the accumulated defects**, in severity order:

1. Coupon code not stored on `Order` — a financial adjustment with no audit trail
2. `Cart.items[].price` snapshot — wrong totals when a price changes
3. `category` not a foreign key — deleting a category silently orphans products
4. Documentation drift D1–D8, now contradicted by five documents
5. Branch protection (A1) — only you can apply it

**W6.5 — Complete the Week 1 discovery work.** Still outstanding after five
weeks, and it now affects scope decisions rather than only the report.