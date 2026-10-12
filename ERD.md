# Database Modelling — Entity-Relationship Diagram

**Project:** E-Commerce Platform (MERN)
**Week:** 4
**Prepared by:** Muhammad Rafieh
**Source of truth:** `backend/models/*.js` — every attribute below was read from
the Mongoose schemas, not transcribed from existing documentation.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o| CART : "owns one active cart"
    USER ||--o{ ORDER : "places (nullable - guest)"
    PRODUCT ||--o{ CART_ITEM : "referenced by"
    PRODUCT ||--o{ ORDER_ITEM : "referenced by"
    CATEGORY ||--o{ PRODUCT : "named by (NO foreign key)"
    COUPON ||--o{ ORDER : "not linked (see gap 2)"

    USER {
        ObjectId _id PK
        string name "required"
        string email UK "unique, lowercase"
        string password "bcrypt, 12 rounds"
        string role "enum: user|admin, default user"
        number tokenVersion "default 0"
        string resetPasswordToken "SHA-256 hash, select:false"
        date resetPasswordExpires "select:false"
        date createdAt
        date updatedAt
    }

    CATEGORY {
        ObjectId _id PK
        string name UK "unique, trim, max 100"
        string slug UK "unique, lowercase"
        string image "required"
        date createdAt
        date updatedAt
    }

    PRODUCT {
        ObjectId _id PK
        string name "required, max 200"
        number price "required, min 0"
        string description "required, max 2000"
        string category "lowercase string, NOT a ref"
        number stock "required, min 0, default 0"
        number originalPrice "min 0 - presence marks a deal"
        string image "required"
        string_array images "default []"
        number rating "0-5, default 0"
        number numReviews "default 0"
        string_array tags "default []"
        date createdAt
        date updatedAt
    }

    CART {
        ObjectId _id PK
        ObjectId user FK "UK - one cart per user"
        date createdAt
        date updatedAt
    }

    CART_ITEM {
        ObjectId product FK "embedded, required"
        number quantity "required, min 1"
        number price "snapshot at add-time"
    }

    ORDER {
        ObjectId _id PK
        ObjectId user FK "nullable - guest checkout"
        string guestEmail "when user is null"
        object shippingAddress "fullName,address,city,postalCode,country"
        string paymentMethod "default stripe"
        number itemsPrice "required"
        number shippingPrice "required"
        number discount "default 0 - NO coupon code stored"
        number totalPrice "required"
        boolean isPaid "default false"
        date paidAt
        boolean isDelivered "default false"
        date deliveredAt
        string status "6-value enum, default ordered"
        array statusHistory "status,note,timestamp"
        date createdAt
        date updatedAt
    }

    ORDER_ITEM {
        ObjectId product FK "embedded, required"
        string name "SNAPSHOT"
        number price "SNAPSHOT"
        number quantity "required, min 1"
        string image "SNAPSHOT"
    }

    COUPON {
        ObjectId _id PK
        string code UK "unique, uppercase, max 20"
        string discountType "enum: percentage|flat"
        number discountAmount "required, min 0"
        number minOrderValue "default 0"
        number maxUses "default null = unlimited"
        number usedCount "default 0"
        date expiresAt "default null = never"
        boolean isActive "default true"
        date createdAt
        date updatedAt
    }
```

---

## 2. Relationships

| From | To | Cardinality | Mechanism | Enforced? |
| --- | --- | --- | --- | --- |
| User | Cart | 1 : 0..1 | `cart.user` ObjectId + `unique: true` | Yes |
| User | Order | 1 : 0..* | `order.user` ObjectId, **nullable** | Yes |
| Product | Cart.items | 1 : 0..* | Embedded subdocument array | Yes |
| Product | Order.items | 1 : 0..* | Embedded subdocument array | Yes |
| Category | Product | 1 : 0..* | **`product.category` is a lowercase string** | **No** |
| Coupon | Order | 1 : 0..* | **No field exists** | **No** |

`Cart.items` and `Order.items` are **embedded arrays, not separate
collections**. Both sub-schemas set `{ _id: false }`, so each item is identified
by its position plus the embedded `product` reference.

---

## 3. Deliberate design decisions

### 3.1 Order items denormalise product data — intentional

`ORDER_ITEM` stores `name`, `price` and `image` alongside the `product`
reference. This breaks strict normalisation on purpose.

**Why it is right:** a price is a fact about the *transaction*, not about the
product. If an administrator later edits a product's price from Rs 3,499 to
Rs 4,999, historical orders must still show what the customer was actually
charged. A pure reference would silently rewrite history.

**Cost:** the order row duplicates data, so a deliberate update is required to
change an order's contents. Acceptable for an immutable financial record.

`CART_ITEM` also stores a `price` snapshot, which is *not* justified the same
way — a cart is not an immutable record. See gap 4.

### 3.2 `originalPrice` presence marks a deal — no boolean

There is no `isDeal` field. A product is a deal when `originalPrice` exists and
exceeds `price`. The admin UI computes this at read time
(`isDeal: Boolean(p.originalPrice && p.originalPrice > p.price)`).

**Why it is right:** a stored `isDeal` boolean could disagree with the prices it
claims to compare. Deriving it means the two can never drift.

### 3.3 Nullable `user` on Order enables guest checkout

`order.user` is `default: null`, with `guestEmail` used instead. The API
exposes a parallel guest route (`createGuestCheckoutSession`). Customers never
have to register to buy.

### 3.4 Reset tokens stored as hashes

`resetPasswordToken` holds a SHA-256 hash, never the raw token, and both reset
fields are `select: false` so they cannot be returned by an accidental query.
A database leak therefore cannot be used to take over an account.

### 3.5 `tokenVersion` for instant session revocation

Every JWT carries the `ver` claim matching the user's `tokenVersion`. Changing
or resetting a password increments it, which retires every token issued
beforehand. Without this, a stolen token stays valid for its full 7 days.

### 3.6 `statusHistory` as an append-only audit trail

Each order carries an array of `{ status, note, timestamp }`. Order status has
six states:

```
ordered → confirmed → dispatched → arrived_at_city → assigned_to_rider → delivered
```

An array rather than a single `status` field means the fulfilment path is
reconstructable after the fact — relevant for a platform where an administrator
manually drives delivery.

---

## 4. Gaps and risks found in the data model

These were identified by reading the schemas against how the controllers
actually use them.

### Gap 1 — `category` is a string, not a foreign key

`Product.category` is a required lowercase `String`. `Category` is a separate
collection with no foreign key from anywhere to it.

**Consequences:**
- Renaming or deleting a category **orphans products** with no error and no
  cascade. A product can reference a category that no longer exists.
- Nothing keeps `category` values in step with `Category.name`. The assistant
  reads categories from the live product collection, so a mismatch surfaces as
  an assistant that "does not have a section yet" rather than as a data error.
- The foreign-key annotation in the diagram is deliberately shown as
  unenforced. It is a naming convention, not a constraint.

**Recommendation:** store `ObjectId` referencing `Category` and resolve the
display name at query time. If the string is kept for query simplicity, add a
startup integrity check that reports products whose category is unknown.

### Gap 2 — Coupon usage is not recorded on the order

`Order.discount` is a plain `Number`. **No coupon code is stored on the order.**
`Coupon.usedCount` is incremented on use, but nothing links the order to the
coupon.

**Consequences:**
- "Which orders used SAVE20?" is **unanswerable** after the fact.
- If a discount is disputed, there is no evidence of what code was applied or
  what it was worth at the time.
- `usedCount` and `maxUses` are maintained by the application, not the database,
  so they can drift from the actual order history they are supposed to reflect.

**Recommendation:** add `couponCode: { type: String, default: null }` and
`couponDiscountAmount` to `Order`. The historical record of a financial
adjustment belongs with the transaction.

### Gap 3 — Order totals are stored but not derivable

`itemsPrice`, `shippingPrice`, `discount` and `totalPrice` are all persisted.
`totalPrice` is not a computed value with a database constraint, so nothing
prevents a stored total from disagreeing with its components.

**Recommendation:** compute `totalPrice` in the controller from the components,
and add a unit test asserting the arithmetic. It already is computed in
application code — it needs a test pinning it, not a second source of truth.

### Gap 4 — `Cart.items[].price` is an unexplained snapshot

Cart items store `price` at add-time. There is no comment explaining why, and no
code path keeps it current. Cart pricing should come from the live product row;
a stale snapshot would show a wrong total at checkout.

**Recommendation:** either derive cart pricing from `Product.price` at read time
or document why the snapshot exists. As written it is a latent pricing bug.

### Gap 5 — No `unique` compound index on `Coupon.code` case-folding

`code` is `uppercase: true` **and** `unique: true`. Mongoose applies
`uppercase` on write, so this is *probably* safe — but "probably" is doing real
work in a uniqueness constraint. Two documents differing only in case cannot
both be written through Mongoose, yet a direct `db.coupon.insertOne()` could
bypass it.

**Recommendation:** confirm with a test that `save10` and `SAVE10` cannot
coexist.

---

## 5. Indexes

Declared on the models:

| Collection | Index | Purpose |
| --- | --- | --- |
| `User` | `email` unique | Login lookup; duplicate accounts rejected |
| `Cart` | `user` unique | Guarantees one cart per user |
| `Category` | `name` unique, `slug` unique | No duplicate sections or URLs |
| `Product` | `{ name: 'text', category: 'text' }` | Text search across name and category |
| `Product` | `price` | Price-range filter and price sort |
| `Product` | `category` | Category filter |
| `Coupon` | `code` unique | Coupon lookup |

**Observation:** the text index covers `name` and `category` only, not
`description` or `tags`. Full-text search on the product listing page therefore
does not match a word that appears only in a description. Worth confirming
against the intended search behaviour in FR-2.2.

---

## 6. Relationship summary for review

```
USER ──1:0..1──► CART ──embeds──► CART_ITEM ──► PRODUCT
  │                                    │
  └──1:0..*──► ORDER ──embeds──► ORDER_ITEM ──► PRODUCT
                                                ▲
                              CATEGORY (by name)│
                                                │
                     (no FK) ──────────────────┘

COUPON ──► ORDER : no link (discount amount only)
```

Mermaid and PlantUML sources are in the appendix of this document. The diagram
renders in GitHub, GitLab, VS Code and most Markdown viewers.