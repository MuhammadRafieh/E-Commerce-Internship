# Week 3 — High-Level Architecture & Cloud Topology

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 3
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

All four Week 3 deliverables have been **produced**. The diagrams are rendered
Mermaid in `ARCHITECTURE.md` and were validated programmatically, not written by
eye.

| Required deliverable | Status | Artefact |
| --- | --- | --- |
| 3-Tier Architecture Diagram (Client, API, Database) | ✅ **Delivered** | `ARCHITECTURE.md` §1 |
| DFD Level 0 (context) | ✅ **Delivered** | `ARCHITECTURE.md` §2 |
| DFD Level 1 (decomposed) | ✅ **Delivered** | `ARCHITECTURE.md` §2 |
| System boundaries | ✅ **Delivered** | `ARCHITECTURE.md` §3 |
| Cloud topology | ✅ **Delivered** | `ARCHITECTURE.md` §4 |

Verification: all 4 Mermaid blocks were parsed with Mermaid 11 in a jsdom
environment — **4/4 OK**. A diagram that does not render is not a deliverable,
so this was checked rather than assumed.

---

## 1. Work Completed

### Architecture artefacts produced this week

`ARCHITECTURE.md` was written from the source, not from the existing documents.
Every component count in it was read off the codebase: 10 route modules, 9
controllers, 6 Mongoose models, 20 React pages, 17 components, and the middleware
chain in its actual order.

**§1 — Three-tier architecture.** Presentation / Application / Data, with tier
responsibilities, technologies and deployment targets tabulated. Includes a
**trust boundary table** (B1–B4) identifying which arrows cross a security
boundary and which do not — the API→database path is internal, the browser→API
path is the one that matters.

**§2 — DFD Level 0.** The system as one process with six external entities
(Shopper, Administrator, Stripe, JazzCash, model API, SMTP) and both data stores
shown. Data stores *are* included at Level 0: they sit outside the process box,
and omitting them is the standard Level 0 error.

**§2 — DFD Level 1.** Ten numbered processes (1.0–10.0) and seven stores
(D1–D7), including the `<<include>>`-style coupling where Apply Coupon and
Process Payment feed into Manage Cart and Place Order.

**§3 — System boundaries.** Inside, outside-but-integrated, and
explicitly-outside, plus a defended answer to the one boundary decision that
needed reasoning rather than a box: calling an external model API places
third-party inference **inside** the trust boundary.

**§4 — Cloud topology.** Vercel edge + serverless, Atlas, Upstash Redis, and
four third parties — annotated with **failure and degradation behaviour**, which
is what a topology diagram is actually for.

### Core features

The five MVP capabilities remain implemented and working: browse and filter,
product detail, cart and checkout, authentication, and the natural-language
shopping assistant.

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration tests | `npm test` | **202 pass, 0 fail, 1 skipped** |
| Pure unit tests | `npm run test:unit` | **167 pass**, no database needed |
| Assistant reachability | `npm run test:ai` | **11/11 products** reachable |
| Deployment route parity | `npm run verify:deploy` | Consistent |
| Production build | `npm run build` | Clean |
| **Mermaid diagram validity** | Mermaid 11 + jsdom parse | **4/4 blocks parse** |

The one skipped test is an integration test that skips rather than fails when
MongoDB is unreachable, by design.

### Code review

`REVIEW.md` records the internal architecture and security pass. CI runs a
credential-shape scan that fails the build on committed key-shaped strings.

### Defects found while writing the architecture document

Writing the diagrams from source surfaced four factual errors that would
otherwise have shipped. All were corrected in the document.

| Defect | Correction |
| --- | --- |
| Draft claimed "12 controllers" | Actual count is **9**. Corrected. |
| Draft claimed "Node 20+" on the topology | **No `engines` field exists** in either `package.json`, so no Node version is pinned. Assertion removed rather than guessed. |
| Draft described Atlas as "region-pinned" | Region is **not** configured. Changed to state the recommendation and record it as outstanding. |
| `SRD.md` §4 is titled "Data Flow Diagrams" but contains process *flows* (product creation, payment, stock) | Real DFDs now exist in `ARCHITECTURE.md`; `SRD.md` §4 should be retitled "Business Process Flows" to stop the two being confused. |

### Carried forward from Week 2 — still open

The requirements drift identified in Week 2 has **not** been corrected, and it
now propagates into the architecture:

| ID | Defect | Impact on this week's work |
| --- | --- | --- |
| **D1** | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify **Google Gemini** (`gemini-2.0-flash`, `@google/generative-ai`); the code uses **Groq** (`openai/gpt-oss-120b`) | `ARCHITECTURE.md` documents the real provider. The design document still contradicts it. |
| **D2** | SRS scope calls the assistant "local NLP" only | The topology includes the model API as an external entity; the SRS does not acknowledge it exists. |
| **D3** | NFR-29 claims 121 tests | Actual 202. |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s | The topology now shows the model API as a real dependency with a documented fallback, but the requirement still cannot be met. |

---

## 3. Next Week Objectives — Week 4

**Expected deliverable:** Database Modeling & UI Wireframes — ERD, REST/GraphQL
API contracts, and screen wireframes for 4–6 primary application views.

### Starting position

| Artefact | Current state | Gap |
| --- | --- | --- |
| **ERD** | Does not exist. Only per-model field tables in `SRS-Complete.md` §5 | No diagram, and **no stated cardinalities** |
| **API contracts** | `SRS-Complete.md` §6 and `SRD.md` §9 | Tables of endpoints exist; **no request/response schemas or error contracts per endpoint** |
| **Wireframes** | `SRD.md` §8 — prose descriptions of 5 screens | Prose, not wireframes |

### Objectives

**W4.1 — Produce the ERD.** From the 6 Mongoose models, in Mermaid `erDiagram`
plus a PlantUML copy. Verify cardinalities against the schemas rather than
inferring them — the relationships are:

- `User` 1—* `Cart` (unique, one active cart per user)
- `User` 1—* `Order` (`user` is nullable — guest checkout exists)
- `Product` 1—* `Cart.items`
- `Product` 1—* `Order.items` — **denormalised**: the order item embeds
  `name`, `price` and `image` as a snapshot rather than referencing live product
  data. This is deliberate and load-bearing: editing a product later must not
  rewrite the price a customer was charged. It must be shown on the ERD and
  justified, because it is the one place the schema breaks strict normalisation.
- `Category` 1—* `Product` — **by category string, not a foreign key**. A
  category renamed or deleted can orphan products. Worth documenting as a known
  trade-off.

**W4.2 — Produce formal API contracts.** Decide and state REST vs GraphQL
explicitly. The system is REST throughout, so the defensible answer is REST,
but the brief offers GraphQL and the reasoning should be written down: no
client-side over-fetching requirement, ten route modules already match resource
boundaries, and adding GraphQL would be scope. For each endpoint specify method,
path, auth requirement, rate-limit budget, request schema, success response,
**and each error response** with its status code — the error contract is the
part usually missing.

**W4.3 — Produce wireframes for 6 primary views.** Recommended set, chosen to
cover the three tiers and the main flows:

1. Shop / Product Listing — filters, sort, pagination, mobile filter drawer
2. Product Detail — gallery, price with discount, stock state, add to cart
3. Cart — quantity controls, totals, coupon entry
4. Checkout — shipping form, payment method selection, guest vs authenticated
5. AI Assistant — chat panel, product cards, engine caption
6. Admin Dashboard — KPI tiles and sales charts

**W4.4 — Close the Week 2 and Week 3 gaps** (carried forward):

1. Correct D1: replace the Gemini references in `SRD.md` and `SRS.md` with the
   provider actually integrated.
2. Retitle `SRD.md` §4 to "Business Process Flows" so it is not mistaken for
   the DFDs now in `ARCHITECTURE.md`.
3. Move use case specifications from `SRD.md` into the SRS per IEEE 830, and
   complete the template across all use cases.
4. Render the use case diagram with `<<include>>` / `<<extend>>`.
5. Add a verification column to all 34 NFRs and split NFR-2 / NFR-4 by endpoint
   class.
6. Correct NFR-29 (test count) and NFR-33 (cache covers only the unfiltered
   catalogue, and is skipped entirely when Redis is absent).

---

## 4. Risks and Blockers

| Risk | Impact | Mitigation |
| --- | --- | --- |
| D1 uncorrected — documents name Gemini, code uses Groq | Design doc and architecture doc now contradict each other | W4.4 item 1 |
| Two "Data Flow Diagram" sections exist | `SRD.md` §4 is process flows; `ARCHITECTURE.md` §2 is the real DFDs. A reviewer may cite the wrong one | W4.4 item 2 |
| Week 1 interviews still outstanding | Personas and problem statement remain hypotheses | Carried forward since Week 1 |
| No Node `engines` field | Runtime version on Vercel is whatever the platform defaults to — non-deterministic | Pin it |
| Image uploads do not persist on Vercel | Functional gap in production, now documented on the topology | Object storage before relying on uploads |
| Model API inside the trust boundary | Catalogue text and shopper queries are processed by a third party | Documented in `ARCHITECTURE.md` §3; review before any real customer data |
| Free-tier model API rate limits | Assistant falls back to the local engine under load | Implemented and logged as `local-fallback`; caching outstanding |
| Category not a foreign key on `Product` | Renaming or deleting a category can orphan products | Will surface when the ERD is drawn in W4.1 |