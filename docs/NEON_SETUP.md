# Deploying the database to Neon (PostgreSQL)

The backend now uses **PostgreSQL** (via `pg`) instead of MongoDB. Neon is the
hosted Postgres used in production; the schema lives in
[`backend/db/schema.sql`](../backend/db/schema.sql) and is applied idempotently
on boot / by the scripts.

## 1. Create the Neon project

1. Sign in at <https://console.neon.tech> and create a project (choose the
   region closest to your users).
2. Open **Connect** and copy the **pooled** connection string. It looks like:

   ```text
   postgresql://neondb_owner:<password>@ep-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require
   ```

   Use the `-pooler` host for serverless/Vercel so connections are multiplexed.

## 2. Configure the backend locally

Add the connection string to `backend/.env`:

```env
DATABASE_URL=postgresql://neondb_owner:<password>@ep-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require
```

Keep `MONGO_URI` only if you still need to run the one-off import from the old
MongoDB database. The running application reads `DATABASE_URL` only.

## 3. Upload the existing MongoDB data

From `backend/`:

```bash
npm run db:import -- --replace
```

What the script does:

- creates the PostgreSQL tables/indexes if they do not exist;
- reads `users`, `categories`, `products`, `coupons`, `carts` and `orders`;
- copies Mongo `_id` values as PostgreSQL `id` values (24-char hex), so product
  and user references already stored in the frontend keep working;
- copies bcrypt password hashes verbatim, so existing accounts keep their
  passwords;
- wraps the whole import in a transaction and reports imported row counts.

Without `--replace`, existing rows are left untouched (`ON CONFLICT DO NOTHING`),
which makes re-runs safe. With `--replace`, the application tables are truncated
first so Neon receives an exact snapshot.

If you do **not** have MongoDB data to migrate and just want demo data:

```bash
npm run seed
```

`seed` refuses to overwrite an existing catalogue unless you pass `--force`, and
refuses to run with `NODE_ENV=production` unless forced.

## 4. Configure Vercel

In the Vercel project → **Settings → Environment Variables**, add/update:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string from step 1 |
| `JWT_SECRET` | Long random string (required in production) |
| `CLIENT_URL` | Deployed frontend origin (CORS + reset links) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Shared rate-limit store (recommended on serverless) |

Redeploy after changing variables. The serverless entry (`api/index.js`) applies
the same idempotent schema before serving requests.

## 5. Verify

1. `GET https://<your-domain>/api/health` → `{ "ok": true, "checks": { "database": "ok" } }`.
2. Sign in with an existing migrated account (password hash was preserved).
3. Open the shop/admin panel and confirm products, categories, coupons and
   orders are present.

Quick SQL check in the Neon SQL editor:

```sql
SELECT
  (SELECT count(*) FROM users)      AS users,
  (SELECT count(*) FROM products)   AS products,
  (SELECT count(*) FROM categories) AS categories,
  (SELECT count(*) FROM orders)     AS orders;
```

## Local development without a Postgres server

Any process can run an in-process Postgres engine for development/testing:

```bash
DATABASE_URL=pglite://memory npm run seed
```

The in-memory database is discarded when the process exits. For persistent
local data, point `DATABASE_URL` at a directory (`pglite://./.pgdata`) or a real
local PostgreSQL instance. Integration tests automatically use `pglite://memory`.
