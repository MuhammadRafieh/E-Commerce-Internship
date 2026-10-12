# Week 1 — Problem Discovery & User Personas

**Project:** E-Commerce Internship (MERN e-commerce platform)
**Reporting period:** Week 1
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Read this first — deliverable status

The Week 1 brief has four parts. Two are complete and verifiable; two are
**desk-research drafts awaiting validation from real interviews**. They are
marked below, and the placeholders must be filled before submission.

| Required deliverable | Status | Evidence |
| --- | --- | --- |
| Interview target users to identify operational friction | ❌ **Not done** | No interview notes exist in the repo |
| Create 2 User Personas | ⚠️ **Drafted, not validated** | §2 — desk research, needs interview confirmation |
| Finalize 1-paragraph Problem Statement | ⚠️ **Drafted, not validated** | §3 — needs friction data from the interviews |
| Define 5 core MVP features | ✅ **Done** | §4 — mapped to implemented, tested code |

**The interviews are the gap.** Everything in §2 and §3 is a hypothesis built
from requirements analysis. I did not invent interview quotes or participant
counts, because fabricated discovery data is worse than an admitted gap — it
would not survive a supervisor asking how many people were spoken to.

To close this out: run the guide in §6, then revise §2 and §3 against what you
actually hear.

---

## 1. Work Completed

Requirements and architecture for the platform were written up, then the core
feature set was implemented end to end.

**Documentation produced**
- `SRS.md` / `SRS-Complete.md` — functional and non-functional requirements,
  data models, API contracts, security requirements (IEEE 830 / ISO 29148 format)
- `SRD.md` — software design document
- `README.md` — setup, architecture, API reference, design rationale
- `REVIEW.md` — internal architecture and security review
- `Sequence_Diagrams.md`, `Project_Proposal`, `User_Scenarios`

**Implemented**
- 10 Express route modules, 6 Mongoose models, 20 React pages, 17 components
- Auth (JWT + refresh), products, cart, orders, coupons, categories, payments
  (Stripe + JazzCash), admin CRUD and sales analytics, file upload
- Natural-language shopping assistant with BM25 retrieval

---

## 2. User Personas — *draft, requires interview validation*

### Persona A — Ayesha, 27, Lahore · Time-poor gift buyer

| | |
| --- | --- |
| **Context** | Marketing coordinator. Shops on her phone, mostly in short gaps. |
| **Goal** | Find something presentable for a relative without spending an hour on it. |
| **Frustration** | Knows the budget and the recipient, not the product. Category menus are organised by store taxonomy, not by occasion. Typing "gift for my dad under 2000" returns nothing useful, so she abandons the search and asks someone else. |
| **Behaviour** | Highest-intent, lowest-patience session. Leaves if the first screen of results is wrong. |
| **What would win her over** | Describe the situation in plain language and get a short, correct, in-budget answer immediately. |
| **Maps to** | FR-9 (AI assistant), FR-2 (filters), FR-8 (checkout) |

### Persona B — Bilal, 35, Karachi · Comparing before spending

| | |
| --- | --- |
| **Context** | Runs a small team, buys peripherals and equipment for the office himself. |
| **Goal** | Confirm a spec and a price before committing, and check he is not overpaying. |
| **Frustration** | Sorting is one control at a time; comparing two specific products means opening tabs and remembering figures. No side-by-side view, no price history, no clear stock signal. |
| **Behaviour** | Will spend 10–15 minutes, but only if the page supports comparison. Re-visits before a large purchase. |
| **What would win him over** | Compare two or three products on the same screen, with stock and warranty stated plainly. |
| **Maps to** | FR-2 (sorting/filtering), FR-3 (PDP gallery), FR-6 (admin/inventory) |

> **To validate:** both personas currently have no demographic basis. Record who
> was actually spoken to and revise. If interviews surface a third distinct
> profile — e.g. a returning customer focused on delivery and returns — the
> five MVP features should be re-checked against it.

---

## 3. Problem Statement — *draft, requires interview validation*

> Online shoppers in the local market can find a product only when they already
> know the words a store's categories happen to use. Product taxonomy is built
> for the merchant who stocked the shelf, not for the person holding the phone,
> so a shopper who knows their budget and their occasion — "something for my dad
> under 2000" — cannot express it in the interface and abandons the search rather
> than guess through a category tree. This platform addresses that gap by letting
> the shopper describe the need in ordinary language, retrieving real products
> from the catalogue with BM25, and answering only from products that exist in
> the database — so the assistant cannot invent stock or prices — while the
> conventional browse, filter and compare paths remain in place for shoppers who
> prefer them.

**Design constraints carried into the build**

1. **No invented facts.** Every product, price, discount and rating in a reply
   originates from a database row. A generative model writes the wording; it does
   not decide what exists.
2. **Degrade, never break.** No API key, rate limit or timeout falls back to the
   local BM25 engine. The shop works without the assistant.
3. **Decisions stay observable.** Topic scope, refusal and store-policy answers
   are handled in code rather than left to a prompt, because an instruction a
   model may ignore is not a guarantee.

---

## 4. Five Core MVP Features

| # | Feature | Requirement | Implementation | Verified by |
| --- | --- | --- | --- | --- |
| 1 | **Browse & filter catalogue** — category, price range, deals, sorting, search, pagination | FR-2 | `routes/productRoutes.js`, `pages/Shop.jsx` | integration tests; `test:ai` coverage probe |
| 2 | **Product detail with gallery and stock state** | FR-3 | `pages/ProductDetail.jsx` | build passes |
| 3 | **Cart and checkout** — persistent cart, coupons, guest and authenticated checkout | FR-7, FR-8 | `routes/cartRoutes.js`, `routes/orderRoutes.js`, `pages/Checkout.jsx` | integration tests |
| 4 | **Auth with protected routes** — register, login, JWT with 7-day expiry and revocation on password change, forgot/reset, role-based admin gate | FR-10 | `middleware/auth.js`, `routes/authRoutes.js` | `tests/integration/auth.test.js` |
| 5 | **Natural-language shopping assistant** — BM25 retrieval with intent parsing, typo correction, scope gating, optional LLM phrasing | FR-9 | `utils/nlp/*` | `npm run test:ai` — 11/11 products reachable |

---

## 5. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration tests | `npm test` (backend) | **202 pass, 0 fail, 1 skipped** |
| Pure unit tests only | `npm run test:unit` | 167 pass, no database needed |
| Assistant reachability | `npm run test:ai` | **11/11 products reachable** via natural phrasings |
| Deployment parity | `npm run verify:deploy` | Route parity between `server.js` and `api/index.js` holds |
| Production build | `npm run build` | Clean |

**Test layout** — 9 suites using the Node built-in runner (`node:test`), no Jest
or Babel layer:

- `tests/unit/` — text primitives, intent parsing, BM25 ranking, topic scope,
  LLM fallback behaviour, production secret guard
- `tests/integration/` — auth middleware, RBAC, cache path, rate limiting
- Integration tests target a separate `ecommerce_test` database and **skip
  rather than fail** when MongoDB is unreachable

**Code review** — `REVIEW.md` records an internal architecture and security pass;
the credential-shape scan in CI fails the build if a key-shaped string is
committed, with `.env` files and lockfiles excluded and verified against known
key formats so it does not fire on placeholders.

---

## 6. Week 2 Objectives

### Expected Deliverables — Requirements Engineering

Formal **IEEE 830 SRS**, **Use Case specifications**, a **Use Case Diagram**,
and **quantifiable Non-Functional Requirements**.

Much of the groundwork exists. `SRS-Complete.md` is already written to IEEE 830
structure with 34 numbered NFRs, and `SRD.md` §3 holds a use case model with
detailed specifications. Week 2 is therefore consolidation and correction, not a
blank page — the deliverable is a single authoritative requirements document
where an evaluator can find each artefact in the section they expect it.

| Artefact | Current location | Gap to close |
| --- | --- | --- |
| Formal SRS | `SRS-Complete.md` | Scope text predates the assistant work — see D1 |
| Use case specifications | `SRD.md` §3.2 | IEEE 830 places use cases **in the SRS**, not the design document |
| Use case diagram | `SRD.md` §3.1, **textual** | Needs a rendered diagram, not an ASCII description |
| NFRs | `SRS-Complete.md` §4, 34 entries | Four are stale or unverifiable — see D2–D5 |

#### Tasks

**D1 — Reconcile the SRS scope with the built system.** `SRS-Complete.md` §1.2
and §2.1 still describe the assistant as a *"local NLP-based AI shopping
assistant"* and a *"Local natural language processing module"*. That was
accurate when written. The assistant now has an optional model-backed mode
alongside local retrieval, and the document does not mention it. Update the
scope statement, and add a subsystem entry for the model layer with its
environment variables and failure behaviour.

**D2 — Move use case specifications into the SRS.** Relocate the model from
`SRD.md` §3 into the SRS, where IEEE 830 expects it. Each use case must carry
the full template, not a summary:

> Use case ID · name · actor(s) · precondition(s) · postcondition(s) ·
> main success scenario · alternative/extension flows · frequency of use ·
> priority · business rules · non-functional notes

Actors currently implied across the docs: **Shopper** (registered and guest),
**Administrator**, and the shopping assistant as a non-human participant.
Make actor goals explicit per use case — a use case whose trigger and goal are
not both stated is not specified.

**D3 — Produce a real Use Case Diagram.** Render it, not describe it. Deliver
Mermaid (renders in GitHub and most Markdown viewers) and PlantUML (for a
formal appendix). The diagram must show:

- All actors with their goals
- `<<include>>` — mandatory reuse (e.g. Checkout *includes* Validate Coupon)
- `<<extend>>` — conditional behaviour (e.g. *Apply Coupon* extends Checkout)
- The `<<system>>` boundary, with external payment providers as external actors
- Product Detail, Browse/Filter, Cart, Checkout, Order Tracking, Auth, Profile,
  Admin Product/Category/Order Management, Coupons, Sales Analytics, and the
  Shopping Assistant

Model the assistant honestly: it is a participant inside the system boundary,
not an actor outside it. Treating it as an external actor would misrepresent
where the logic lives.

**D4 — Make every NFR measurable.** "The system SHALL be fast" is not
measurable; "95th percentile API response below 500 ms at 100 concurrent users,
measured over 1,000 requests" is. Every NFR needs an ID, a target, a **measurement
method**, and a **verification stage** — review, test, or inspection. Add:

| NFR class | Target to make explicit |
| --- | --- |
| Performance | p50/p95/p99 per endpoint, under stated concurrent load and dataset size |
| Scalability | Catalogue size at which retrieval degrades; concurrent user ceiling |
| Reliability | Error budget, and what happens when MongoDB or the model API is unreachable |
| Security | Session timeout, password policy, upload size/type limits, audit logging |
| Usability | Task-completion time and error rate for the five MVP flows |
| Maintainability | Test count **as a floor with a target**, coverage percentage |

**D5 — Correct the NFRs that have drifted from the build.** Four are now wrong:

| ID | Currently states | Problem |
| --- | --- | --- |
| NFR-4 | "NLP query processing time < 200ms" | Cannot hold in the model-backed mode, measured at 1.5–3.2 s. Split into local retrieval (< 200 ms, the BM25 path) and model reply (separate target with its own budget), or the requirement silently fails |
| NFR-29 | "Test coverage: 121+ tests" | Stale. The suite is **202 passing, 1 skipped**. State a floor with a target so it does not rot again |
| NFR-2 | "API response time (p95) < 500ms" | Must be stated per endpoint class. The assistant endpoint cannot meet it and should not be held to it |
| NFR-33 | "Caching: Redis for product cache and rate limiting" | Partly unimplemented. `cacheMiddleware.js` does use Redis, but the cache only serves the **unfiltered** catalogue (any query param bypasses it) and is skipped entirely when Redis is absent. Document the real scope, or implement invalidation on admin writes |

Verification status also needs a column. NFR-10 asserts bcrypt with 12 rounds —
check `models/User.js` and record the result either way. An NFR list that claims
targets no one has measured is an aspiration, not a requirement.

### Priority 1 — Close the Week 1 discovery gap *(blocking)*

6. Interview **5–7** target users. Split: ~4 shoppers, ~2 store administrators
   — the admin side surfaces friction that no shopper will mention.
7. Log friction as **situation → friction → current workaround → cost** for each
   participant. The workaround column is the valuable one.
8. Revise §2 and §3 of the Week 1 report against what you heard. If a persona
   does not survive contact with a real user, change it.
9. Feed the findings back into the SRS: if an interview exposes a requirement
   that is not in it, add it with an ID rather than leaving it in a report.

**Interview guide**

- "Walk me through the last thing you bought online. What did you search first?"
- "When you did not find what you wanted, what did you do next?"
- "How do you decide something is a fair price?"
- "What has ever stopped you completing a purchase?"
- For administrators: "How do you find out what is not selling? What is hardest
  to keep up to date, and how do you know it is wrong?"

### Priority 2 — Verify the requirements

10. **Traceability matrix.** Every FR and NFR mapped to the implementing module
    and the test that proves it. Any requirement with no test is either
    untested or unbuilt — decide which, and write it down.
11. **Measure the NFRs.** Load testing for the performance targets, a real
    accessibility pass for WCAG 2.1 AA, bundle-size check against the initial
    payload budget.
12. **Decide and document the final assistant architecture.** Three modes are
    implemented (`phrase`, `select`, `api`). The trade-off between local grounding
    guarantees and answer naturalness is the key open decision, and Week 2
    interview evidence should inform it. Whatever is chosen, the SRS must state
    it — currently it describes a system that no longer matches the code.

### Priority 3 — Quality

13. End-to-end test pass covering the five MVP flows in §4, replacing the
    current checklist.
14. Accessibility audit: keyboard navigation, focus order, screen-reader labels.
15. Vulnerability remediation for anything `REVIEW.md` flags as still open.

---

## 7. Risks and Blockers

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Interviews not yet run | Personas and problem statement remain hypotheses | Priority 1 in Week 2 |
| SRS does not match the built system | The requirements document is the reference for grading and review; drift undermines both | D1, D5 in Week 2 |
| Use cases live in the design document | An evaluator following IEEE 830 will not find use cases in the SRS | D2 in Week 2 |
| Use case diagram is textual | Does not meet "Use Case Diagram" as a formal artefact | D3 in Week 2 |
| NFR-4 and NFR-2 cannot hold for the assistant endpoint | A requirement the system demonstrably fails is worse than no requirement | D4, D5 — split the budget by endpoint class |
| Free-tier API rate limits | Assistant falls back to local replies under load | Caching; paid tier; fallback implemented and logged as `local-fallback` |
| Catalogue cache bypassed for filtered queries | Any filtered query hits the database every time; NFR-33 overstates coverage | D5 — document real scope or implement invalidation |
| Uploaded images do not persist on Vercel | Serverless filesystem is read-only outside `/tmp` | Move to object storage before relying on uploads |
| JS committed to a public repository | History must stay clean of credentials | Rotate any key ever pasted in chat; CI scans for key-shaped strings |

---

## Appendix — How to reproduce the verification

```bash
# Backend
cd backend
npm install
npm test           # 202 pass
npm run test:unit  # 167 pass, no database needed
npm run test:ai    # 11/11 products reachable
npm run verify:deploy

# Frontend
cd ../frontend
npm install
npm run build
```