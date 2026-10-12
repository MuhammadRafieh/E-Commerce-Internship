# Software Requirements Specification (SRS)

## E-Commerce Platform

**Version:** 2.0
**Date:** September 29, 2026
**Author:** Muhammad Rafieh
**License:** MIT

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [Functional Requirements](#3-functional-requirements)
4. [Non-Functional Requirements](#4-non-functional-requirements)
5. [Data Models](#5-data-models)
6. [API Specifications](#6-api-specifications)
7. [User Interfaces](#7-user-interfaces)
8. [Security Requirements](#8-security-requirements)
9. [Deployment Architecture](#9-deployment-architecture)
10. [Appendices](#10-appendices)

---

## 1. Introduction

### 1.1 Purpose

This Software Requirements Specification (SRS) document provides a complete description of the E-Commerce Platform. It is intended for stakeholders, developers, testers, and project managers involved in the design, implementation, and maintenance of the system.

### 1.2 Scope

The E-Commerce Platform is a full-stack web application that enables customers to browse products, manage a shopping cart, place orders, and track deliveries. It provides administrators with tools for product management, order fulfilment, sales analytics, and category/coupon management. A unique local NLP-based AI shopping assistant helps customers discover products through natural language queries.

### 1.3 Definitions and Acronyms

| Term | Definition |
|------|-----------|
| **SRS** | Software Requirements Specification |
| **PLP** | Product Listing Page |
| **PDP** | Product Detail Page |
| **AOV** | Average Order Value |
| **BM25** | Best Match 25 — a ranking function used by the NLP engine |
| **JWT** | JSON Web Token |
| **RBAC** | Role-Based Access Control |
| **SPA** | Single Page Application |
| **NLP** | Natural Language Processing |
| **PII** | Personally Identifiable Information |

### 1.4 References

- IEEE Std 830-1998 — Recommended Practice for Software Requirements Specifications
- ISO/IEC/IEEE 29148:2018 — Systems and software engineering — Requirements engineering
- Project README.md
- Project SRD.md (Software Design Document)
- OWASP Top 10 (2021)

---

## 2. Overall Description

### 2.1 Product Perspective

The E-Commerce Platform is a self-contained full-stack application deployed as a monorepo. It consists of three deployable units:

1. **Frontend SPA** — React single-page application served as static files
2. **Backend API** — Express.js REST API running as a serverless function
3. **NLP Engine** — Local natural language processing module embedded in the backend

External dependencies include MongoDB Atlas (database), Upstash Redis (distributed rate limiting), Stripe and JazzCash (payment processing), and Nodemailer-compatible SMTP (email delivery).

### 2.2 User Classes

| Class | Description | Access Level |
|-------|-------------|-------------|
| **Guest** | Unauthenticated visitor | Browse products, use cart, checkout as guest |
| **Customer** | Registered user | All guest features + order history, profile management, saved cart |
| **Administrator** | Staff member with admin role | Full product/order/category/coupon management, sales analytics |

### 2.3 Operating Environment

| Component | Requirement |
|-----------|------------|
| **Frontend** | Modern browser (Chrome 90+, Firefox 90+, Safari 15+, Edge 90+) |
| **Backend** | Node.js 18+ runtime |
| **Database** | MongoDB 5.0+ (Atlas or self-hosted) |
| **Cache** | Redis 6.0+ (Upstash for serverless) |
| **Deployment** | Vercel (serverless) or any Node.js-capable host |

### 2.4 Design Constraints

1. **ESM Modules Only** — All JavaScript uses ECMAScript modules (`"type": "module"`). No CommonJS.
2. **No External AI APIs** — The shopping assistant must operate entirely locally with no external language model calls.
3. **Serverless-First** — Backend must function as a Vercel serverless function with stateless request handling.
4. **PKR Currency** — All pricing is in Pakistani Rupees (PKR).
5. **Single Origin** — CORS restricted to a single configured origin.

### 2.5 Assumptions and Dependencies

**Assumptions:**
- Users have a modern browser with JavaScript enabled
- Internet connectivity is available during use
- Product catalogue is managed by administrators through the admin panel

**Dependencies:**
- MongoDB Atlas cluster must be reachable
- Stripe and JazzCash merchant accounts must be configured
- SMTP server credentials must be available for password reset emails
- Upstash Redis instance must be provisioned for distributed rate limiting

---

## 3. Functional Requirements

### 3.1 Customer-Facing Features

#### FR-1: Home Page

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1.1 | The system SHALL display a hero banner with a call-to-action | High |
| FR-1.2 | The system SHALL display a grid of product categories | High |
| FR-1.3 | The system SHALL display featured products | High |
| FR-1.4 | The system SHALL display an animated Product Wheel carousel | Medium |
| FR-1.5 | The system SHALL navigate to the shop page when a category is clicked | High |

#### FR-2: Product Listing Page (PLP)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-2.1 | The system SHALL display a paginated list of products | High |
| FR-2.2 | The system SHALL support full-text search across product name, description, category, and tags | High |
| FR-2.3 | The system SHALL filter products by category | High |
| FR-2.4 | The system SHALL filter products by price range | High |
| FR-2.5 | The system SHALL filter products by discount/deals | Medium |
| FR-2.6 | The system SHALL sort products by price (ascending/descending), newest, and rating | High |
| FR-2.7 | The system SHALL toggle between grid and list view layouts | Medium |
| FR-2.8 | The system SHALL display a mobile filter drawer on small screens | Medium |
| FR-2.9 | The system SHALL support pagination with configurable page size | High |

#### FR-3: Product Detail Page (PDP)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-3.1 | The system SHALL display a product image gallery with multiple images | High |
| FR-3.2 | The system SHALL display product name, description, price, and discount | High |
| FR-3.3 | The system SHALL display stock availability status | High |
| FR-3.4 | The system SHALL provide a quantity selector (1 to stock limit) | High |
| FR-3.5 | The system SHALL allow adding the product to the shopping cart | High |
| FR-3.6 | The system SHALL allow adding the product to the wishlist | Medium |
| FR-3.7 | The system SHALL display related products from the same category | Medium |

#### FR-4: Shopping Cart

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-4.1 | The system SHALL persist cart data in localStorage with versioning | High |
| FR-4.2 | The system SHALL allow adjusting item quantity (increment/decrement) | High |
| FR-4.3 | The system SHALL allow removing items from the cart | High |
| FR-4.4 | The system SHALL display a price summary (subtotal, discount, total) | High |
| FR-4.5 | The system SHALL support coupon code application with validation | High |
| FR-4.6 | The system SHALL support guest cart (no login required) | High |
| FR-4.7 | The system SHALL display a free shipping progress indicator | Low |

#### FR-5: Checkout

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-5.1 | The system SHALL collect shipping address information (name, phone, address, city, postal code, country) | High |
| FR-5.2 | The system SHALL support guest checkout without registration | High |
| FR-5.3 | The system SHALL redirect to Stripe Checkout for payment (PKR) | High |
| FR-5.4 | The system SHALL support JazzCash as an alternative payment method | High |
| FR-5.5 | The system SHALL verify payment session before order confirmation | High |
| FR-5.6 | The system SHALL display an order confirmation page after successful payment | High |

#### FR-6: Authentication

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-6.1 | The system SHALL allow user registration with name, email, and password | High |
| FR-6.2 | The system SHALL allow user login with email and password | High |
| FR-6.3 | The system SHALL store JWT in an HttpOnly, Secure, SameSite=Strict cookie | High |
| FR-6.4 | The system SHALL enforce a 7-day token expiry | High |
| FR-6.5 | The system SHALL support logout (token invalidation) | High |
| FR-6.6 | The system SHALL provide profile view and update (name, email) | Medium |
| FR-6.7 | The system SHALL support password change (requires current password) | Medium |
| FR-6.8 | The system SHALL invalidate all sessions on password change (tokenVersion increment) | High |
| FR-6.9 | The system SHALL protect routes requiring authentication | High |
| FR-6.10 | The system SHALL implement forgot-password with email reset link | Medium |
| FR-6.11 | The system SHALL expire reset tokens after 1 hour and enforce single-use | High |
| FR-6.12 | The system SHALL return a generic response on forgot-password to prevent email enumeration | High |

#### FR-7: Order Tracking

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-7.1 | The system SHALL display a visual step tracker with stages: Ordered → Confirmed → Dispatched → Arrived at City → Assigned to Rider → Delivered | High |
| FR-7.2 | The system SHALL display order details (items, totals, shipping address) | High |
| FR-7.3 | The system SHALL display order status history with timestamps | Medium |
| FR-7.4 | The system SHALL allow customers to view their order history | High |

#### FR-8: Wishlist

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-8.1 | The system SHALL allow toggling a product on/off the wishlist | Medium |
| FR-8.2 | The system SHALL persist wishlist data in localStorage | Medium |
| FR-8.3 | The system SHALL display a wishlist page with saved products | Medium |

#### FR-9: AI Shopping Assistant

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-9.1 | The system SHALL process natural language queries locally without external API calls | High |
| FR-9.2 | The system SHALL extract intent and entities from user queries | High |
| FR-9.3 | The system SHALL filter and rank products using BM25 with field weighting (name > category > tags > description) | High |
| FR-9.4 | The system SHALL perform fuzzy matching for typo correction against catalogue vocabulary | Medium |
| FR-9.5 | The system SHALL understand category queries with synonyms (e.g., "sneakers" → "Shoes") | High |
| FR-9.6 | The system SHALL understand price range queries (e.g., "under 5000", "between 1000 and 3000") | High |
| FR-9.7 | The system SHALL understand deal/discount queries (e.g., "show discounted items") | Medium |
| FR-9.8 | The system SHALL understand attribute queries (color, material, brand) | Medium |
| FR-9.9 | The system SHALL understand sorting requests (e.g., "cheapest first", "top rated") | Medium |
| FR-9.10 | The system SHALL understand gift-framing queries (e.g., "gift for my father") | Low |
| FR-9.11 | The system SHALL return only products that exist in the database (no hallucination) | High |
| FR-9.12 | The system SHALL provide a health check endpoint | Medium |

---

### 3.2 Admin Panel Features

#### FR-10: Admin Dashboard

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-10.1 | The system SHALL restrict admin panel access to users with the "admin" role | High |
| FR-10.2 | The system SHALL display 4 KPI cards: Total Revenue, Total Orders, Average Order Value, Items Sold | High |
| FR-10.3 | The system SHALL display period-over-period growth percentages on KPI cards | Medium |
| FR-10.4 | The system SHALL display a revenue trend AreaChart | High |
| FR-10.5 | The system SHALL display a category distribution PieChart | Medium |
| FR-10.6 | The system SHALL display a top 5 products leaderboard | Medium |
| FR-10.7 | The system SHALL display a recent orders table | Medium |

#### FR-11: Product Management (Admin)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-11.1 | The system SHALL allow creating a new product with name, price, description, category, stock, images, tags, and original price | High |
| FR-11.2 | The system SHALL allow editing all product fields | High |
| FR-11.3 | The system SHALL allow deleting a product | High |
| FR-11.4 | The system SHALL support multi-image upload (up to 5MB per image) | High |
| FR-11.5 | The system SHALL validate image file type (extension + MIME type) | High |
| FR-11.6 | The system SHALL support product search and pagination in the admin list | Medium |
| FR-11.7 | The system SHALL allow editing product stock quantity directly | High |

#### FR-12: Order Management (Admin)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-12.1 | The system SHALL display all orders with filtering by status | High |
| FR-12.2 | The system SHALL allow updating order status (pending, confirmed, dispatched, arrived_at_city, assigned_to_rider, delivered, cancelled) | High |
| FR-12.3 | The system SHALL allow marking an order as paid | High |
| FR-12.4 | The system SHALL deduct product stock when an order is confirmed | High |
| FR-12.5 | The system SHALL display order details including customer info, items, and payment status | High |

#### FR-13: Category Management (Admin)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-13.1 | The system SHALL allow creating categories with name, slug, and image | High |
| FR-13.2 | The system SHALL allow editing category details | High |
| FR-13.3 | The system SHALL allow deleting categories | High |
| FR-13.4 | The system SHALL enforce unique category names and slugs | High |

#### FR-14: Coupon Management (Admin)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-14.1 | The system SHALL allow creating coupons with code, discount type (percentage/flat), discount amount, minimum order value, max uses, and expiry date | High |
| FR-14.2 | The system SHALL allow editing coupon details | High |
| FR-14.3 | The system SHALL allow deleting coupons | High |
| FR-14.4 | The system SHALL enforce unique coupon codes | High |
| FR-14.5 | The system SHALL validate coupon applicability (min order value, expiry, usage limit, active status) | High |

---

## 4. Non-Functional Requirements

### 4.1 Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-1 | Frontend initial page load | < 3 seconds on 4G |
| NFR-2 | API response time (p95) | < 500ms |
| NFR-3 | Database query time (p95) | < 100ms |
| NFR-4 | NLP query processing time | < 200ms |
| NFR-5 | Concurrent users supported | 100+ |
| NFR-6 | Frontend bundle size | < 500KB gzipped (initial) |

### 4.2 Availability

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-7 | System uptime | 99.5% |
| NFR-8 | Rate limiting | Auth: 10 req/15min, General: 100 req/15min, Checkout: 20 req/hr, Password reset: 5 req/hr |
| NFR-9 | Rate limiter failure mode | Fail-open (allow requests if Redis unavailable) |

### 4.3 Security

| ID | Requirement | Priority |
|----|-------------|----------|
| NFR-10 | Password hashing | bcrypt with 12 salt rounds |
| NFR-11 | JWT storage | HttpOnly, Secure, SameSite=Strict cookie |
| NFR-12 | JWT expiry | 7 days |
| NFR-13 | Session invalidation | tokenVersion increment on password change |
| NFR-14 | Reset token hashing | SHA-256, single-use, 1-hour expiry |
| NFR-15 | CORS | Single origin, credentials enabled |
| NFR-16 | Input validation | All user inputs validated server-side |
| NFR-17 | File upload validation | Extension + MIME type check, 5MB max |
| NFR-18 | Production JWT_SECRET | Server refuses to boot without it |
| NFR-19 | Error responses | Generic messages in production (no stack traces) |
| NFR-20 | Email enumeration prevention | Generic response on forgot-password |

### 4.4 Usability

| ID | Requirement | Priority |
|----|-------------|----------|
| NFR-21 | Responsive design | Mobile, tablet, desktop |
| NFR-22 | Browser support | Chrome 90+, Firefox 90+, Safari 15+, Edge 90+ |
| NFR-23 | Accessibility | WCAG 2.1 AA compliance |
| NFR-24 | Animations | Framer Motion for smooth transitions |
| NFR-25 | Toast notifications | react-hot-toast for user feedback |

### 4.5 Maintainability

| ID | Requirement | Priority |
|----|-------------|----------|
| NFR-26 | Code style | ESLint + Prettier |
| NFR-27 | Module system | ESM throughout |
| NFR-28 | Testing | Node built-in runner (node:test) |
| NFR-29 | Test coverage | 121+ tests |
| NFR-30 | Documentation | README, SRS, SRD |

### 4.6 Scalability

| ID | Requirement | Priority |
|----|-------------|----------|
| NFR-31 | Serverless deployment | Vercel functions (256MB, 30s max) |
| NFR-32 | Database | MongoDB Atlas (horizontal scaling) |
| NFR-33 | Caching | Redis for product cache and rate limiting |
| NFR-34 | Code splitting | React.lazy for all routes |

---

## 5. Data Models

### 5.1 User

| Field | Type | Constraints |
|-------|------|-------------|
| name | String | Required |
| email | String | Required, Unique, Lowercase |
| password | String | Required, Min 6 chars, bcrypt hashed |
| role | String | Enum: ["user", "admin"], Default: "user" |
| tokenVersion | Number | Default: 0 |
| resetPasswordToken | String | SHA-256 hashed, nullable |
| resetPasswordExpires | Date | Nullable |
| createdAt | Date | Auto-generated |
| updatedAt | Date | Auto-generated |

### 5.2 Product

| Field | Type | Constraints |
|-------|------|-------------|
| name | String | Required |
| price | Number | Required, Min 0 |
| description | String | Required |
| category | ObjectId | Ref: Category, Required |
| stock | Number | Required, Min 0, Default: 0 |
| image | String | Required (primary image URL) |
| images | [String] | Array of image URLs |
| originalPrice | Number | Nullable (for discount display) |
| rating | Number | Default: 0, Min: 0, Max: 5 |
| numReviews | Number | Default: 0 |
| tags | [String] | Array of searchable tags |
| createdAt | Date | Auto-generated |
| updatedAt | Date | Auto-generated |

### 5.3 Order

| Field | Type | Constraints |
|-------|------|-------------|
| user | ObjectId | Ref: User, nullable (guest orders) |
| guestEmail | String | Nullable (for guest checkout) |
| items | [OrderItem] | Required |
| shippingAddress | Object | { fullName, phone, address, city, postalCode, country } |
| paymentMethod | String | Enum: ["stripe", "jazzcash"] |
| itemsPrice | Number | Computed |
| shippingPrice | Number | Computed |
| discount | Number | Default: 0 |
| totalPrice | Number | Computed |
| isPaid | Boolean | Default: false |
| paidAt | Date | Nullable |
| isDelivered | Boolean | Default: false |
| deliveredAt | Date | Nullable |
| status | String | Enum: ["pending", "confirmed", "dispatched", "arrived_at_city", "assigned_to_rider", "delivered", "cancelled"] |
| statusHistory | [Object] | [{ status, timestamp }] |
| createdAt | Date | Auto-generated |
| updatedAt | Date | Auto-generated |

**OrderItem sub-document:**

| Field | Type | Constraints |
|-------|------|-------------|
| product | ObjectId | Ref: Product |
| name | String | Snapshot at purchase time |
| image | String | Snapshot at purchase time |
| price | Number | Snapshot at purchase time |
| qty | Number | Min: 1 |

### 5.4 Cart

| Field | Type | Constraints |
|-------|------|-------------|
| user | ObjectId | Ref: User, Unique |
| items | [CartItem] | Array |
| createdAt | Date | Auto-generated |
| updatedAt | Date | Auto-generated |

**CartItem sub-document:**

| Field | Type | Constraints |
|-------|------|-------------|
| product | ObjectId | Ref: Product |
| qty | Number | Min: 1 |

### 5.5 Category

| Field | Type | Constraints |
|-------|------|-------------|
| name | String | Required, Unique |
| slug | String | Required, Unique |
| image | String | Required |
| createdAt | Date | Auto-generated |
| updatedAt | Date | Auto-generated |

### 5.6 Coupon

| Field | Type | Constraints |
|-------|------|-------------|
| code | String | Required, Unique, Uppercase |
| discountType | String | Enum: ["percentage", "flat"] |
| discountAmount | Number | Required, Min: 0 |
| minOrderValue | Number | Default: 0 |
| maxUses | Number | Default: Infinity |
| usedCount | Number | Default: 0 |
| expiresAt | Date | Required |
| isActive | Boolean | Default: true |
| createdAt | Date | Auto-generated |
| updatedAt | Date | Auto-generated |

---

## 6. API Specifications

All endpoints are prefixed with `/api`.

### 6.1 Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login user |
| POST | `/auth/logout` | Yes | Logout user |
| GET | `/auth/profile` | Yes | Get user profile |
| PUT | `/auth/profile` | Yes | Update user profile |
| PUT | `/auth/change-password` | Yes | Change password |
| POST | `/auth/forgot-password` | No | Request password reset email |
| POST | `/auth/reset-password/:token` | No | Reset password with token |

### 6.2 Products

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/products` | No | List products (paginated, filterable) |
| GET | `/products/:id` | No | Get single product |
| GET | `/products/:id/recommendations` | No | Get related products |
| POST | `/products` | Admin | Create product |
| PUT | `/products/:id` | Admin | Update product |
| DELETE | `/products/:id` | Admin | Delete product |

**Query Parameters for GET /products:**
- `page` (number, default: 1)
- `limit` (number, default: 12)
- `search` (string)
- `category` (ObjectId)
- `minPrice` (number)
- `maxPrice` (number)
- `deals` (boolean)
- `sort` (string: "price_asc", "price_desc", "newest", "rating")

### 6.3 Categories

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/categories` | No | List all categories |
| POST | `/categories` | Admin | Create category |
| PUT | `/categories/:id` | Admin | Update category |
| DELETE | `/categories/:id` | Admin | Delete category |

### 6.4 Cart

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/cart` | Yes | Get user cart |
| POST | `/cart/add` | Yes | Add item to cart |
| DELETE | `/cart/:productId` | Yes | Remove item from cart |
| POST | `/cart/validate-coupon` | No | Validate coupon code |

### 6.5 Orders

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/orders` | Yes | Create order (authenticated) |
| POST | `/orders/guest` | No | Create order (guest) |
| GET | `/orders/mine` | Yes | Get user's orders |
| GET | `/orders/:id` | Yes | Get order by ID |
| GET | `/orders` | Admin | Get all orders |
| PUT | `/orders/:id/paid` | Admin | Mark order as paid |
| PUT | `/orders/:id/status` | Admin | Update order status |

### 6.6 Payments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/payments/create-checkout-session` | Yes | Create Stripe checkout session |
| POST | `/payments/create-guest-checkout-session` | No | Create Stripe session (guest) |
| GET | `/payments/verify-session/:sessionId` | Yes | Verify Stripe payment |
| POST | `/payments/webhook` | No | Stripe webhook handler |
| POST | `/payments/jazzcash/initiate` | Yes | Initiate JazzCash payment |
| POST | `/payments/jazzcash/callback` | No | JazzCash payment callback |

### 6.7 AI Assistant

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/ai/chat` | No | Process natural language query |
| GET | `/ai/health` | No | AI engine health check |

### 6.8 Admin

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/sales-analytics` | Admin | Get sales dashboard data |

### 6.9 Coupons

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/coupons/validate` | No | Validate coupon code |
| POST | `/coupons/apply` | No | Apply coupon to cart total |
| GET | `/coupons` | Admin | List all coupons |
| POST | `/coupons` | Admin | Create coupon |
| PUT | `/coupons/:id` | Admin | Update coupon |
| DELETE | `/coupons/:id` | Admin | Delete coupon |

### 6.10 Upload

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/upload` | Admin | Upload product image(s) |

---

## 7. User Interfaces

### 7.1 Frontend Pages

| Page | Route | Auth | Description |
|------|-------|------|-------------|
| Home | `/` | No | Hero, categories, featured products, Product Wheel |
| Shop | `/shop` | No | Product listing with filters |
| Product Detail | `/product/:id` | No | Product details, gallery, add to cart |
| Cart | `/cart` | No | Cart items, summary, coupon |
| Checkout | `/checkout` | No | Shipping form, payment |
| Order Confirmation | `/order/:id/success` | No | Success page after payment |
| Login | `/login` | No | User login form |
| Register | `/register` | No | User registration form |
| Forgot Password | `/forgot-password` | No | Request reset link |
| Reset Password | `/reset-password/:token` | No | Set new password |
| Profile | `/profile` | Yes | User profile management |
| Orders | `/orders` | Yes | Order history |
| Order Detail | `/orders/:id` | Yes | Order tracking with step tracker |
| Wishlist | `/wishlist` | No | Saved products |
| Admin Dashboard | `/admin` | Admin | Sales analytics |
| Admin Products | `/admin/products` | Admin | Product CRUD |
| Admin Orders | `/admin/orders` | Admin | Order management |
| Admin Categories | `/admin/categories` | Admin | Category CRUD |
| Admin Coupons | `/admin/coupons` | Admin | Coupon CRUD |

### 7.2 Design System

| Element | Specification |
|---------|--------------|
| **Primary Color** | Green (custom Tailwind palette) |
| **Dark Palette** | "Night" theme colors |
| **Font (Body)** | Inter |
| **Font (Display)** | Playfair Display |
| **CSS Framework** | TailwindCSS 3 |
| **Animation** | Framer Motion 12 |
| **Icons** | React Icons |
| **Charts** | Recharts 3 |

---

## 8. Security Requirements

### 8.1 Authentication & Authorization

1. **Password Storage:** bcrypt with 12 salt rounds
2. **Token Storage:** JWT in HttpOnly, Secure, SameSite=Strict cookie
3. **Token Expiry:** 7 days
4. **Session Invalidation:** tokenVersion field incremented on password change
5. **Role-Based Access:** Middleware checks `user.role === "admin"` for admin routes
6. **Protected Routes:** Frontend redirects unauthenticated users to login

### 8.2 Input Validation

1. All API inputs validated server-side
2. File upload: extension + MIME type whitelist, 5MB max
3. NoSQL injection prevention: type-check all query parameters
4. Mass assignment prevention: explicit field whitelisting on updates

### 8.3 Rate Limiting

| Endpoint Group | Limit | Window |
|---------------|-------|--------|
| Auth (login/register) | 10 requests | 15 minutes |
| Password reset | 5 requests | 1 hour |
| Checkout | 20 requests | 1 hour |
| General API | 100 requests | 15 minutes |

Rate limiting uses Upstash Redis for distributed (serverless) compatibility. Fails open on Redis outage.

### 8.4 Payment Security

1. Stripe Checkout hosted on Stripe's domain (PCI compliance)
2. Webhook signature verification
3. Server-side price verification (recalculate totals from database)
4. JazzCash callback verification

### 8.5 Data Protection

1. Generic error messages in production (no stack traces)
2. Email enumeration prevention on forgot-password
3. CORS restricted to single origin
4. No sensitive data in client-side storage

---

## 9. Deployment Architecture

### 9.1 Infrastructure

```
┌─────────────────────────────────────────────────────┐
│                     Vercel                          │
│  ┌──────────────┐          ┌───────────────────┐   │
│  │   Frontend   │          │   API (Serverless) │   │
│  │   (Static)   │◄────────►│   Express.js      │   │
│  │   React SPA  │  /api/*  │   256MB / 30s     │   │
│  └──────────────┘          └────────┬──────────┘   │
│                                     │               │
└─────────────────────────────────────┼───────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    │                 │                 │
              ┌─────▼─────┐   ┌──────▼──────┐   ┌──────▼──────┐
              │  MongoDB  │   │Upstash Redis│   │  Stripe /   │
              │  Atlas    │   │  (Rate Limit)│   │  JazzCash   │
              └───────────┘   └─────────────┘   └─────────────┘
```

### 9.2 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | Yes | "development" or "production" |
| `PORT` | No | Server port (default: 5000) |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes (prod) | JWT signing secret |
| `CLIENT_URL` | Yes | Frontend origin for CORS |
| `REDIS_URL` | Yes | Upstash Redis URL |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Yes | Stripe webhook signing secret |
| `JAZZCASH_MERCHANT_ID` | Yes | JazzCash merchant ID |
| `JAZZCASH_PASSWORD` | Yes | JazzCash API password |
| `JAZZCASH_SALT` | Yes | JazzCash encryption salt |
| `SMTP_HOST` | No | Email server host |
| `SMTP_PORT` | No | Email server port |
| `SMTP_USER` | No | Email server username |
| `SMTP_PASS` | No | Email server password |
| `EMAIL_FROM` | No | Sender email address |

### 9.3 CI/CD

- **Platform:** GitHub Actions
- **Triggers:** Push to main, pull requests
- **Steps:** Install → Lint → Test → Build → Deploy

---

## 10. Appendices

### 10.1 Order Status State Machine

```
┌─────────┐    ┌───────────┐    ┌───────────┐    ┌────────────────┐
│ pending │───►│ confirmed │───►│ dispatched│───►│arrived_at_city │
└─────────┘    └───────────┘    └───────────┘    └───────┬────────┘
                                                         │
                        ┌────────────────────────────────┘
                        │
                        ▼
               ┌─────────────────┐    ┌───────────┐
               │assigned_to_rider│───►│ delivered │
               └─────────────────┘    └───────────┘

Any status ──► cancelled
```

### 10.2 NLP Engine Pipeline

```
User Query
    │
    ▼
┌─────────────────┐
│  1. Understand  │  Intent extraction + entity recognition
│  (Intent/Entity)│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  2. Retrieve    │  Filter by entities + BM25 rank
│  (Filter+Rank)  │  Field weights: name > category > tags > description
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  3. Correct     │  Fuzzy matching against catalogue vocabulary
│  (Typo Fix)     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  4. Respond     │  Templated response with matched products
│  (Reply)        │
└─────────────────┘
```

### 10.3 Testing Summary

| Category | Count | Status |
|----------|-------|--------|
| Unit Tests (NLP) | 40+ | Passing |
| Unit Tests (Env) | 5 | Passing |
| Integration (Auth) | 15+ | Passing |
| Integration (RBAC) | 10+ | Passing |
| Integration (Models) | 20+ | Passing |
| Integration (Rate Limit) | 10+ | Passing |
| Integration (Cache) | 10+ | Self-skip (no DB) |
| AI Coverage | 12 | Passing |
| Deployment Parity | 5+ | Passing |
| **Total** | **121** | **120 pass, 1 skip** |

### 10.4 Technology Stack Summary

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend Framework | React | 18 |
| Build Tool | Vite | 5 |
| CSS Framework | TailwindCSS | 3 |
| Animation | Framer Motion | 12 |
| Routing | React Router | 6 |
| Charts | Recharts | 3 |
| HTTP Client | Axios | 1.x |
| Notifications | react-hot-toast | 2.x |
| Confetti | canvas-confetti | 1.x |
| Backend Runtime | Node.js | 18+ |
| Backend Framework | Express | 4 |
| ODM | Mongoose | 8 |
| Auth | jsonwebtoken + bcryptjs | 9 / 2.x |
| Payments | Stripe + JazzCash | — |
| Email | Nodemailer | 6.x |
| Cache | ioredis | 5.x |
| Upload | Multer | 1.x |
| Testing | node:test | Built-in |

---

*End of Document*
