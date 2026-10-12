# Screen Wireframes

**Project:** E-Commerce Platform (MERN)
**Week:** 4
**Prepared by:** Muhammad Rafieh

Low-fidelity wireframes for the six primary application views, plus the layout
primitives they share.

---

## Design system

| Token | Value | Used for |
| --- | --- | --- |
| `night-900` | `#0a0a14`-ish | Page background |
| `night-800` | Elevated surface | Cards, chat bubbles |
| `night-700` | Border | Card and input outlines |
| `primary-600` | Green | Primary actions, active nav |
| Text | `gray-100` / `gray-500` | Primary / secondary copy |
| Radius | `rounded-xl` / `rounded-2xl` | Cards / chat bubbles |
| Spacing | 4 px base | Tailwind scale |

**Shared shell** — all views sit inside the top navigation bar:

```
┌──────────────────────────────────────────────────────────────┐
│ [logo] Store    Home  Shop  Deals  About      [search] [in] [cart]│
└──────────────────────────────────────────────────────────────┘
   max-w-7xl mx-auto px-4                                    [chat FAB]
```

- Active nav item carries a `primary-600` pill.
- Search collapses to an icon below `sm`.
- Chat FAB is fixed bottom-right, 56 px, and is present on every view.

---

## WF-1 — Shop / Product Listing

Covers FR-2: search, category, price range, deals, sort, grid/list toggle,
pagination, mobile filter drawer.

```
DESKTOP (≥1024px)                          MOBILE (<640px)
┌────────────────────────────────────┐      ┌──────────────────┐
│ Shop                    [grid|list] │      │ ← Shop      ⌗ 12│
│ ┌──────┐ Search products…      │    │      │ ┌──────────────┐ │
│ │Filters│───────────────────────│    │      │ │▦  │  Rs 349.99 │ │
│ │───────││                       │    │      │ │▦  │  Rs 189.99 │ │
│ │Category│  ▣ ▣ ▣              │    │      │ │▦  │  Rs  79.99 │ │
│ │ ○ Elec│  ▣ ▣ ▣              │    │      │ └──────────────┘ │
│ │ ○ Fash│                      │    │      │    [Load more]   │
│ │───────││                      │    │      └──────────────────┘
│ │Price  ││                      │    │           ↑
│ │[min]-[max]                    │    │      "Filters" button opens
│ │───────││                      │    │      full-screen drawer
│ │☑ Deals││                      │    │
│ │☑ In stock                     │    │
│ └──────┘└──────────────────────┘    │
│              ‹ 1 2 3 ›               │
└────────────────────────────────────┘
```

**Product card**

```
┌──────────────────┐
│      ▢▢▢         │  object-cover, square
│      ▢▢▢         │
├──────────────────┤
│ Product Name     │  truncate to 2 lines
│ ★4.8 (234)       │  only when numReviews > 0
│ Rs 349.99        │  primary, semibold
│ Rs 499.99        │  struck through, only when isDeal
│ [Add to cart]    │  disabled when inStock === false
└──────────────────┘
```

**Behaviour notes**
- URL is the source of truth: `/shop?category=electronics&maxPrice=500&sort=price-asc`. Filters survive refresh and back navigation.
- Mobile: filters move to a drawer. The active-filter count appears on the button.
- Empty state: "No products match these filters" + a *Clear filters* action.
- Out of stock: card renders, button reads "Out of stock", and is `disabled`.

---

## WF-2 — Product Detail

Covers FR-3: gallery, price with discount, stock state, quantity, add to cart,
related products.

```
┌──────────────────────────────────────────────────────────┐
│ Home / Shop / Electronics / Headphones                    │
├─────────────────────────────┬────────────────────────────┤
│                             │  Wireless Noise-Cancelling │
│   ┌────┐  ┌────┐  ┌────┐    │  Headphones                │
│   │ ▢▢ │  │ ▢▢ │  │ ▢▢ │    │  ★ 4.8 · 234 reviews       │
│   └────┘  └────┘  └────┘    │                            │
│   ‹ thumbnails ›            │  Rs 349.99                 │
│   ┌───────────────────┐     │  Rs 499.99  (struck)       │
│   │                   │     │  Save 30%                  │
│   │    main image      │     │  In stock · 45 left        │
│   │                   │     │                            │
│   └───────────────────┘     │  Qty  [ − ] 1 [ + ]        │
│                             │  [ Add to cart ]           │
│                             │  [ Buy now ]               │
│                             │                            │
│  ── Description ──         │  ▭  Free delivery over Rs X │
│  Long-form copy, scrolls.  │  ▭  7-day returns           │
│                             │  ▭  1-week warranty        │
├─────────────────────────────┴────────────────────────────┤
│  You may also like                                      │
│  ▢▢▢    ▢▢▢    ▢▢▢    ▢▢▢                                │
└──────────────────────────────────────────────────────────┘
```

**Behaviour notes**
- Quantity is capped at the available stock, and disabled entirely at zero.
- Gallery supports swipe on touch and arrow keys on desktop.
- Price block only renders the struck-through price when `originalPrice > price`.
- "Buy now" skips the cart and goes straight to checkout.

---

## WF-3 — Cart

Covers FR-7: quantity controls, remove, totals, coupon entry.

```
┌──────────────────────────────────────────────┐
│  Cart (3)                                     │
├──────────────────────────────────────────────┤
│ ┌────┐ Wireless Headphones        Rs 349.99  │
│ │ ▢▢ │ [ − ] 1 [ + ]  Remove                 │
│ └────┘                                        │
│ ┌────┐ Leather Watch              Rs 189.99  │
│ │ ▢▢ │ [ − ] 1 [ + ]  Remove                 │
│ └────┘                                        │
├──────────────────────────────────────────────┤
│  Coupon code  [ __________ ]  [Apply]        │
│  ────────────────────────────────────────    │
│  Subtotal                          Rs 539.98   │
│  Discount                        − Rs  0.00   │
│  Shipping                           Rs  0.00   │
│  ────────────────────────────────────────    │
│  Total                           Rs 539.98    │
│                                              │
│  [ Continue shopping ]                        │
│  [        Proceed to checkout  → ]           │
└──────────────────────────────────────────────┘
```

**Behaviour notes**
- Cart persists in `localStorage` for a signed-out visitor and in the database
  once authenticated, so it survives both a refresh and a sign-in.
- Removing the last item shows an empty state with a link to Shop.
- Totals recompute on every quantity change; there is no "update cart" button.
- **Open defect (ERD.md gap 4):** the cart item `price` is a snapshot taken at
  add-time. The totals must be recomputed from live product rows, or a product
  whose price changed after being added will show a wrong total.

---

## WF-4 — Checkout

Covers FR-8: shipping form, payment selection, guest vs authenticated.

```
┌───────────────────────────────┬──────────────────────────┐
│ 1 ─ Shipping ─ 2 ─ Payment ─ 3 ─ Done   │ Order summary      │
├───────────────────────────────┼──────────────────────────┤
│  Shipping address             │  Wireless Headphones     │
│  Full name *   [ __________ ] │  1 ×            Rs 349.99│
│  Address *     [ __________ ] │  Leather Watch           │
│  City *        [ __________ ] │  1 ×            Rs 189.99│
│  Postal code   [ __________ ] │  ────────────────────────│
│  Country       [ Pakistan  ▾] │  Subtotal       Rs 539.98│
│                               │  Discount      − Rs  0.00│
│  Payment method               │  Shipping       Rs  0.00│
│  ┌─────────────────────────┐  │  ────────────────────────│
│  │ ○ Card (Stripe)         │  │  Total         Rs 539.98│
│  │ ○ Cash on delivery      │  │                          │
│  │ ○ JazzCash              │  │  [ Continue to payment ] │
│  └─────────────────────────┘  │                          │
│                               │  ● Signed in as Ayesha   │
│  Guest checkout:              │    or  [Sign in]         │
│  [ email * [ __________ ] ]   │                          │
└───────────────────────────────┴──────────────────────────┘
```

**Behaviour notes**
- Address is pre-filled from the profile when signed in.
- Fields marked `*` validate on blur, not on every keystroke.
- Selecting "Card" mounts Stripe's Payment Element inline.
- The summary is sticky on desktop, so it stays visible while scrolling.
- **Prices come from the server.** A client-supplied total is ignored and
  recomputed — the client cannot set its own amount.
- COD is unavailable above a configurable order ceiling.

---

## WF-5 — AI Shopping Assistant

The conversational surface. Persistent across every view via the FAB.

```
                                  ┌──────────────────────────┐
                                  │ ⬤ Shopping Assistant     │
                                  │   AI assistant · answers  │
                                  │   from our live catalogue│
                                  ├──────────────────────────┤
                                  │ Hi! I'm your shopping     │
                                  │ assistant. I can help with│
                                  │ categories, prices,       │
                                  │ sorting, deals, stock…    │
                                  │                           │
                                  │                  ┌────────┐│
                                  │  do you have     │ you're  ││
                                  │  headphones?     │ heard…  ││
                                  │                  └────────┘│
                                  │                           │
                                  │ ┌──────────────────────┐   │
                                  │ │We have Wireless      │   │
                                  │ │Noise-Cancelling      │   │
                                  │ │Headphones for        │   │
                                  │ │Rs 349.99.            │   │
                                  │ └──────────────────────┘   │
                                  │ ┌────┐ ┌────┐            │
                                  │ │ ▢▢ │ │ ▢▢ │            │
                                  │ │Rs  │ │Rs  │            │
                                  │ └────┘ └────┘            │
                                  │   ↑ product cards         │
                                  │     from the database     │
                                  ├──────────────────────────┤
                                  │ [ Ask about products…  ] │
                                  │                          │
                                  │ ⌫ clear              [↑]  │
                                  └──────────────────────────┘
```

**Behaviour notes**
- The header caption is **not hardcoded** — it reflects the engine the backend
  reports (`api`, `local+llm`, or `local-nlp`), so it never misrepresents
  whether a model answered.
- Product cards render inside the bubble list and link to `/product/:id`; the
  panel closes on navigation.
- A `meta.corrected` note appears when the engine fixed a typo ("Read 'headphons'
  as 'headphones'").
- Empty product list plus an explanatory reply is a valid state — "I don't stock
  'gold'" with no cards.
- Escape closes the panel. On mobile the panel is full-width and anchored to the
  bottom.

---

## WF-6 — Admin Sales Dashboard

Covers the admin tier: KPIs, charts, order table.

```
┌────────────────────────────────────────────────────────────┐
│  ⬤ Admin            Products  Orders  Coupons  Sales        │
├────────────────────────────────────────────────────────────┤
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                │
│  │Revenue │ │Orders  │ │AOV     │ │New     │                │
│  │Rs 84k  │ │ 312    │ │Rs 1,290│ │cust. 27│                │
│  └────────┘ └────────┘ └────────┘ └────────┘                │
│  ┌─────────────────────────┐ ┌─────────────────────────┐   │
│  │ Revenue over time       │ │ Orders by status        │   │
│  │      ╱╲    ╱╲          │ │      ██████  ordered    │   │
│  │  ╱╲╱   ╲╱╲╱  ╲___      │ │   ███       confirmed   │   │
│  │ ▁▂▃▄▅▆▇                │ │  █          dispatched  │   │
│  └─────────────────────────┘ └─────────────────────────┘   │
│  Recent orders                                              │
│  #1042  Ayesha K.  Rs 1,290  confirmed  12 Oct   [View]     │
│  #1041  Guest     Rs   540  ordered    12 Oct   [View]     │
│  #1040  Bilal A.  Rs 3,200  delivered  11 Oct   [View]     │
│  ‹ 1 2 3 ›                                                  │
└────────────────────────────────────────────────────────────┘
```

**Behaviour notes**
- Date range selector drives every panel on the page; the choice is in the URL.
- Charts render via Recharts with an explicit empty state, not a blank canvas.
- The order table paginates server-side.
- Every request is `adminOnly` server-side. Hiding the nav item is presentation,
  not enforcement.
- Order rows open a detail view where fulfilment status is advanced — the six
  states, each transition appended to `statusHistory`.

---

## Cross-view consistency checks

| Element | Rule |
| --- | --- |
| Money | `formatCurrency()` everywhere — never a raw number in the UI |
| Product image | `object-cover`, fixed aspect ratio, so cards align in a grid |
| Empty states | Every list has one: an explanation plus a single next action |
| Loading | Skeletons matching the final layout, not a spinner |
| Error | Toast plus an inline message; never a blank screen |
| Touch targets | Minimum 44 × 44 px on mobile |
| Responsive | Breakpoints `sm` 640 / `md` 768 / `lg` 1024 / `xl` 1280 |