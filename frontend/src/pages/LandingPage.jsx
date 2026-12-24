import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Truck,
  Shield,
  RefreshCw,
  Headphones,
  Sparkles,
  Percent,
  Package,
  Check,
} from '../components/ui/Icons'
import ProductCard from '../components/common/ProductCard'
import { productService } from '../services/productService'
import { categoryService } from '../services/categoryService'
import { formatCurrency } from '../utils/formatCurrency'

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.2 },
  },
}

const item = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
}

const float = {
  hidden: { y: 0 },
  show: {
    y: [-10, 10, -10],
    transition: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
  },
}

/* Animated counter that counts up when it mounts. */
const CountUp = ({ end, suffix = '', duration = 2, divisor = 1 }) => {
  const [value, setValue] = useState(0)
  const startRef = useRef(Date.now())

  useEffect(() => {
    const startTime = Date.now()
    const frame = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / (duration * 1000), 1)
      /* ease-out cubic */
      const ease = 1 - Math.pow(1 - progress, 3)
      const raw = end * ease
      const display = divisor > 1 ? (raw / divisor).toFixed(1) : Math.floor(raw)
      setValue(Number(display))
      if (progress < 1) requestAnimationFrame(frame)
    }
    frame()
  }, [end, duration, divisor])

  return (
    <span className="font-display font-bold text-primary-400 tracking-tight">
      {value}{suffix}
    </span>
  )
}

const perks = [
  { icon: Truck, title: 'Free Shipping', desc: 'On orders over Rs 500' },
  { icon: Shield, title: 'Secure Checkout', desc: '256-bit SSL encrypted' },
  { icon: RefreshCw, title: 'Easy Returns', desc: '30-day return policy' },
  { icon: Headphones, title: '24/7 Support', desc: 'Dedicated support team' },
]

const features = [
  {
    icon: Sparkles,
    title: 'Curated Collections',
    desc: 'Hand-picked products you will actually love.',
  },
  {
    icon: Truck,
    title: 'Fast Delivery',
    desc: 'Get your order in 2–5 working days.',
  },
  {
    icon: Shield,
    title: 'Secure Payment',
    desc: 'Safe checkout with multiple payment options.',
  },
  {
    icon: Percent,
    title: 'Best Deals',
    desc: 'Seasonal discounts and exclusive offers.',
  },
  {
    icon: Package,
    title: 'Quality Assured',
    desc: 'Every product checked before it ships.',
  },
  {
    icon: Check,
    title: 'Easy Returns',
    desc: '30-day no-questions-asked returns.',
  },
]

const stats = [
  { label: 'Happy Customers', end: 10000, suffix: '+' },
  { label: 'Orders Shipped', end: 50000, suffix: '+' },
  { label: 'Products', end: 500, suffix: '+' },
  { label: 'Customer Rating', end: 49, suffix: '/5', divisor: 10 },
]

export default function LandingPage() {
  const [categories, setCategories] = useState([])
  const [featuredProducts, setFeaturedProducts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      categoryService
        .getAll()
        .then((res) => setCategories(res.data || []))
        .catch(() => setCategories([])),
      productService
        .getAll({ limit: 8, sort: '-createdAt' })
        .then((res) => setFeaturedProducts(res.data.products || []))
        .catch(() => setFeaturedProducts([])),
    ]).finally(() => setLoading(false))
  }, [])

  return (
    <>
      {/* Skip link for accessibility */}
      <a href="#shop" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary-600 focus:text-white focus:rounded-lg">
        Skip to shop
      </a>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-night-950" />
        <div
          className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1920&q=80')] bg-cover bg-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-night-950/80 via-night-900 to-night-950/60" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 py-16 sm:py-24 lg:py-32 flex flex-col items-center text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-300 text-xs font-semibold uppercase tracking-wider mb-6"
          >
            <Sparkles size={14} className="animate-pulse" />
            New Collection Launch
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-display text-4xl sm:text-5xl lg:text-7xl font-bold leading-tight text-white tracking-tight max-w-4xl mx-auto mb-6 text-wrap-balance"
          >
            Elevate your<span className="block text-primary-400"> everyday.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-gray-300 leading-relaxed max-w-2xl mx-auto mb-10 text-wrap-pretty"
          >
            Discover curated collections of premium products designed to inspire.
            From cutting-edge electronics to timeless fashion — quality you can
            trust, delivered fast.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Link
              to="/shop"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-primary-600 text-white font-semibold rounded-2xl hover:bg-primary-700 hover:shadow-lg hover:shadow-primary-600/40 transition-all duration-300 active:scale-[0.97] text-lg"
            >
              Shop Now
              <ArrowRight size={18} />
            </Link>
            <Link
              to="/shop?deals=true"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-white/5 text-white font-medium rounded-2xl border border-white/10 hover:bg-white/10 transition-all duration-300 active:scale-[0.97] text-lg"
            >
              View Deals
            </Link>
          </motion.div>

          {/* Trust badges row */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-12 flex flex-wrap justify-center gap-8 text-gray-500 text-sm"
          >
            <div className="flex flex-col items-center gap-2 text-wrap-pretty max-w-[200px]">
              <Shield size={16} className="text-primary-400" />
              <span className="text-center">Secure payments</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-wrap-pretty max-w-[200px]">
              <Truck size={16} className="text-primary-400" />
              <span className="text-center">Fast delivery</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-wrap-pretty max-w-[200px]">
              <RefreshCw size={16} className="text-primary-400" />
              <span className="text-center">30-day returns</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats / Trust bar */}
      <section className="border-y border-night-700 bg-night-900">
        <div className="max-w-7xl mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
              <motion.div
                key={stat.label}
                whileInView={{ opacity: 1, y: 0 }}
                initial={{ opacity: 0, y: 20 }}
                viewport={{ once: true }}
                className="flex flex-col items-center text-center"
              >
                <CountUp end={stat.end} suffix={stat.suffix} divisor={stat.divisor} />
                <p className="mt-2 text-sm text-gray-400 text-wrap-pretty">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section id="shop" className="max-w-7xl mx-auto px-4 py-16 lg:py-24">
        <div className="text-center mb-12">
          <motion.h2
            whileInView={{ opacity: 1, y: 0 }}
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }}
            className="font-display text-3xl sm:text-4xl font-bold text-white mb-3 mx-auto text-wrap-balance max-w-3xl"
          >
            Shop by Category
          </motion.h2>
          <motion.p
            whileInView={{ opacity: 1, y: 0 }}
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }}
            className="text-gray-400 text-wrap-pretty max-w-lg mx-auto"
            transition={{ delay: 0.2 }}
          >
            Browse our curated collections
          </motion.p>
        </div>
        <Link
          to="/shop"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-400 hover:text-primary-300 transition-colors"
        >
          View All
          <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
        </Link>
        <motion.div
          whileInView={{ opacity: 1 }}
          initial={{ opacity: 0 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
        >
          {categories.map((cat) => (
            <Link
              key={cat._id || cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-night-800 border border-night-700 hover:border-primary-500/50 transition-colors"
            >
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 opacity-90 group-hover:opacity-100"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              </motion.div>
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <h3 className="text-white font-semibold text-sm sm:text-base">
                  {cat.name}
                </h3>
              </div>
            </Link>
          ))}
          {categories.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center py-16 text-center">
              <p className="text-gray-500">No categories available.</p>
              <Link to="/shop" className="mt-4 text-primary-400 font-medium hover:underline">
                Browse all products
              </Link>
            </div>
          )}
        </motion.div>
      </section>

      {/* Featured Products */}
      <section className="bg-night-900 border-y border-night-700 py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-12">
            <motion.h2
              whileInView={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 20 }}
              viewport={{ once: true }}
              className="font-display text-3xl sm:text-4xl font-bold text-white mb-3 mx-auto text-wrap-balance max-w-3xl"
            >
              Featured Products
            </motion.h2>
            <motion.p
              whileInView={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 20 }}
              viewport={{ once: true }}
              className="text-gray-400 text-wrap-pretty max-w-lg mx-auto"
              transition={{ delay: 0.2 }}
            >
              New arrivals and customer favourites
            </motion.p>
          </div>
          <Link
            to="/shop"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-400 hover:text-primary-300 transition-colors"
          >
            View All
            <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
          </Link>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="aspect-square bg-night-800 rounded-xl border border-night-700 animate-pulse" />
              ))}
            </div>
          ) : featuredProducts.length > 0 ? (
            <motion.div
              whileInView={{ opacity: 1 }}
              initial={{ opacity: 0 }}
              viewport={{ once: true }}
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6"
            >
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </motion.div>
          ) : (
            <div className="text-center py-16">
              <p className="text-gray-400">No products available yet.</p>
              <Link to="/shop" className="mt-4 inline-block text-primary-400 font-medium hover:underline">
                Browse shop
              </Link>
            </div>
          )}
          {!loading && featuredProducts.length > 0 && (
            <div className="mt-12 text-center">
              <Link to="/shop" className="inline-flex items-center gap-2 text-sm font-medium text-primary-400 hover:text-primary-300">
                View All Products
                <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="max-w-7xl mx-auto px-4 py-16 lg:py-24">
        <div className="text-center mb-16">
          <motion.h2
            whileInView={{ opacity: 1, y: 0 }}
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }}
            className="font-display text-3xl sm:text-4xl font-bold text-white mb-4 text-wrap-balance mx-auto max-w-3xl"
          >
            Why shop with us?
          </motion.h2>
          <motion.p
            whileInView={{ opacity: 1, y: 0 }}
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }}
            className="text-gray-400 max-w-2xl mx-auto"
            transition={{ delay: 0.2 }}
          >
            We are committed to bringing you quality products, fair prices, and
            a shopping experience you can trust.
          </motion.p>
        </div>

        <motion.div
          whileInView={{ opacity: 1 }}
          initial={{ opacity: 0 }}
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              whileHover={{ y: -4 }}
              className="bg-night-800 border border-night-700 rounded-2xl p-6 hover:border-primary-500/50 transition-colors"
            >
              <div className="w-12 h-12 bg-primary-500/10 border border-primary-500/20 rounded-xl flex items-center justify-center mb-4 shrink-0">
                <feature.icon size={22} className="text-primary-400" />
              </div>
              <h3 className="font-semibold text-white mb-2 text-wrap-balance">
                {feature.title}
              </h3>
              <p className="text-sm text-gray-400 leading-relaxed text-wrap-pretty">
                {feature.desc}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Newsletter CTA */}
      <section className="py-16 lg:py-24">
        <motion.div
          whileInView={{ opacity: 1, y: 0 }}
          initial={{ opacity: 0, y: 20 }}
          viewport={{ once: true }}
          className="max-w-2xl mx-auto px-4 relative rounded-3xl overflow-hidden bg-gradient-to-br from-primary-900 via-primary-800 to-night-950 border border-primary-500/20"
        >
          <div className="absolute inset-0 opacity-[0.1]">
            <div className="absolute -top-1/2 -right-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
          </div>
          <div className="relative z-10 px-8 py-12 sm:px-12 sm:py-16 text-center">
            <motion.h2
              whileInView={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 20 }}
              viewport={{ once: true }}
              className="font-display text-2xl sm:text-3xl font-bold text-white mb-3 text-wrap-balance"
            >
              Join our community
            </motion.h2>
            <motion.p
              whileInView={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 20 }}
              viewport={{ once: true }}
              className="text-primary-100 text-wrap-pretty max-w-lg mx-auto mb-8"
              transition={{ delay: 0.2 }}
            >
              Sign up today and get 10% off your first order, plus early access
              to sales and new drops.
            </motion.p>
            <motion.div
              whileInView={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 20 }}
              viewport={{ once: true }}
              className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
              transition={{ delay: 0.4 }}
            >
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 px-5 py-3.5 rounded-xl bg-white/5 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-primary-400/50 transition-shadow"
              />
              <button className="px-7 py-3.5 bg-white text-primary-900 font-semibold rounded-xl hover:bg-gray-100 transition-colors active:scale-[0.97] text-sm">
                Subscribe
              </button>
            </motion.div>
          </div>
        </motion.div>
      </section>
    </>
  )
}
