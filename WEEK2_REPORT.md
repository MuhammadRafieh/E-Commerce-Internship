# Week 2 — Requirements Engineering

**Project:** E-Commerce Internship (MERN e-commerce platform)
**Reporting period:** Week 2
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status — read before submitting

The Week 2 brief has four parts. One is substantially complete, two are
partial, and one has not been produced at all.

| Required deliverable | Status | Where it is |
| --- | --- | --- |
| Formal IEEE 830 SRS | ⚠️ **Complete but drifted** — structure is correct, content no longer matches the code | `SRS-Complete.md` |
| Use case specifications | ⚠️ **Partial** — 4 of ~12 use cases, in the wrong document, incomplete template | `SRD.md` §3.2 |
| Use case diagram | ❌ **Not produced** — exists only as a textual description | `SRD.md` §3.1 |
| Quantifiable NFRs | ⚠️ **34 defined, 4 have drifted** | `SRS-Complete.md` §4 |

The pattern across all four is the same: **the artefacts were written earlier in
the project and were not updated when the assistant work landed.** The SRS and
design documents still describe a different AI provider than the one in the
codebase. That is the single most important thing to fix this week.

---

## 1. Work Completed

### Core features implemented

The full feature set for the five MVP capabilities is built and running — 10
Express route modules, 6 Mongoose models, 20 React pages and 17 components
covering browse and filter, product detail, cart and checkout, authentication,
and the natural-language shopping assistant.

### Requirements documentation produced

| Artefact | File | Extent |
| --- | --- | --- |
| SRS (IEEE 830 structure) | `SRS-Complete.md` | 10 sections, FR-1…FR-12, NFR-1…NFR-34 |
| SRS (earlier draft) | `SRS.md` | Superseded by `SRS-Complete.md` |
| Software design document | `SRD.md` | 12 sections: architecture, use cases, flows, state machines, business rules, integrations, security |
| Use case model | `SRD.md` §3 | 4 detailed use cases, textual diagram |
| Non-functional requirements | `SRS-Complete.md` §4 | 34 requirements across 6 classes |

The SRS is written to the IEEE 830 / ISO 29148 template: introduction and
scope, overall description, functional requirements with priority, NFRs, data
models, API specifications, user interfaces, security requirements, deployment
architecture, appendices.

---

## 2. Verified Deliverables

### Test results — all re-run for this report

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration tests | `npm test` | **202 pass, 0 fail, 1 skipped** |
| Pure unit tests | `npm run test:unit` | **167 pass**, no database required |
| Assistant reachability | `npm run test:ai` | **11/11 products** reachable via natural phrasing |
| Deployment route parity | `npm run verify:deploy` | Consistent across `server.js` and `api/index.js` |
| Production build | `npm run build` | Clean |

The single skipped test is an integration test that skips itself rather than
failing when MongoDB is unreachable, by design — CI provides the database.

### Code review

`REVIEW.md` records an internal architecture and security review. The CI
pipeline additionally runs a credential-shape scan that fails the build if a
key-shaped string is committed, with `.env` files and lockfiles excluded and
matched against known key formats so it does not fire on placeholders.

### Defects found this week

Four were found while verifying the requirements against the code. All four are
**documentation defects, not code defects** — the code behaves correctly, the
documents describing it do not.

| ID | Defect | Location | Severity |
| --- | --- | --- | --- |
| **D1** | Documents specify **Google Gemini** (`gemini-2.0-flash`, `GEMINI_API_KEY`, `@google/generative-ai`); the code uses **Groq** (`openai/gpt-oss-120b`, `GROQ_API_KEY`). The requirements describe a dependency that is not in the system | `SRD.md` §9.2, §12, `SRS.md` REQ-AI-1, §4.3 | **High** |
| **D2** | SRS scope still describes the assistant as a *"local NLP-based AI shopping assistant"* / *"Local natural language processing module"*, omitting the model-backed layer entirely | `SRS-Complete.md` §1.2, §2.1 | High |
| **D3** | NFR-29 claims *"121+ tests"*. Actual: 202 passing | `SRS-Complete.md` §4.5, §10.3 | Medium |
| **D4** | NFR-4 requires NLP response under 200 ms. Measured in the model-backed mode: **1.5–3.2 s**. NFR-2's blanket 500 ms p95 likewise cannot hold for the assistant endpoint | `SRS-Complete.md` §4.1 | High |

D1 is the one to fix first. A requirements document naming a third-party
service that is not integrated is the kind of error a reviewer will check
first, and it makes every downstream artefact — deployment topology, threat
model, third-party risk assessment — wrong by default.

### Gap analysis

**Use case specifications — 4 of ~12 present**

| Present in `SRD.md` §3.2 | Missing |
| --- | --- |
| UC-1 Browse Products | Search & filter with sort/facet |
| UC-2 Checkout (Authenticated) | Register / login / logout |
| UC-3 Confirm Order (Admin) | Product CRUD (admin) |
| UC-4 View Sales Analytics | Category CRUD (admin) |
| | Order management & status transitions |
| | Coupon create / validate / apply |
| | Guest checkout |
| | View & update profile |
| | Forgot / reset password |
| | **Ask the shopping assistant** |
| | Upload product image |

Two structural problems beyond the count:

1. **Wrong document.** IEEE 830 places use cases in the SRS. They are currently
   in the design document, so an evaluator following the standard will not find
   them where expected.
2. **Incomplete template.** Only UC-3 has an alternate-flow field. Missing
   across all four: frequency of use, priority, business rules, non-functional
   notes, and explicit actor *goals* (as distinct from actors). A use case
   whose trigger and goal are both unstated is not specified.

**Use case diagram — not produced**

`SRD.md` §3.1 is titled "Use Case Diagram (Textual)" and is an ASCII
description. A textual description is not a use case diagram and will not satisfy
the deliverable. It also does not encode `<<include>>` and `<<extend>>`
relationships, which is where most of the analytical value of a use case
diagram lies.

**NFRs — 34 defined, mostly quantifiable, 4 drifted**

Strengths worth preserving: the existing entries are genuinely measurable —
"p95 < 500 ms", "99.5% uptime", "bcrypt with 12 salt rounds", "uploads 5 MB max",
explicit rate-limit budgets per route. That is materially better than the
common "the system SHALL be fast".

What is missing is a **verification column**. Every NFR currently states a
target with no indication of how it is checked or whether it has been. A
requirement that nobody has measured is an aspiration. Each needs an ID, target,
measurement method, and verification stage (review / test / inspection).

NFR-33 also overstates its coverage — see §4.

---

## 3. Next Week Objectives — Week 3

**Expected deliverable:** High-Level Architecture & Cloud Topology — 3-tier
architecture diagram (Client, API Server, Database), DFD Level 0 and Level 1,
system boundaries, and cloud topology.

### Starting position

Architecture work is **partially in place** inside `SRD.md`:

| Already exists | Location | Gap |
| --- | --- | --- |
| Module decomposition | §2.1 | Internal structure only — not a 3-tier topology |
| Request lifecycle | §2.2 | Prose sequence, not a diagram |
| Authentication flow | §2.3 | Prose sequence |
| "Data Flow Diagrams" | §4 | **Mis-titled.** §4.1–4.3 are process flows (product creation, payment, stock), not DFDs. There is no context diagram and no Level 0 / Level 1 decomposition |
| Deployment architecture | §12 | A short prose sketch of the Vercel + Atlas layout |

So the client/API/database tiers are named but never drawn, and the DFD section
is doing a different job from the one the brief asks for.

### Objectives

**W3.1 — Correct the requirements before they become the architecture input.**
An architecture diagram built from D1–D4 will inherit every one of them,
including naming a cloud service that is not integrated. Fix these first, or the
Week 3 diagrams will be wrong in the same four ways.

**W3.2 — Produce the 3-tier architecture diagram.** Rendered, not described.
Deliver Mermaid (renders in GitHub and most Markdown viewers) plus a PlantUML
copy for a formal appendix.

The three tiers, as actually built:

- **Presentation tier** — React 18 SPA served as static files; React Router,
  TailwindCSS, AuthContext / CartContext state; 20 pages, 17 components
- **Application tier** — Express REST API; 10 route modules behind controllers;
  middleware chain in a fixed order (rate limit → auth/RBAC → validation → error
  handler); deployed as a serverless function
- **Data tier** — MongoDB via Mongoose; 6 models (User, Product, Category, Cart,
  Order, Coupon); optional Redis for catalogue cache and shared rate-limit
  counters

State the trust boundaries explicitly on the diagram. Not every arrow crosses a
boundary, and showing that is the point: the browser is untrusted, the API is
the only enforcement point, and the database is reachable only from the API.

**W3.3 — Produce DFD Level 0 (context diagram).** One process, the whole
system as a black box. External entities: Shopper, Administrator, Stripe,
JazzCash, the model provider, Email/SMTP, and the CDN/edge delivering the SPA.
Show what flows in and out, with data-store connections — a context diagram
includes the stores, which is a common point of confusion.

**W3.4 — Produce DFD Level 1.** Decompose the single Level 0 process into its
real processes. Expect roughly: Browse & Search, Manage Cart, Authenticate,
Place Order, Process Payment, Manage Products, Manage Orders, Apply Coupon,
Query Assistant. Show the data stores as open rectangles, and move logical
"login check" checks outside the process boxes — in a DFD, a check is not a
process, and conflating the two is the usual Level 1 mistake.

Balance the diagram so no process carries a disproportionate share of the flows.

**W3.5 — Define and defend the system boundary.** Write it down as an explicit
statement, not just a rectangle:

- Inside: all four deployable units (SPA, API, model layer, data access)
- Outside but integrated: payment providers, model API, SMTP, Redis
- Explicitly outside: authentication at any third party, payment custody,
  fulfilment and logistics, any inventory system
- **The boundary decision that needs justification:** the shopping assistant
  calls an external model API, which puts third-party inference inside the
  system's trust boundary. It receives the product catalogue and the shopper's
  message. State what is sent, what is not, and what happens when that provider
  is unavailable. This is the most interesting boundary question in the project
  and worth answering properly.

**W3.6 — Produce the cloud topology diagram.** Physical deployment, not logical
structure — what runs where, and over what network path.

- **Vercel:** static SPA on the edge; `/api/*` rewritten to the serverless
  function (256 MB, 30 s ceiling)
- **MongoDB Atlas:** managed cluster, region-pinned
- **Upstash Redis:** shared rate-limit counters, plus catalogue cache — required
  on serverless, because `express-rate-limit`'s in-process store resets on every
  cold start and the limit does nothing
- **Third parties:** Stripe, JazzCash, the model API, SMTP

Annotate the failure and degrade behaviour on the diagram itself rather than in
prose — this is what the topology is actually for. Today that means: Redis
unavailable fails **open** (a deliberate choice, since a Redis outage must not
lock out every customer); the model API failing falls back to the local
retrieval engine; and **image uploads do not persist on Vercel at all**, because
the serverless filesystem is read-only outside `/tmp`. That last one is a known
limitation and belongs on the topology, not buried in a README footnote.

**W3.7 — Close the Week 2 requirements gaps** (carried forward, still open):

1. Move use case specifications from `SRD.md` into the SRS, per IEEE 830, and
   complete the template — add the 8 missing use cases, then frequency,
   priority, business rules and actor goals to all of them.
2. Render the use case diagram with `<<include>>` / `<<extend>>` relationships.
   Treat the assistant as a participant **inside** the system boundary, not an
   external actor.
3. Add a verification column to all 34 NFRs: measurement method and stage.
4. Split NFR-2 and NFR-4 by endpoint class so the assistant's 1.5–3.2 s latency
   is an accepted, stated budget rather than an unmeetable requirement the
   system quietly fails.
5. Correct NFR-29 to the real test count and state it as a floor with a target.
6. Correct NFR-33's scope, or implement invalidation: `cacheMiddleware.js` does
   use Redis, but the cache only serves the **unfiltered** catalogue (any query
   parameter bypasses it) and is skipped entirely when Redis is absent.

---

## 4. Risks and Blockers

| Risk | Impact | Mitigation |
| --- | --- | --- |
| D1 — documents name Gemini, code uses Groq | Every Week 3 diagram inherits the error | Fix before starting the diagrams (W3.1) |
| Use case diagram not produced | Two of four Week 2 deliverables incomplete | W3.7 item 2 |
| Use case specs in the wrong document, incomplete | An evaluator following IEEE 830 will not find them | W3.7 item 1 |
| NFR-4 cannot be met by the assistant endpoint | A requirement the system demonstrably fails | W3.7 item 4 — split by endpoint class |
| Upload images do not persist on Vercel | Functional gap in production, not just docs | Object storage before relying on uploads; annotate on the topology |
| Model API is inside the trust boundary | Third-party inference receives catalogue and user message | Document precisely what is sent (W3.5) |
| Free-tier model API rate limits | Assistant falls back to local replies | Already handled and logged as `local-fallback`; caching next |
| Interviews from Week 1 still outstanding | Personas and problem statement remain hypotheses | Was Priority 1 in Week 1; still open |