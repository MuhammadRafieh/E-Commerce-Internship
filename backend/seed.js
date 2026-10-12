import mongoose from 'mongoose'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import Product from './models/Product.js'
import Category from './models/Category.js'
import User from './models/User.js'
import Coupon from './models/Coupon.js'

dotenv.config()

const __dirname = dirname(fileURLToPath(import.meta.url))
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce'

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
    console.log('Connecting to MongoDB...')
    await mongoose.connect(MONGO_URI)
    console.log(`Connected: ${mongoose.connection.host}`)

    /* ─── Safety gate ───
       This script truncates the products and categories collections before
       inserting. That is appropriate for a demo database and destructive for
       anything else, and it previously ran without asking — so seeding a
       database that held real catalogue data silently erased it.

       Two guards: never against production, and never over existing data
       without an explicit --force. */
    const force = process.argv.includes('--force') || process.env.SEED_FORCE === 'true'

    if (process.env.NODE_ENV === 'production' && !force) {
      console.error('\nRefusing to seed: NODE_ENV=production.')
      console.error('A production catalogue must not be truncated by a demo seed.')
      process.exit(1)
    }

    const existingProducts = await Product.countDocuments()
    if (existingProducts > 0 && !force) {
      console.error(`\nRefusing to seed: the catalogue already has ${existingProducts} products.`)
      console.error('Seeding truncates it. Re-run with --force if that is what you want:')
      console.error('  npm run seed -- --force\n')
      process.exit(1)
    }

    /* Seed products */
    const data = readFileSync(join(__dirname, 'seed.json'), 'utf-8')
    const products = JSON.parse(data)

    console.log(`Clearing existing products...`)
    await Product.deleteMany({})

    console.log(`Inserting ${products.length} products...`)
    const inserted = await Product.insertMany(products)

    console.log(`\n✓ Seeded ${inserted.length} products successfully:`)
    inserted.forEach((p) => {
      console.log(`  • ${p.name} (Rs ${p.price}) — ${p.category}`)
    })

    /* Seed categories */
    console.log(`\nClearing existing categories...`)
    await Category.deleteMany({})

    console.log(`Inserting ${defaultCategories.length} categories...`)
    const cats = await Category.insertMany(defaultCategories)

    console.log(`\n✓ Seeded ${cats.length} categories:`)
    cats.forEach((c) => console.log(`  • ${c.name} (${c.slug})`))

    /* ─── Demo accounts ───
       Without these the admin panel cannot be demonstrated at all: /admin
       needs an account with the admin role, and there was previously no way to
       get one short of a manual mongosh update.

       Credentials are read from the environment with obvious development
       defaults, so a real deployment can override them. The defaults are
       deliberately weak and obviously non-production — do NOT seed a public
       deployment and then expose these. Set DEMO_ADMIN_PASSWORD, or skip
       entirely with SEED_DEMO_USERS=false. */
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

      await Promise.all(
        demoAccounts.map((account) =>
          User.findOneAndUpdate(
            { email: account.email },
            { $set: { name: account.name, role: account.role } },
            { upsert: true, new: true, setDefaultsOnInsert: true },
          ).then(async (user) => {
            /* Password is set separately so a re-seed cannot silently reset a
               password someone changed. */
            if (!user.password || user.password === undefined) {
              user.password = account.password
              await user.save()
            }
            return user
          }),
        ),
      )

      console.log('\n✓ Demo accounts ready (development only):')
      for (const a of demoAccounts) {
        console.log(`  • ${a.role.padEnd(5)} ${a.email}  /  ${a.password}`)
      }
    }

    /* ─── Demo coupon ───
       The pricing engine and the checkout flow both need a coupon to
       demonstrate, and an empty coupons collection makes the coupon field look
       broken rather than unused. */
    await Coupon.deleteMany({ code: 'DEMO10' })
    await Coupon.create({
      code: 'DEMO10',
      discountType: 'percentage',
      discountAmount: 10,
      minOrderValue: 500,
      maxUses: 100,
      isActive: true,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    })
    console.log('\n✓ Demo coupon: DEMO10 (10% off orders over Rs 500)')

    await mongoose.disconnect()
    console.log('\nDisconnected. Seed complete.')
    process.exit(0)
  } catch (err) {
    console.error('Seed failed:', err.message)
    process.exit(1)
  }
}

seed()
