# Week 9 — Admin Workstation & Consumer UX Polish

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 9
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

| Expected deliverable | Status | Artefact |
| --- | --- | --- |
| Protected Admin portal with Role-Based Access Control | ✅ **Delivered** | `frontend/src/components/auth/ProtectedRoute.jsx`, `backend/middleware/auth.js` (`protect` + `adminOnly`), admin pages behind `/admin/*` |
| Telemetry charts | ✅ **Delivered** | `frontend/src/components/admin/AdminAnalytics.jsx`, `frontend/src/pages/AdminSalesDashboard.jsx`, `GET /admin/sales-analytics` |
| Mobile responsive CSS | ✅ **Delivered (Tailwind)** | `frontend/src/index.css` + Tailwind responsive prefixes (`sm:`/`md:`/`lg:`/`xl:`), mobile navbar drawer |
| Visual polish | ⚠️ **Mostly delivered** | Dark theme, component library, toasts, skeletons, error boundary; minor inconsistencies remain |

---

## 1. Work Completed

### 1.1 Protected Admin portal with RBAC

Role-Based Access Control is enforced on **both** the client and the server, and the role is read from the database on every request — not trusted from the JWT (the Week 5 privilege-escalation fix).

**Server side** — `backend/middleware/auth.js`:
- `protect` verifies the JWT, checks `tokenVersion` against the database, reads `role` from `User`, and populates `req.user`.
- `adminOnly` returns `403` when `req.user.role !== 'admin'`.
- `backend/routes/adminRoutes.js` applies `protect, adminOnly` to every admin route (`/admin/sales-analytics`).

**Client side** — `frontend/src/components/auth/ProtectedRoute.jsx`:
- `ProtectedRoute({ requireAdmin })` redirects unauthenticated users to `/login` and non-admins to `/`.
- `AppRoutes.jsx` wraps `/admin`, `/admin/orders`, `/admin/sales`, and `/admin/coupons` in `<ProtectedRoute requireAdmin>`.
- `AuthContext` derives `isAdmin` from `user?.role === 'admin'`, hydrated from the HttpOnly cookie on mount.

**Admin workstation pages:**
| Page | Purpose |
| --- | --- |
| `AdminDashboard.jsx` | Product CRUD (create/edit/delete), image upload, category CRUD, stock update, search, pagination |
| `AdminOrders.jsx` | Order list with search + status filters, mark-as-paid, status transitions (ordered → confirmed → dispatched → delivered), price breakdown, shipping address |
| `AdminSalesDashboard.jsx` | KPI cards (revenue, orders, items, AOV, growth %), revenue trend chart, category performance, top products, recent orders |
| `AdminCoupons.jsx` | Coupon CRUD (code, type, amount, min order, max uses, expiry, active toggle) |

### 1.2 Telemetry charts

Admin analytics are rendered with **recharts** and fed by MongoDB aggregations.

- `AdminAnalytics.jsx` — Weekly Sales Revenue line chart + Low Stock Alerts bar chart (products at ≤ 10 units).
- `AdminSalesDashboard.jsx` — KPI skeleton → live cards; revenue trend area chart; category performance pie chart; top products bar chart; recent orders table.
- `GET /admin/sales-analytics` (`backend/controllers/adminController.js`) — computes current vs previous 30-day KPIs (revenue, orders, items, AOV, growth %), 30-day daily revenue trend, category performance, top 5 products, and 50 recent orders.

### 1.3 Mobile responsive CSS

The entire frontend is built on Tailwind CSS (`frontend/src/index.css` imports `@tailwind base/components/utilities`), so responsiveness is declared via utility prefixes rather than custom media queries.

| Area | Responsive behaviour |
| --- | --- |
| Navbar | Hamburger menu on `lg:hidden`; full link row above |
| Admin dashboard | Grid columns scale `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6`; table wraps in `overflow-x-auto` |
| Admin analytics | `lg:grid-cols-2` for the two-chart row |
| Sales dashboard | KPI grid `grid-cols-2 xl:grid-cols-4`; charts `lg:col-span-3` / `lg:col-span-2` |
| Forms / modals | `max-w-lg` on `w-full`, stacked to full width on small screens |

Mobile-specific polish still in flight: the admin modals and data tables are usable on small screens but not yet optimized for touch (e.g., no swipe actions, no dedicated mobile product grid in admin).

### 1.4 Visual polish

A consistent dark design system is in place:

- **Palette:** `night-950` / `night-900` / `night-800` backgrounds, `primary-600` / `primary-700` accents, `gray-200` / `gray-500` text.
- **Component library:** `Button.jsx`, `Icons.jsx`, `ModalDrawer.jsx`, `ProductCard.jsx`, `ProductSkeleton.jsx`, `OrderTracker.jsx`, `ErrorBoundary.jsx`, `StarRating.jsx`, `QuantitySelector.jsx`.
- **Feedback:** `react-hot-toast` toasts, inline flash success/error messages, loading spinners, skeletons while data fetches.
- **Interactions:** hover states, active scale transforms, focus rings, disabled states, truncate/ellipsis for long text, `object-cover` images with `onError` fallbacks.
- **Code splitting:** admin pages are lazy-loaded so the initial bundle carries only the shell (`AppRoutes.jsx` uses `lazy()` for all pages; `Layout`/`ProtectedRoute` stay eager).

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| End-to-end smoke | `npm run smoke` | **46 passed, 0 failed, 0 skipped** |
| Unit + integration | `npm test` | **290 pass, 0 fail, 1 skipped** |
| Admin RBAC (server) | `POST /admin/*` without admin token | **403** for normal user, **401** for anonymous |
| Admin RBAC (client) | Non-admin opens `/admin` | Redirected to `/` |
| Telemetry endpoint | `GET /admin/sales-analytics` | Returns `kpi`, `revenueTrend`, `categoryPerformance`, `topProducts`, `recentOrders` |
| Production build | `npm run build` | Clean |
| Mobile layout | Chrome DevTools device toolbar | Renders without horizontal overflow at 375px–1024px |

---

## 3. What to demonstrate

### 3.1 Admin gate is real

Sign in as `customer@demo.local`, open `/admin/orders` — you're bounced back to the home page. Sign in as `admin@demo.local` — the admin portal loads. Call `GET /admin/sales-analytics` with a customer's cookie — `403 Admin access required`.

**Say:** "The role is read from the database on every request, so demoting an admin revokes access immediately — no seven-day window."

### 3.2 Telemetry tells a story

Open `/admin/sales` and point at: total revenue, orders, AOV, growth % vs previous period; the revenue-trend area chart; the category-performance pie; top products.

**Say:** "Every number comes from a MongoDB aggregation over paid orders — not hardcoded mock data."

### 3.3 It works on a phone

Open the shop on a narrow viewport, open the hamburger menu, add a product to cart, and check out. The layout stacks and touch targets stay comfortable.

**Say:** "Tailwind utilities handle the breakpoints; there's no separate mobile codebase to drift out of sync."

### 3.4 Visual polish holds together

Scroll the admin dashboard, trigger a failed image load (falls back to a placeholder icon), submit an invalid coupon (inline error), and watch toasts appear on actions.

**Say:** "One component library, one theme, one error boundary — the app degrades gracefully instead of breaking."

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
| **B9** | Admin modals and data tables usable on mobile but not touch-optimized |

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

## 5. Next Week Objectives — Week 10

**Expected deliverable:** not yet supplied. Proposed, in priority order:

**W10.1 — Close the documentation drift (D1–D10).** Highest value. The SRS now contradicts the code on AI provider, test count, assistant latency, background tasks, maps, and payment totals.

**W10.2 — Deploy to Vercel.** The prototype has never been deployed; `UPSTASH_REDIS_*`, the Groq/Gemini drift, image uploads on a read-only serverless filesystem, and rate limits needing Redis have never been exercised against a real serverless environment.

**W10.3 — Add a background job queue.** Wire Redis + a queue for order status transitions, coupon `usedCount` reconciliation, and abandoned-cart cleanup. Record the choice as an ADR.

**W10.4 — Integrate maps.** Add a store-locator / delivery-zone endpoint with a graceful offline fallback.

**W10.5 — Performance evidence.** NFR-2 and NFR-4 state targets with no measurement. Load-test catalogue, assistant, and checkout endpoints and record p95 figures.

**W10.6 — Remaining data-model defect.** `Product.category` is a string; backfill an `ObjectId`, then enforce it with a migration.

**W10.7 — Mobile touch polish.** Add swipe actions to admin order cards and a touch-friendly product grid in the admin dashboard.
