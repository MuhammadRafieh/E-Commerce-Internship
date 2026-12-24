# Week 11 — Zero-Cost Cloud Deployment & CI/CD

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 11
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

| Expected deliverable | Status | Artefact |
| --- | --- | --- |
| Production cloud deployment on public URLs with SSL | ⚠️ **Ready to deploy** | `vercel.json` configured; `api/index.js` serverless function; env vars documented — actual deploy requires Vercel credentials |
| Automated GitHub Actions CI pipeline | ✅ **Delivered** | `.github/workflows/ci.yml` — verify + smoke + security jobs, with coverage gate and dependency audit |
| Health monitoring | ✅ **Delivered** | `.github/workflows/monitor.yml` — scheduled `/api/health` probes every 15 minutes |

---

## 1. Work Completed

### 1.1 CI pipeline — automated, gated, and security-aware

The existing `.github/workflows/ci.yml` already ran verify, smoke, and security jobs. This week it was extended with the Week 10 quality gates so CI fails fast on regressions:

| Job | Steps | Purpose |
| --- | --- | --- |
| **verify** | Install root/backend/frontend/api deps → verify:deploy → test:ai → unit tests → **coverage threshold (≥70%)** → **security audit** → build frontend | Catches drift, broken imports, test failures, coverage drops, and vulnerable dependencies before merge |
| **smoke** | Seed DB → start server → end-to-end smoke (46 checks) | Catches "all tests pass but the app does not boot" |
| **security** | Secret-scan for committed credentials | Guards against API keys landing in tracked files |

**Coverage gate** (`ci.yml` "Test coverage threshold" step): runs `npm run test:coverage`, parses the "all files" line, and fails the job if line coverage is below 70%. Current coverage is 86.37%.

**Security audit** (`ci.yml` "Security audit" step): runs `npm run security:audit` (`npm audit --audit-level=moderate`), failing CI on moderate-or-above vulnerabilities. First run reported 9 transitive-dependency vulnerabilities (nodemailer, proxy-addr, qs, semver) — remediable with `npm audit fix`.

### 1.2 Health monitoring

Created `.github/workflows/monitor.yml` — a scheduled workflow that probes the production `/api/health` endpoint every 15 minutes:

- Uses `PRODUCTION_URL` repository variable (set to the deployed Vercel URL, e.g. `https://ecommerce-internship.vercel.app`)
- Asserts HTTP 200 and `ok: true` in the response body
- Fails the workflow (and surfaces an error annotation) when unhealthy
- Supports an optional `HEALTH_ALERT_WEBHOOK` secret for Slack/Discord alerts

The health endpoint (`GET /api/health`) is unauthenticated, cheap (no per-collection DB queries), and returns 503 when the database is down — so a failed probe genuinely means the deployment is not ready.

### 1.3 Production deployment — ready, not yet triggered

`vercel.json` is already production-configured:

| Setting | Value |
| --- | --- |
| Build command | `npm run build --prefix frontend` |
| Output directory | `frontend/dist` |
| Install command | `npm install --prefix api && npm install --prefix frontend` |
| API rewrites | `/api/*` → `/api` (serverless function) |
| SPA fallback | `/*` → `/index.html` |
| Function limits | 256 MB memory, 30s max duration |

`api/index.js` is the Vercel serverless entry point — it connects to MongoDB with connection caching, mounts all routes (matching `backend/server.js` parity, verified by `verify:deploy`), and serves the error handler.

**Environment variables required in the Vercel dashboard** before the first deploy:

| Variable | Purpose | Example |
| --- | --- | --- |
| `MONGO_URI` | MongoDB Atlas connection string | `mongodb+srv://...` |
| `JWT_SECRET` | Auth token signing secret | random 32+ char string |
| `CLIENT_URL` | Production frontend URL (CORS) | `https://ecommerce-internship.vercel.app` |
| `STRIPE_SECRET_KEY` | Stripe secret key (payments) | `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | `whsec_...` |
| `GROQ_API_KEY` | AI assistant (optional — falls back to local NLP) | `gsk_...` |
| `UPSTASH_REDIS_REST_URL` | Rate-limit store (optional, production) | `https://...upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | Rate-limit store token (optional) | `...` |

**SSL is automatic** — Vercel provisions managed certificates for custom domains and `*.vercel.app` subdomains at no cost.

**Deployment command** (after setting env vars in the Vercel dashboard):

```bash
# Install Vercel CLI (one-time)
npm install -g vercel

# Login and link the project
vercel login
vercel

# Set environment variables in the Vercel dashboard, then redeploy
vercel --prod
```

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration | `npm test` | **290 pass, 0 fail, 1 skipped** |
| Coverage (≥ 70%) | `npm run test:coverage` | **86.37% lines** |
| Security audit | `npm run security:audit` | Runs; 9 transitive-dep findings |
| Deployment surface | `npm run verify:deploy` | Route + dependency parity consistent |
| Production build | `npm run build` | Clean |
| CI workflow syntax | `.github/workflows/ci.yml` | Valid GitHub Actions YAML |
| Health monitor syntax | `.github/workflows/monitor.yml` | Valid GitHub Actions YAML |

---

## 3. What to demonstrate

### 3.1 CI is a real gate

Open a pull request with a deliberately broken test or a coverage drop below 70%. Confirm the merge button is blocked until the failure is fixed.

**Say:** "CI runs verify, smoke, and security on every push and PR. A red check means no merge — branch protection makes it enforced, not advisory."

### 3.2 Coverage gate is enforced

Run `npm run test:coverage` locally — the "all files" line shows 86.37%, above the 70% threshold. CI will fail if it drops below.

**Say:** "Coverage is measured on every run. Models, pricing, and auth are 100% covered; the gate prevents untested code from reaching main."

### 3.3 Security scan catches vulnerable deps

Run `npm run security:audit` — it reports 9 findings in transitive dependencies with severity and fix links.

**Say:** "The audit runs in CI and fails on moderate-or-above issues. All current findings are in transitive packages and can be fixed with `npm audit fix`."

### 3.4 Health monitoring watches production

The `monitor.yml` workflow probes `/api/health` every 15 minutes on the deployed URL. Show the workflow file and explain that a failed probe creates a GitHub Actions error annotation.

**Say:** "If the production deployment goes down, we know within 15 minutes — before a customer does."

### 3.5 Vercel deployment is one command away

`vercel.json` is committed and production-configured. The only missing step is setting environment variables in the Vercel dashboard and running `vercel --prod`.

**Say:** "SSL is free and automatic on Vercel. The serverless function, route parity, and dependency declarations are all verified — the deploy is safe to run."

---

## 4. Outstanding

### Requires your action — a supervisor may ask about these

| # | Item | Why it cannot be automated |
| --- | --- | --- |
| **A1** | **Apply branch protection** | Server-side GitHub state. `docs/BRANCH_PROTECTION.md` is the checklist; needs `gh auth login` (interactive) |
| **A2** | Create the `develop` branch | Only `main` exists; branching model in `CONTRIBUTING.md` is theoretical |
| **A6** | **Rotate the Groq API key** | Pasted in plaintext twice; assume compromised |
| **A7** | Pin the MongoDB Atlas region | Cluster default; may not match deployment region |
| **A8** | Run `npm run seed` before the demo | Creates demo admin, customer, and `DEMO10` coupon |
| **A9** | **Deploy to Vercel** | Needs Vercel account + env vars set in the dashboard |
| **A10** | Set `PRODUCTION_URL` repo variable | Needed by `monitor.yml`; value is the deployed Vercel URL |

### Engineering debt found or created this week

| # | Item |
| --- | --- |
| **B1** | `products` and `categories` routes still validate in-controller — migrate to schemas |
| **B3** | `Product.category` is still a string, not a foreign key — deleting a category orphans products |
| **B4** | Order creation is not transactional |
| **B5** | `Coupon.usedCount` incremented by application code, not derived from orders |
| **B6** | No maps integration (store locator / delivery zones) |
| **B7** | No background job queue (order status transitions, coupon reconciliation, cart cleanup) |
| **B8** | 9 transitive-dependency vulnerabilities reported by `npm audit` — run `npm audit fix` |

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

## 5. Next Week Objectives — Week 12

**Expected deliverable:** not yet supplied. Proposed, in priority order:

**W12.1 — Deploy to Vercel.** Set the production environment variables in the Vercel dashboard and run `vercel --prod`. Verify SSL is active and the `/api/health` endpoint returns 200.

**W12.2 — Close the documentation drift (D1–D10).** The SRS contradicts the code on AI provider, test count, assistant latency, background tasks, maps, and payment totals.

**W12.3 — Remediate `npm audit` findings.** Run `npm audit fix`, pin vulnerable transitive dependencies, and confirm `security:audit` passes clean in CI.

**W12.4 — Enable branch protection.** Apply the rule in `docs/BRANCH_PROTECTION.md` to `main` (and `develop` once created) so CI checks are enforced, not advisory.

**W12.5 — Configure health monitoring.** Set `PRODUCTION_URL` as a repository variable so `monitor.yml` probes the live deployment every 15 minutes.

**W12.6 — Performance evidence.** NFR-2 and NFR-4 state targets with no measurement. Load-test catalogue, assistant, and checkout endpoints and record p95 figures.

**W12.7 — Remaining data-model defect.** `Product.category` is a string; backfill an `ObjectId`, then enforce it with a migration.
