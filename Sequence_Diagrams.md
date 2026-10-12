# E-Commerce Platform - Sequence Diagrams

## Diagram 1: Guest Browses and Buys (Stripe Checkout)

```mermaid
sequenceDiagram
    autonumber
    actor User as Guest
    participant FE as Frontend (React)
    participant BE as Backend (Express)
    participant DB as MongoDB
    participant Stripe as Stripe Gateway

    User->>FE: Visits home page
    FE->>BE: GET /api/products?category=Shoes&sort=price_asc
    BE->>DB: Find products, filter, sort
    DB-->>BE: Product list
    BE-->>FE: Paginated products JSON
    FE-->>User: Renders product grid

    User->>FE: Clicks product
    FE->>BE: GET /api/products/:id
    BE->>DB: Find product by ID
    DB-->>BE: Product details
    BE-->>FE: Product JSON
    FE-->>User: Shows Product Detail Page

    User->>FE: Clicks "Add to Cart" (qty: 2)
    FE->>FE: Save to localStorage
    FE-->>User: Toast "Item added"

    User->>FE: Clicks "Proceed to Checkout"
    FE-->>User: Shows checkout form

    User->>FE: Fills shipping details, selects Stripe
    FE->>BE: POST /api/payments/create-checkout-session
    BE->>DB: Verify prices & stock
    BE->>Stripe: Create checkout session
    Stripe-->>BE: Session URL + ID
    BE-->>FE: { url, sessionId }
    FE-->>User: Redirects to Stripe

    User->>Stripe: Enters card details, pays
    Stripe->>BE: POST /api/payments/webhook (payment success)
    BE->>DB: Create order, mark as paid
    BE->>DB: Deduct stock
    Stripe-->>User: Redirects to /order/:id/success
    FE-->>User: Order confirmation page
```

---

## Diagram 2: Customer Registers and Manages Profile

```mermaid
sequenceDiagram
    autonumber
    actor User as Guest
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB

    User->>FE: Clicks "Register"
    FE-->>User: Shows registration form

    User->>FE: Enters name, email, password
    FE->>BE: POST /api/auth/register { name, email, password }
    BE->>DB: Check if email exists
    DB-->>BE: null (not found)
    BE->>BE: Hash password (bcrypt, 12 rounds)
    BE->>DB: Create user { name, email, password, role: "user" }
    DB-->>BE: User created
    BE->>BE: Generate JWT (7-day expiry)
    BE-->>FE: Set-Cookie: token (HttpOnly, Secure, SameSite=Strict)
    FE-->>User: Redirect to home, "Welcome" toast

    User->>FE: Clicks "Profile"
    FE->>BE: GET /api/auth/profile (Cookie: token)
    BE->>BE: Verify JWT
    BE->>DB: Find user by ID
    DB-->>BE: User data
    BE-->>FE: { name, email, orders }
    FE-->>User: Shows profile page

    User->>FE: Clicks "Edit Profile", updates name
    FE->>BE: PUT /api/auth/profile { name }
    BE->>DB: Update user name
    DB-->>BE: Updated
    BE-->>FE: { message: "Profile updated" }
    FE-->>User: Toast "Profile updated"

    User->>FE: Clicks "Change Password"
    FE->>BE: PUT /api/auth/change-password { currentPwd, newPwd }
    BE->>DB: Find user, compare current password
    BE->>BE: Hash new password
    BE->>DB: Update password, increment tokenVersion
    DB-->>BE: Updated
    BE-->>FE: { message: "Password changed" }
    FE-->>User: Toast "Password changed, other sessions logged out"
```

---

## Diagram 3: Customer Resets Forgotten Password

```mermaid
sequenceDiagram
    autonumber
    actor User as Customer
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB
    participant Email as Email Service

    User->>FE: Clicks "Forgot Password"
    FE-->>User: Shows email input form

    User->>FE: Enters email, submits
    FE->>BE: POST /api/auth/forgot-password { email }
    BE->>DB: Find user by email
    DB-->>BE: User found

    BE->>BE: Generate reset token (SHA-256 hash)
    BE->>DB: Save { resetPasswordToken, resetPasswordExpires: now+1hr }
    BE->>Email: Send reset link with token
    Email-->>User: Email with reset link

    BE-->>FE: { message: "If account exists, reset link sent" }
    FE-->>User: Generic success message

    User->>FE: Clicks link in email (/reset-password/:token)
    FE-->>User: Shows new password form

    User->>FE: Enters new password, confirms
    FE->>BE: POST /api/auth/reset-password/:token { password }
    BE->>DB: Find user by resetPasswordToken
    DB-->>BE: User found
    BE->>BE: Check token not expired
    BE->>BE: Hash new password (bcrypt)
    BE->>DB: Update password, clear resetToken
    DB-->>BE: Updated
    BE-->>FE: { message: "Password reset successful" }
    FE-->>User: Redirect to login, "Password reset" toast
```

---

## Diagram 4: Customer Uses AI Shopping Assistant

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant FE as Frontend
    participant BE as Backend
    participant NLP as NLP Engine
    participant DB as MongoDB

    User->>FE: Clicks AI chat button
    FE-->>User: Opens chat window

    User->>FE: Types "Show me running shoes under 5000"
    FE->>BE: POST /api/ai/chat { message: "Show me running shoes under 5000" }
    BE->>NLP: Process query

    NLP->>NLP: Stage 1 - Understand
    Note over NLP: Intent: browse_products<br/>Entities: { category: "shoes", max_price: 5000 }

    NLP->>NLP: Stage 2 - Retrieve
    NLP->>DB: Find products where category="Shoes" AND price <= 5000
    DB-->>NLP: Matching products

    NLP->>NLP: Stage 3 - BM25 Rank
    Note over NLP: Field weights:<br/>name > category > tags > description

    NLP->>NLP: Stage 4 - Respond
    NLP-->>BE: Top 5 products with images, prices
    BE-->>FE: { products, message }
    FE-->>User: Displays product cards with "Add to Cart"

    User->>FE: Types "What's the cheapest laptop?"
    FE->>BE: POST /api/ai/chat { message: "What's the cheapest laptop?" }
    BE->>NLP: Process query
    NLP->>NLP: Intent: browse_products, sort: price_asc
    NLP->>DB: Find products, sort by price ascending
    DB-->>NLP: Cheapest laptop
    NLP-->>BE: Top result
    BE-->>FE: { products }
    FE-->>User: Shows cheapest laptop
```

---

## Diagram 5: Customer Tracks an Order

```mermaid
sequenceDiagram
    autonumber
    actor User as Customer
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB

    User->>FE: Logs in
    FE->>BE: POST /api/auth/login { email, password }
    BE->>DB: Find user, compare password
    DB-->>BE: User found
    BE->>BE: Generate JWT
    BE-->>FE: Set-Cookie: token
    FE-->>User: Redirect to home

    User->>FE: Navigates to "My Orders"
    FE->>BE: GET /api/orders/mine (Cookie: token)
    BE->>BE: Verify JWT
    BE->>DB: Find orders where user = userId
    DB-->>BE: Order list
    BE-->>FE: Orders JSON
    FE-->>User: Shows order list with status badges

    User->>FE: Clicks on an order
    FE->>BE: GET /api/orders/:id (Cookie: token)
    BE->>DB: Find order by ID
    DB-->>BE: Order with statusHistory
    BE-->>FE: Order details JSON
    FE-->>User: Shows Order Detail Page

    Note over FE: Renders step tracker:<br/>Ordered > Confirmed > Dispatched (current)<br/>> Arrived at City > Assigned to Rider > Delivered

    User->>FE: Refreshes page
    FE->>BE: GET /api/orders/:id
    BE->>DB: Find order by ID
    DB-->>BE: Updated order (status: arrived_at_city)
    BE-->>FE: Updated order JSON
    FE-->>User: Step tracker updates to "Arrived at City"
```

---

## Diagram 6: Administrator Adds a New Product

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrator
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB
    participant Storage as File Storage

    Admin->>FE: Logs in as admin
    FE->>BE: POST /api/auth/login { email, password }
    BE->>DB: Find user, verify role="admin"
    DB-->>BE: Admin user
    BE-->>FE: Set-Cookie: token
    FE-->>Admin: Redirect to /admin

    Admin->>FE: Navigates to /admin/products
    FE->>BE: GET /api/products (Cookie: token)
    BE->>DB: Find all products (paginated)
    DB-->>BE: Product list
    BE-->>FE: Products JSON
    FE-->>Admin: Shows product table

    Admin->>FE: Clicks "Add Product"
    FE-->>Admin: Shows product form

    Admin->>FE: Fills: name, price, category, stock, description, tags
    Admin->>FE: Clicks "Upload Images", selects 3 images
    FE->>BE: POST /api/upload (multipart: images)
    BE->>BE: Validate file type + size (5MB max)
    BE->>Storage: Save images
    Storage-->>BE: Image URLs
    BE-->>FE: { urls: [...] }
    FE-->>Admin: Shows image previews

    Admin->>FE: Clicks "Create Product"
    FE->>BE: POST /api/products { name, price, category, stock, images, tags }
    BE->>BE: Verify JWT + role="admin"
    BE->>DB: Create product document
    DB-->>BE: Product created
    BE-->>FE: { message: "Product created", product }
    FE-->>Admin: Toast "Product created", appears in list
```

---

## Diagram 7: Administrator Processes an Order

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrator
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB

    Admin->>FE: Navigates to /admin/orders
    FE->>BE: GET /api/orders (Cookie: token)
    BE->>BE: Verify JWT + role="admin"
    BE->>DB: Find all orders
    DB-->>BE: Order list
    BE-->>FE: Orders JSON
    FE-->>Admin: Shows orders table with status filters

    Admin->>FE: Clicks on order (status: pending)
    FE->>BE: GET /api/orders/:id
    BE->>DB: Find order by ID
    DB-->>BE: Order details
    BE-->>FE: Order JSON
    FE-->>Admin: Shows order detail (items, customer, address)

    Admin->>FE: Clicks "Confirm Order"
    FE->>BE: PUT /api/orders/:id/status { status: "confirmed" }
    BE->>DB: Update order status
    BE->>DB: Deduct stock for each product
    DB-->>BE: Updated
    BE-->>FE: { message: "Order confirmed" }
    FE-->>Admin: Status badge changes to "Confirmed"

    Admin->>FE: Later updates status to "dispatched"
    FE->>BE: PUT /api/orders/:id/status { status: "dispatched" }
    BE->>DB: Update status + add to statusHistory
    DB-->>BE: Updated
    BE-->>FE: { message: "Status updated" }
    FE-->>Admin: Status badge changes to "Dispatched"

    Admin->>FE: Updates status to "arrived_at_city"
    FE->>BE: PUT /api/orders/:id/status { status: "arrived_at_city" }
    BE->>DB: Update status
    DB-->>BE: Updated
    BE-->>FE: { message: "Status updated" }
    FE-->>Admin: Status badge changes

    Admin->>FE: Updates status to "assigned_to_rider"
    FE->>BE: PUT /api/orders/:id/status { status: "assigned_to_rider" }
    BE->>DB: Update status
    DB-->>BE: Updated
    BE-->>FE: { message: "Status updated" }
    FE-->>Admin: Status badge changes

    Admin->>FE: Updates status to "delivered"
    FE->>BE: PUT /api/orders/:id/status { status: "delivered" }
    BE->>DB: Update status, set isDelivered=true, deliveredAt=now
    DB-->>BE: Updated
    BE-->>FE: { message: "Order delivered" }
    FE-->>Admin: Status badge changes to "Delivered"
```

---

## Diagram 8: Customer Applies Coupon at Checkout

```mermaid
sequenceDiagram
    autonumber
    actor User as Customer
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB

    User->>FE: Navigates to Cart page
    FE->>BE: GET /api/cart (Cookie: token)
    BE->>DB: Find cart by userId, populate items
    DB-->>BE: Cart with items
    BE-->>FE: Cart JSON
    FE-->>User: Shows items, subtotal: 5000 PKR

    User->>FE: Enters coupon "SUMMER25", clicks "Apply"
    FE->>BE: POST /api/coupons/validate { code: "SUMMER25", cartTotal: 5000 }
    BE->>DB: Find coupon by code
    DB-->>BE: Coupon { discountType: "percentage", discountAmount: 25, minOrderValue: 2000, ... }

    BE->>BE: Validate: cartTotal >= minOrderValue (5000 >= 2000)
    BE->>BE: Validate: not expired
    BE->>BE: Validate: usedCount < maxUses
    BE->>BE: Validate: isActive
    BE->>BE: Calculate discount: 5000 * 25% = 1250 PKR

    BE-->>FE: { valid: true, discount: 1250, newTotal: 3750 }
    FE-->>User: Shows discount line, new total: 3750 PKR

    User->>FE: Clicks "Proceed to Checkout"
    FE->>BE: POST /api/orders { items, shippingAddress, couponCode: "SUMMER25" }
    BE->>DB: Verify prices server-side
    BE->>DB: Recalculate total with coupon
    BE->>DB: Create order { totalPrice: 3750, discount: 1250 }
    BE->>DB: Increment coupon usedCount
    DB-->>BE: Order created
    BE-->>FE: { orderId, totalPrice: 3750 }
    FE-->>User: Redirect to payment page
```

---

## Diagram 9: Guest Checks Out with JazzCash

```mermaid
sequenceDiagram
    autonumber
    actor User as Guest
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB
    participant JazzCash as JazzCash Gateway

    User->>FE: Has 3 items in cart (total: 8,500 PKR)
    User->>FE: Clicks "Proceed to Checkout"
    FE-->>User: Shows checkout form

    User->>FE: Fills shipping details + guest email
    User->>FE: Selects "JazzCash", clicks "Pay with JazzCash"
    FE->>BE: POST /api/payments/jazzcash/initiate { orderId, amount: 8500, email }
    BE->>DB: Verify order exists, recalculate total
    BE->>BE: Generate JazzCash payment request
    BE->>JazzCash: POST payment request { merchantId, amount, orderId, returnUrl }
    JazzCash-->>BE: { paymentUrl, transactionRef }
    BE-->>FE: { paymentUrl }
    FE-->>User: Redirects to JazzCash payment page

    User->>JazzCash: Enters wallet details, confirms payment
    JazzCash->>JazzCash: Process payment
    JazzCash->>BE: POST /api/payments/jazzcash/callback { transactionRef, status: "success" }
    BE->>BE: Verify callback signature
    BE->>DB: Mark order as paid (isPaid=true, paidAt=now)
    BE->>DB: Deduct stock
    DB-->>BE: Updated
    BE-->>JazzCash: { status: "OK" }
    JazzCash-->>User: Redirect to /order/:id/success
    FE-->>User: Order confirmation page
```

---

## Diagram 10: AI Assistant Corrects Typos

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant FE as Frontend
    participant BE as Backend
    participant NLP as NLP Engine
    participant DB as MongoDB

    User->>FE: Opens AI chat
    User->>FE: Types "show me snikers under 3000"
    FE->>BE: POST /api/ai/chat { message: "show me snikers under 3000" }
    BE->>NLP: Process query

    NLP->>NLP: Stage 1 - Understand
    Note over NLP: Intent: browse_products<br/>Entities: { category: "snikers", max_price: 3000 }

    NLP->>NLP: Stage 2 - Retrieve
    NLP->>DB: Find products where category="snikers"
    DB-->>NLP: No results (category not found)

    NLP->>NLP: Stage 3 - Correct (Fuzzy Match)
    NLP->>DB: Get all category names + product names
    DB-->>NLP: ["Shoes", "Sneakers", "Electronics", ...]
    NLP->>NLP: Calculate edit distance: "snikers" vs "sneakers" = 2
    NLP->>NLP: Best match: "sneakers" (threshold <= 2)

    NLP->>NLP: Stage 2 - Retrieve (retry)
    NLP->>DB: Find products where category="Shoes" AND price <= 3000
    DB-->>NLP: Matching products

    NLP->>NLP: Stage 4 - BM25 Rank
    Note over NLP: Rank by relevance:<br/>name > category > tags > description

    NLP->>NLP: Stage 5 - Respond
    NLP-->>BE: { products, didYouMean: "sneakers" }
    BE-->>FE: { products, message: "Did you mean 'sneakers'?" }
    FE-->>User: Shows "Did you mean 'sneakers'?" + product cards

    User->>FE: Clicks on a product
    FE->>BE: GET /api/products/:id
    BE->>DB: Find product by ID
    DB-->>BE: Product details
    BE-->>FE: Product JSON
    FE-->>User: Shows Product Detail Page
```

---

## Summary

| # | Scenario | Participants |
|---|----------|-------------|
| 1 | Guest buys with Stripe | User, FE, BE, DB, Stripe |
| 2 | Register & profile | User, FE, BE, DB |
| 3 | Password reset | User, FE, BE, DB, Email |
| 4 | AI assistant search | User, FE, BE, NLP, DB |
| 5 | Order tracking | User, FE, BE, DB |
| 6 | Admin adds product | Admin, FE, BE, DB, Storage |
| 7 | Admin processes order | Admin, FE, BE, DB |
| 8 | Apply coupon | User, FE, BE, DB |
| 9 | JazzCash checkout | User, FE, BE, DB, JazzCash |
| 10 | AI typo correction | User, FE, BE, NLP, DB |
