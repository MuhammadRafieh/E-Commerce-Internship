import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { connectDB, closeDB, query } from './config/db.js'
import { createProduct, countProducts } from './repositories/products.js'
import { createCategory } from './repositories/categories.js'
import {
  createUser,
  findUserByEmail,
} from './repositories/users.js'
import {
  createCoupon,
  findCouponByCode,
  deleteCoupon as deleteCouponRow,
} from './repositories/coupons.js'

dotenv.config()

const __dirname = dirname(fileURLToPath(import.meta.url))

const defaultCategories = [
  { name: 'Electronics', slug: 'electronics', image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop' },
  { name: 'Fashion', slug: 'fashion', image: 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=400&h=300&fit=crop' },
  { name: 'Home & Living', slug: 'home-living', image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop' },
  { name: 'Beauty', slug: 'beauty', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=300&fit=crop' },
  { name: 'Sports', slug: 'sports', image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=400&h=300&fit=crop' },
  { name: 'Books', slug: 'books', image: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=400&h=300&fit=crop' },
]

async function seed() {
  try {
    console.log('Connecting to PostgreSQL...')
    await connectDB()
    console.log('Connected.')

    /* ─── Safety gate ───
       This script truncates the products and categories tables before
       inserting. That is appropriate for a demo database and destructive for
       anything else, so it refuses production and refuses to overwrite
       existing catalogue rows without an explicit --force. */
    const force = process.argv.includes('--force') || process.env.SEED_FORCE === 'true'

    if (process.env.NODE_ENV === 'production' && !force) {
      console.error('\nRefusing to seed: NODE_ENV=production.')
      console.error('A production catalogue must not be truncated by a demo seed.')
      process.exit(1)
    }

    const existingProducts = await countProducts()
    if (existingProducts > 0 && !force) {
      console.error(`\nRefusing to seed: the catalogue already has ${existingProducts} products.`)
      console.error('Seeding truncates it. Re-run with --force if that is what you want:')
      console.error('  npm run seed -- --force\n')
      process.exit(1)
    }

    /* Seed products */
    const data = readFileSync(join(__dirname, 'seed.json'), 'utf-8')
    const products = JSON.parse(data)

    console.log('Clearing existing products...')
    await query('DELETE FROM products')

    console.log(`Inserting ${products.length} products...`)
    const inserted = []
    for (const p of products) {
      inserted.push(
        await createProduct({
          name: p.name,
          price: p.price,
          description: p.description,
          category: p.category,
          stock: p.stock,
          originalPrice: p.originalPrice,
          image: p.image,
          images: p.images || [],
          rating: p.rating,
          numReviews: p.numReviews,
          tags: p.tags || [],
        }),
      )
    }

    console.log(`\n✓ Seeded ${inserted.length} products successfully:`)
    inserted.forEach((p) => {
      console.log(`  • ${p.name} (Rs ${p.price}) — ${p.category}`)
    })

    /* Seed categories */
    console.log('\nClearing existing categories...')
    await query('DELETE FROM categories')

    console.log(`Inserting ${defaultCategories.length} categories...`)
    const cats = []
    for (const c of defaultCategories) {
      cats.push(await createCategory(c))
    }

    console.log(`\n✓ Seeded ${cats.length} categories:`)
    cats.forEach((c) => console.log(`  • ${c.name} (${c.slug})`))

    /* ─── Demo accounts ───
       Credentials are read from the environment with obvious development
       defaults. Set DEMO_ADMIN_PASSWORD / DEMO_USER_PASSWORD to override, or
       skip entirely with SEED_DEMO_USERS=false. */
    if (process.env.SEED_DEMO_USERS !== 'false') {
      const demoAccounts = [
        {
          name: 'Demo Admin',
          email: (process.env.DEMO_ADMIN_EMAIL || 'admin@demo.local').toLowerCase(),
          password: process.env.DEMO_ADMIN_PASSWORD || 'Admin#12345',
          role: 'admin',
        },
        {
          name: 'Demo Customer',
          email: (process.env.DEMO_USER_EMAIL || 'customer@demo.local').toLowerCase(),
          password: process.env.DEMO_USER_PASSWORD || 'Customer#12345',
          role: 'user',
        },
      ]

      for (const account of demoAccounts) {
        const existing = await findUserByEmail(account.email)
        if (existing) {
          /* Password is deliberately untouched on re-seed so a demo run
             cannot silently reset a password someone changed. */
          await query(
            'UPDATE users SET name = $1, role = $2, updated_at = now() WHERE id = $3',
            [account.name, account.role, existing._id],
          )
        } else {
          await createUser(account)
        }
      }

      console.log('\n✓ Demo accounts ready (development only):')
      for (const a of demoAccounts) {
        console.log(`  • ${a.role.padEnd(5)} ${a.email}  /  ${a.password}`)
      }
    }

    /* ─── Demo coupon ─── */
    const existingCoupon = await findCouponByCode('DEMO10')
    if (existingCoupon) await deleteCouponRow(existingCoupon._id)
    await createCoupon({
      code: 'DEMO10',
      discountType: 'percentage',
      discountAmount: 10,
      minOrderValue: 500,
      maxUses: 100,
      isActive: true,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    })
    console.log('\n✓ Demo coupon: DEMO10 (10% off orders over Rs 500)')

    await closeDB()
    console.log('\nConnection closed. Seed complete.')
    process.exit(0)
  } catch (err) {
    console.error('Seed failed:', err.message)
    process.exit(1)
  }
}

seed()
