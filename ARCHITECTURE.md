# High-Level Architecture & Cloud Topology

**Project:** E-Commerce Platform (MERN)
**Week:** 3
**Prepared by:** Muhammad Rafieh

---

## 1. Three-Tier Architecture

The system is a three-tier web application. Each tier has a single
responsibility and tiers only ever talk to their neighbour — the browser never
speaks to the database, and the database has no knowledge of HTTP.

```mermaid
graph TB
    subgraph T1["<b>Presentation Tier</b> — Presentation / Client"]
        direction TB
        SPA["React 18 SPA<br/><i>static files on CDN</i>"]
        RC["React Router<br/>20 pages"]
        SC["State<br/>AuthContext · CartContext"]
        AX["axios client<br/><code>baseURL: /api</code>"]
        SPA --- RC --- SC --- AX
    end

    subgraph T2["<b>Application Tier</b> — Express API (serverless)"]
        direction TB
        MW["Middleware chain<br/>CORS → cookieParser → json"]
        RL["Rate limiting<br/><i>in-memory / Upstash Redis</i>"]
        RT["Route modules ×10<br/>auth · products · cart · orders<br/>upload · categories · payments<br/>ai · coupons · admin"]
        AUTHZ["Auth + RBAC<br/><i>JWT cookie · adminOnly</i>"]
        VAL["Validation"]
        CTL["Controllers ×9"]
        BIZ["Business rules<br/>pricing · stock · coupons · orders"]
        NLP["Assistant engine<br/>scope → BM25 → response<br/><i>optional model layer</i>"]
        ERR["Error handler"]
        MW --> RL --> RT --> AUTHZ --> VAL --> CTL
        CTL --> BIZ
        CTL --> NLP
        CTL --> ERR
    end

    subgraph T3["<b>Data Tier</b>"]
        direction TB
        MONGO[("MongoDB<br/>6 collections")]
        CACHE[("Redis<br/>optional<br/>catalogue + limits")]
    end

    AX -->|"HTTPS / JSON<br/><b>untrusted boundary</b>"| MW
    BIZ -->|"Mongoose ODM"| MONGO
    BIZ -.->|"best-effort"| CACHE
    RL -.->|"shared counters"| CACHE

    classDef tier1 fill:#0f2f1f,stroke:#22c55e,color:#e5e7eb
    classDef tier2 fill:#12263f,stroke:#3b82f6,color:#e5e7eb
    classDef tier3 fill:#2b1f3f,stroke:#a855f7,color:#e5e7eb
    class SPA,RC,SC,AX tier1
    class MW,RL,RT,AUTHZ,VAL,CTL,BIZ,NLP,ERR tier2
    class MONGO,CACHE tier3
```

### Tier responsibilities

| Tier | Responsibility | Technologies | Deployed as |
| --- | --- | --- | --- |
| **Presentation** | Rendering, client state, input validation for UX only | React 18, Vite, React Router, TailwindCSS, axios, Framer Motion | Static files on Vercel edge CDN |
| **Application** | All business rules, authorisation, orchestration | Node.js, Express, Mongoose, jsonwebtoken, bcryptjs, multer | Vercel serverless function (256 MB, 30 s) |
| **Data** | Durable storage, indexing, referential integrity | MongoDB Atlas, optional Upstash Redis | Managed |

### Trust boundaries

Not every arrow crosses a security boundary, and showing that is the purpose of
this diagram.

| Boundary | Crosses | Enforcement |
| --- | --- | --- |
| **B1 — Browser → API** | Yes | Untrusted. Every field re-validated server-side; JWT verified from an HttpOnly cookie the browser cannot read; `protect` / `adminOnly` middleware |
| **B2 — API → Database** | No | Not exposed to the network. Atlas is reachable only from the API; credentials live in server environment variables, never in the client bundle |
| **B3 — API → Third party** | Yes | Outbound only. API keys stay server-side; responses parsed before use |
| **B4 — Client assets → CDN** | Yes | Public by design. Only compiled SPA output is served; no secrets are bundled |

The critical property: **the browser is never trusted.** A caller can send any
`role`, any `price`, or any `_id`. Every one of those is ignored and re-derived
server-side. `productService` and the cart controllers read role from the JWT
and price from the database, never from the request body.

---

## 2. Data Flow Diagrams

### DFD Level 0 — Context Diagram

The entire system as a single black box. One process, all external entities.

```mermaid
graph LR
    Shopper([Shopper])
    Admin([Administrator])

    subgraph SYS["<b>0 — E-Commerce Platform</b>"]
        direction TB
        P0["0"]
    end

    Stripe[/"Stripe<br/><i>payments</i>"/]
    Jazz[/"JazzCash<br/><i>mobile wallet</i>"/]
    Model[/"Model API<br/><i>assistant</i>"/]
    Mail[/"SMTP<br/><i>password reset</i>"/]

    Shopper -->|"credentials · searches · cart ops<br/>shipping details · payment confirmation"| P0
    P0 -->|"products · order status · assistant replies<br/>auth tokens"| Shopper

    Admin -->|"product / category / order CRUD<br/>coupons · sales queries"| P0
    P0 -->|"inventory state · order list<br/>KPI figures"| Admin

    P0 -->|"payment intent / session"| Stripe
    Stripe -->|"payment result · webhook"| P0

    P0 -->|"payment request"| Jazz
    Jazz -->|"payment result"| P0

    P0 -->|"catalogue + shopper question"| Model
    Model -->|"assistant reply"| P0

    P0 -->|"reset email"| Mail
    Mail -->|"delivery result"| P0

    D1[("D1 — MongoDB")]
    D2[("D2 — Redis")]

    P0 <-->|"orders · users · products<br/>carts · coupons · categories"| D1
    P0 <-->|"cache · rate-limit counters"| D2

    classDef proc fill:#12263f,stroke:#3b82f6,color:#e5e7eb
    classDef store fill:#2b1f3f,stroke:#a855f7,color:#e5e7eb
    class P0 proc
    class D1,D2 store
```

**Note on data stores:** a context diagram *does* include the stores, even
though the system is one black box. Omitting them is the most common Level 0
error — the stores are external to the process, not inside it.

### DFD Level 1 — Decomposed

```mermaid
graph TB
    Shopper([Shopper])
    Admin([Administrator])
    Stripe[/"Stripe"/]
    Jazz[/"JazzCash"/]
    Model[/"Model API"/]
    Mail[/"SMTP"/]

    subgraph LEVEL1["E-Commerce Platform"]
        direction TB

        P1["1.0<br/>Browse & Search"]
        P2["2.0<br/>Authenticate"]
        P3["3.0<br/>Manage Cart"]
        P4["4.0<br/>Apply Coupon"]
        P5["5.0<br/>Place Order"]
        P6["6.0<br/>Process Payment"]
        P7["7.0<br/>Query Assistant"]
        P8["8.0<br/>Manage Catalogue<br/><i>(admin)</i>"]
        P9["9.0<br/>Manage Orders<br/><i>(admin)</i>"]
        P10["10.0<br/>Sales Analytics<br/><i>(admin)</i>"]
    end

    D1[("D1 — Products")]
    D2[("D2 — Users & Sessions")]
    D3[("D3 — Carts")]
    D4[("D4 — Orders")]
    D5[("D5 — Coupons")]
    D6[("D6 — Categories")]
    D7[("D7 — Cache & Rate Limits")]

    Shopper -->|"search · filter · sort"| P1
    Shopper -->|"login · register · reset request"| P2
    Shopper -->|"add · update · remove item"| P3
    Shopper -->|"coupon code"| P4
    Shopper -->|"shipping details"| P5
    Shopper -->|"confirm payment"| P6
    Shopper -->|"natural-language question"| P7

    Admin -->|"product / category CRUD"| P8
    Admin -->|"status transition"| P9
    Admin -->|"date range · metric request"| P10

    P1 <--> D1
    P1 <--> D6
    P2 <--> D2
    P3 <--> D3
    P4 <--> D5
    P4 --> P3
    P5 <--> D4
    P5 --> P3
    P5 --> P6
    P6 --> Stripe
    Stripe --> P6
    P6 --> Jazz
    Jazz --> P6
    P6 --> P5
    P7 <--> D1
    P7 --> Model
    Model --> P7
    P8 --> D1
    P8 --> D6
    P9 <--> D4
    P9 --> D1
    P10 <--> D4
    P2 --> Mail
    P1 -.-> D7
    P3 -.-> D7
    P7 -.-> D7

    classDef proc fill:#12263f,stroke:#3b82f6,color:#e5e7eb
    classDef store fill:#2b1f3f,stroke:#a855f7,color:#e5e7eb
    class P1,P2,P3,P4,P5,P6,P7,P8,P9,P10 proc
    class D1,D2,D3,D4,D5,D6,D7 store
```

**Level 1 conventions applied:**

- Numbered processes — 1.0 through 10.0.
- Stores are open-sided rectangles, numbered D1–D7.
- **Login checks are drawn outside the process boxes.** In a DFD a check is not
  a process. Every protected process implicitly requires an authenticated
  session; drawing it as a box would misstate the logic. Access rules live in
  `middleware/auth.js` and in the middleware chain, not in the data flow.
- Balance is roughly even — the busiest process, 5.0 Place Order, carries four
  store flows; no single process dominates.
- `P4 Apply Coupon` and `P6 Process Payment` are separate because they can fail
  independently of order creation, and both need their own failure paths.

---

## 3. System Boundaries

### Inside the boundary

| Component | Note |
| --- | --- |
| Presentation tier | React SPA, 20 pages |
| Application tier | Express API, 10 route modules |
| Assistant engine | Scope gate → BM25 retrieval → response composer, plus the optional model layer |
| Data access | Mongoose models and repositories |

### Outside the boundary, but integrated

| External | Purpose | What crosses the boundary |
| --- | --- | --- |
| Stripe | Card payments | Payment intent / checkout session out; result + webhook in |
| JazzCash | Mobile wallet (Pakistan) | Payment order out; result + redirect in |
| Model API | Optional assistant phrasing | Catalogue + shopper question out; reply in |
| SMTP | Password-reset email | Recipient + token out; delivery result in |
| Redis (Upstash) | Catalogue cache, shared rate-limit counters | Cache keys out; cached values in |

### Explicitly outside the boundary

- Authentication by any third party — credentials are verified in-house.
- Payment custody — funds never touch this system; only intent and result.
- Fulfilment, dispatch and delivery — the order is marked `delivered` by an
  administrator; no logistics integration.
- Inventory forecasting and warehousing.
- Any third-party product or stock feed.

### The boundary decision that needs defending

**Calling an external model API places third-party inference inside the
system's trust boundary.**

| Question | Answer |
| --- | --- |
| What is sent? | The product catalogue (id, name, price, category, rating, stock, short description) and the shopper's message, plus up to 4 prior turns. |
| What is never sent? | Credentials, JWTs, email addresses, shipping addresses, payment data. Only product and query text. |
| Why it matters | Catalogue text and shopper queries leave the trust boundary and are processed by a third party. |
| Degradation | If the provider fails, times out or rate-limits, the local BM25 engine answers. Reported as `source: local-fallback`, never silently. |
| Hardening available | Prompt-only grounding; **selected product ids are validated against the catalogue before display**, so an invented id cannot reach the UI. |

This is the most consequential boundary in the project. In `api` mode the model
also writes the reply itself, so the catalogue-exhaustiveness guarantee rests on
the prompt plus id validation rather than on local retrieval alone.

---

## 4. Cloud Topology

Physical deployment — what runs where, over what path.

```mermaid
graph TB
    subgraph INTERNET["Public Internet"]
        U(["Shopper / Admin<br/>browser"])
        STRIPE["Stripe"]
        JAZZ["JazzCash"]
        MODEL["Model API<br/>api.groq.com"]
        SMTP["SMTP Provider"]
    end

    subgraph EDGE["Vercel Edge Network"]
        CDN["CDN / Static Assets<br/><b>Presentation tier</b><br/>compiled SPA + hashed bundles"]
        ROUTE["Rewrite engine<br/><code>/api/*</code> → serverless function<br/>all other routes → index.html"]
    end

    subgraph VERCEL["Vercel Serverless Runtime"]
        FN["<b>Express API</b><br/>Application tier<br/><br/>256 MB · 30 s max duration<br/>10 route modules · 9 controllers<br/>middleware chain · business rules<br/>assistant engine"]
    end

    subgraph DATA["Managed Data Services"]
        ATLAS[("<b>MongoDB Atlas</b><br/>6 collections")]
        UPSTASH[("<b>Upstash Redis</b><br/>REST over HTTPS<br/><i>no TCP from lambda</i>")]
    end

    U -->|"HTTPS"| CDN
    CDN -->|"SPA load"| ROUTE
    ROUTE -->|"API request"| FN
    FN -->|"Mongoose<br/>TLS"| ATLAS
    FN -->|"HTTPS REST"| UPSTASH
    FN -->|"HTTPS"| STRIPE
    FN -->|"HTTPS"| JAZZ
    FN -->|"HTTPS"| MODEL
    FN -->|"SMTP"| SMTP
    STRIPE -->|"webhook POST /api/webhook"| ROUTE
    JAZZ -->|"redirect"| U

    classDef edge fill:#12263f,stroke:#3b82f6,color:#e5e7eb
    classDef data fill:#2b1f3f,stroke:#a855f7,color:#e5e7eb
    classDef ext fill:#3f1f22,stroke:#ef4444,color:#e5e7eb
    class CDN,ROUTE,FN edge
    class ATLAS,UPSTASH data
    class STRIPE,JAZZ,MODEL,SMTP,U ext
```

### Why these services

| Decision | Reason |
| --- | --- |
| **Vercel serverless for the API** | Zero idle cost, no server to patch. Matches a student project with unpredictable load. |
| **Atlas for MongoDB** | Managed backups, no connection-string maintenance. Pin the region to the deployment region to keep latency low — **not yet configured**, so the database currently runs in whichever region the cluster defaults to. |
| **Upstash Redis over TCP Redis** | A serverless function cannot hold a TCP connection open. Upstash is reached over plain HTTPS, which the lambda runtime allows. |
| **Webhook on Stripe before `express.json()`** | Signature verification needs the raw request body. Mounted first in `server.js`, ahead of body parsing. |
| **SPA fallback via rewrite** | Deep links like `/product/:id` are client-side routes; without the fallback a refresh returns 404. |

### Failure and degradation behaviour

| Failure | Behaviour | Rationale |
| --- | --- | --- |
| **Redis unreachable** | Rate limiters **fail open** — requests are allowed uncounted | A Redis outage must not lock out every customer. Brief loss of throttling beats a total login outage. Health reports `upstash(degraded)`. |
| **Model API unreachable / rate-limited** | Local BM25 engine answers; logged as `local-fallback` | The shop must work without the assistant. Every message costs a call in `api` mode, so this is common on the free tier. |
| **MongoDB unreachable** | Returns 500; no local cache of the catalogue | The system has no partial-data mode by design. |
| **Image uploads** | **Do not persist on Vercel** | The serverless filesystem is read-only outside `/tmp`. `POST /api/upload` succeeds locally and silently loses the file in production. Move to S3 / Cloudinary / Vercel Blob before relying on it. |
| **Rate limits in memory** | Effectively not applied on serverless | Every cold start resets the counters. This is why `UPSTASH_REDIS_*` is documented as required in production. |

### Development vs production

| Component | Development | Production |
| --- | --- | --- |
| Frontend | Vite dev server, port 5173 | Static CDN |
| API | `node server.js`, port 5000 | Serverless function |
| MongoDB | `localhost:27017` | Atlas |
| Redis | Optional, `localhost:6379` | Upstash (required) |
| Model API | Optional via `GROQ_API_KEY` | Set; otherwise local engine |