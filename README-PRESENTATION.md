# E-Commerce Platform — Full-Stack MERN Application

> **A complete online shopping store with admin panel, Stripe payments, AI shopping assistant, and responsive storefront.**

---

## 1. The Problem

Online shoppers expect a seamless experience: browse products, add to cart, pay securely, and get order confirmation — all in one place. Meanwhile, store owners need a simple way to manage products, categories, and orders without writing code.

Most small businesses either:
- Pay monthly fees for Shopify/WooCommerce, or
- Build fragmented systems that don't connect inventory, cart, and payments.

**This project solves that:** a free, open-source, full-stack e-commerce platform that any developer can deploy and customize.

---

## 2. The Solution

A complete e-commerce ecosystem with three personas:

| Persona | What they can do |
|---------|------------------|
| **Customer** | Browse, search, filter products; add to cart; checkout with Stripe; track orders; reset password |
| **Shopper (AI)** | Ask a natural-language assistant ("headphones under ₹500") and get instant product matches |
| **Admin** | Full CRUD on products & categories; upload images; manage stock & pricing |

---

## 3. Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, Vite, Tailwind CSS, Framer Motion, Recharts |
| **Backend** | Node.js, Express |
| **Database** | PostgreSQL (Neon in production, raw SQL via `pg`) |
| **Authentication** | JWT (7-day expiry), bcryptjs password hashing |
| **Payments** | Stripe Checkout (INR currency) |
| **File Upload** | Multer (local disk storage) |
| **AI Assistant** | Local NLP engine (BM25 + intent parsing), optional Groq LLM rephrasing |
| **Caching / Rate Limit** | Redis (Upstash) with in-memory fallback |
| **Email** | Nodemailer (password reset) |
| **Deployment** | Vercel (serverless API + static SPA) |

---

## 4. Key Features (Demo Talking Points)

### Customer Storefront
- **Home page:** Hero banner, category grid, featured products
- **Shop (PLP):** Search, category/price/deal filters, sorting, pagination, grid/list view
- **Product Detail (PDP):** Image, price with discount display, quantity selector, add to cart, related products
- **Cart:** localStorage persistence, quantity controls, price summary
- **Checkout:** Shipping form → Stripe Checkout redirect → order creation

### AI Shopping Assistant (`/ai/chat`)
- Natural-language queries: *"show me headphones under ₹500"*
- Local BM25 ranking — no external API required for core search
- Optional Groq LLM layer for rephrasing answers
- Declines off-topic questions ("tell me a joke") locally

### Admin Panel (`/admin`)
- Add / edit / delete products and categories
- Image upload (local storage)
- Stock and price management

### Auth & Security
- Register / Login / Profile with JWT + HttpOnly cookies
- Password reset via single-use, time-limited tokens
- Role-based access (admin vs customer)
- Rate limiting on auth endpoints

---

## 5. API Overview

All endpoints prefixed with `/api`.

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | Public | Register new user |
| POST | `/auth/login` | Public | Login, returns JWT |
| GET/PUT | `/auth/profile` | Protected | Get / update profile |
| POST | `/auth/forgot-password` | Public | Email reset link |
| POST | `/auth/reset-password/:token` | Public | Set new password |

### Products
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/products` | Public | List (paginated, filtered, sorted) |
| GET | `/products/:id` | Public | Single product |
| POST | `/products` | Admin | Create product |
| PUT | `/products/:id` | Admin | Update product |
| DELETE | `/products/:id` | Admin | Delete product |

### Upload
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/upload` | Admin | Upload image, returns `/uploads/file.png` |

### AI Assistant
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/ai/chat` | Public | Natural-language product search |
| GET | `/ai/health` | Public | Engine status |

### Cart, Orders, Categories, Coupons, Payments
Full CRUD available in `backend/routes/`.

---

## 6. Architecture

```
┌─────────────────┐      /api       ┌──────────────────┐
│   React SPA     │ ◄──────────────► │  Express API     │
│  (Vite, port    │      proxies     │  (Node, port     │
│   5173)         │                  │   5000)          │
└─────────────────┘                  └────────┬─────────┘
                                              │
                              ┌───────────────┴───────────────┐
                              │                               │
                      ┌───────▼───────┐              ┌────────▼────────┐
                      │  PostgreSQL   │              │   Stripe        │
                      │  (Neon / pg)  │              │   (Payments)    │
                      └───────┬───────┘              └─────────────────┘
                              │
                      ┌───────▼───────┐
                      │   Redis       │
                      │  (Cache/Rate  │
                      │   Limit)      │
                      └───────────────┘
```

---

## 7. How to Run Locally

```bash
# 1. Install all dependencies
npm run install:all

# 2. Configure environment
cp .env.example backend/.env
# Edit backend/.env with your DATABASE_URL (or pglite://./.pgdata), JWT_SECRET, etc.

# 3. Seed the database
cd backend
npm run seed

# 4. Start both servers (from root)
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

**Admin access:** Seed first, then promote your account to `admin` in PostgreSQL:
```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

---

## 8. Deployment (Vercel)

- `api/` → serverless function handling `/api/*`
- `frontend/dist` → static SPA
- Set env vars in Vercel dashboard: `DATABASE_URL` (Neon pooled string), `JWT_SECRET`, `CLIENT_URL`, `UPSTASH_REDIS_*`, `STRIPE_*`

> **Note:** Image uploads write to local disk, which is read-only on Vercel serverless. For production, point Multer at object storage (S3, Cloudinary, or Vercel Blob).

---

## 9. Project Structure

```
ecommerce-monorepo/
├── api/                  # Vercel serverless wrapper
├── backend/              # Express API
│   ├── config/           # DB, CORS, upload, env
│   ├── controllers/      # Route handlers
│   ├── db/               # PostgreSQL schema (schema.sql)
│   ├── middleware/       # Auth, error handling, validation
│   ├── repositories/     # Parameterized SQL data access
│   ├── routes/           # Express routers
│   ├── utils/            # AppError, generateToken
│   └── server.js         # Entry point
├── frontend/             # React + Vite SPA
│   ├── src/
│   │   ├── components/   # Reusable UI
│   │   ├── context/      # AuthContext, CartContext
│   │   ├── hooks/        # Custom hooks
│   │   ├── pages/        # 15 page components
│   │   ├── routes/       # AppRoutes
│   │   ├── services/     # Axios API services
│   │   └── utils/        # Currency formatting
│   └── vite.config.js
├── vercel.json           # Deployment config
└── package.json          # Monorepo root
```

---

## 10. Future Scope

- Persistent image storage (S3 / Cloudinary / Vercel Blob) for production deployments
- Order tracking page for customers
- Product reviews & ratings
- Email order confirmations (Nodemailer integration)
- Multi-currency support
- Mobile app (React Native) sharing the same API

---

## 11. Quick Demo Script (5–7 Minutes)

| Minute | What to Show |
|--------|--------------|
| 0:00–0:30 | **Problem + Tech Stack** — one slide, explain MERN + Stripe + AI |
| 0:30–2:00 | **Customer flow** — Home → Shop → filter → Product Detail → Add to Cart → Checkout → Stripe |
| 2:00–3:30 | **AI Assistant** — type natural queries like "headphones under ₹500", show instant results |
| 3:30–5:00 | **Admin Panel** — `/admin`, add a product, upload an image, update stock |
| 5:00–6:30 | **API + Architecture** — walk through `/api/products`, `/api/auth`, `/api/ai/chat` |
| 6:30–7:00 | **Deployment + Q&A** — Vercel, env vars, future scope |

---

*Built as a full-stack internship project. MIT License.*