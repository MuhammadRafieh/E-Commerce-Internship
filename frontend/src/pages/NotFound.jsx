import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ShoppingBag, ArrowRight, ChevronLeft } from '../components/ui/Icons'

const floatingStars = [
  { top: '12%', left: '10%', size: 14, delay: 0, color: '#22c55e' },
  { top: '18%', right: '14%', size: 10, delay: 0.4, color: '#fbbf24' },
  { top: '65%', left: '8%', size: 12, delay: 0.8, color: '#38bdf8' },
  { top: '72%', right: '10%', size: 16, delay: 0.2, color: '#f472b6' },
  { top: '42%', left: '5%', size: 8, delay: 1.1, color: '#a78bfa' },
  { top: '38%', right: '6%', size: 12, delay: 0.7, color: '#4ade80' },
]

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <section className="relative overflow-hidden min-h-[75vh] flex flex-col items-center justify-center px-4 py-12 sm:py-16 text-center">
      {/* Soft glowing cartoon blobs */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.08, 1], x: [0, 12, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-16 -left-16 w-64 h-64 rounded-full bg-primary-500/15 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.12, 1], x: [0, -14, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -bottom-16 -right-16 w-72 h-72 rounded-full bg-emerald-400/10 blur-3xl"
      />

      {/* Floating twinkle stars */}
      {floatingStars.map((star, idx) => (
        <motion.span
          key={idx}
          aria-hidden="true"
          style={{
            top: star.top,
            left: star.left,
            right: star.right,
            width: star.size,
            height: star.size,
            backgroundColor: star.color,
          }}
          animate={{
            y: [0, -12, 0],
            opacity: [0.35, 1, 0.35],
            scale: [0.85, 1.2, 0.85],
            rotate: [0, 180, 360],
          }}
          transition={{
            duration: 3.4 + idx * 0.3,
            repeat: Infinity,
            delay: star.delay,
            ease: 'easeInOut',
          }}
          className="pointer-events-none absolute rounded-sm opacity-60 hidden sm:block"
        />
      ))}

      {/* Animated Cartoon 4 [Bag Character] 4 */}
      <div className="relative flex items-center justify-center gap-2 sm:gap-5 mb-6 select-none">
        <motion.span
          initial={{ x: -40, opacity: 0, rotate: -14 }}
          animate={{ x: 0, opacity: 1, rotate: [-6, -2, -6] }}
          transition={{
            x: { type: 'spring', stiffness: 120, damping: 12 },
            opacity: { duration: 0.4 },
            rotate: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="text-7xl sm:text-9xl font-black text-white drop-shadow-[0_6px_0_rgba(22,163,74,0.65)] leading-none"
        >
          4
        </motion.span>

        {/* Cute Animated Shopping Bag Character */}
        <motion.div
          initial={{ y: -30, opacity: 0, scale: 0.8 }}
          animate={{ y: [0, -14, 0], opacity: 1, scale: 1 }}
          transition={{
            opacity: { duration: 0.4 },
            scale: { type: 'spring', stiffness: 180, damping: 14 },
            y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative w-28 h-32 sm:w-40 sm:h-44"
        >
          <svg
            viewBox="0 0 180 200"
            className="w-full h-full drop-shadow-[0_14px_24px_rgba(22,163,74,0.3)]"
            role="img"
            aria-label="Confused cartoon shopping bag mascot"
          >
            {/* Floating question marks */}
            <motion.text
              x="16"
              y="44"
              fill="#fbbf24"
              fontSize="28"
              fontWeight="900"
              animate={{ y: [44, 34, 44], rotate: [-12, 6, -12] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '24px 36px' }}
            >
              ?
            </motion.text>
            <motion.text
              x="140"
              y="38"
              fill="#38bdf8"
              fontSize="22"
              fontWeight="900"
              animate={{ y: [38, 28, 38], rotate: [10, -8, 10] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
              style={{ transformOrigin: '148px 30px' }}
            >
              ?
            </motion.text>

            {/* Bag handle */}
            <path
              d="M62 66 C62 30, 118 30, 118 66"
              fill="none"
              stroke="#4ade80"
              strokeWidth="12"
              strokeLinecap="round"
            />

            {/* Left waving arm */}
            <motion.path
              d="M36 112 Q12 104 10 82"
              fill="none"
              stroke="#22c55e"
              strokeWidth="10"
              strokeLinecap="round"
              animate={{ rotate: [-14, 18, -14] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '36px 112px' }}
            />
            {/* Right waving arm */}
            <motion.path
              d="M144 112 Q168 122 170 100"
              fill="none"
              stroke="#22c55e"
              strokeWidth="10"
              strokeLinecap="round"
              animate={{ rotate: [16, -14, 16] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '144px 112px' }}
            />

            {/* Bag body */}
            <rect
              x="34"
              y="62"
              width="112"
              height="104"
              rx="24"
              fill="#16a34a"
              stroke="#86efac"
              strokeWidth="4"
            />
            {/* Top fold shine */}
            <rect x="46" y="74" width="88" height="10" rx="5" fill="#22c55e" opacity="0.65" />

            {/* Left eye (blinking) */}
            <g>
              <circle cx="70" cy="108" r="11" fill="#ffffff" />
              <motion.circle
                cx="72"
                cy="108"
                r="5.5"
                fill="#090b0a"
                animate={{ cy: [108, 108, 105, 108], scaleY: [1, 1, 0.15, 1] }}
                transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.85, 0.92, 1] }}
              />
              <circle cx="74" cy="105" r="2" fill="#ffffff" />
            </g>

            {/* Right eye (blinking) */}
            <g>
              <circle cx="110" cy="108" r="11" fill="#ffffff" />
              <motion.circle
                cx="108"
                cy="108"
                r="5.5"
                fill="#090b0a"
                animate={{ cy: [108, 108, 105, 108], scaleY: [1, 1, 0.15, 1] }}
                transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.85, 0.92, 1] }}
              />
              <circle cx="110" cy="105" r="2" fill="#ffffff" />
            </g>

            {/* Cute rosy cheeks */}
            <ellipse cx="56" cy="126" rx="8" ry="4.5" fill="#f472b6" opacity="0.55" />
            <ellipse cx="124" cy="126" rx="8" ry="4.5" fill="#f472b6" opacity="0.55" />

            {/* Goofy wavy confused mouth */}
            <path
              d="M74 138 Q82 130 90 138 T106 138"
              fill="none"
              stroke="#090b0a"
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            {/* Little bouncing legs */}
            <motion.path
              d="M68 166 L64 186 L54 186"
              fill="none"
              stroke="#4ade80"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.path
              d="M112 166 L116 186 L126 186"
              fill="none"
              stroke="#4ade80"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={{ y: [-4, 0, -4] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>

          {/* Animated ground shadow */}
          <motion.div
            aria-hidden="true"
            animate={{ scaleX: [1, 0.72, 1], opacity: [0.45, 0.2, 0.45] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="mx-auto mt-1 w-24 h-3 rounded-full bg-black/60 blur-sm"
          />
        </motion.div>

        <motion.span
          initial={{ x: 40, opacity: 0, rotate: 14 }}
          animate={{ x: 0, opacity: 1, rotate: [6, 2, 6] }}
          transition={{
            x: { type: 'spring', stiffness: 120, damping: 12 },
            opacity: { duration: 0.4 },
            rotate: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="text-7xl sm:text-9xl font-black text-white drop-shadow-[0_6px_0_rgba(22,163,74,0.65)] leading-none"
        >
          4
        </motion.span>
      </div>

      {/* Copy */}
      <motion.div
        initial={{ y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.45 }}
        className="max-w-lg"
      >
        <span className="inline-block px-3.5 py-1 mb-3 text-xs font-bold uppercase tracking-widest rounded-full bg-primary-500/15 text-primary-300 border border-primary-500/30">
          Oops! Lost in the Aisle
        </span>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
          Even our mascot can&apos;t find this page!
        </h1>
        <p className="mt-3 text-sm sm:text-base text-gray-400 leading-relaxed">
          Looks like this link wandered off or got packed into the wrong box.
          Don&apos;t worry — let&apos;s get you back to the good stuff.
        </p>

        {/* Actions */}
        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-500 transition-all active:scale-[0.97] shadow-lg shadow-primary-600/25"
          >
            <ShoppingBag size={18} />
            Take Me Home
          </Link>
          <Link
            to="/shop"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-night-900 border border-night-700 text-gray-200 font-semibold text-sm hover:bg-white/5 transition-all active:scale-[0.97]"
          >
            Browse Shop
            <ArrowRight size={16} />
          </Link>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl text-gray-400 font-medium text-sm hover:text-white transition-colors"
          >
            <ChevronLeft size={16} />
            Go Back
          </button>
        </div>

        {/* Helpful quick links */}
        <div className="mt-8 pt-6 border-t border-night-800 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm text-gray-500">
          <span>Quick links:</span>
          <Link to="/shop?deals=true" className="text-primary-400 hover:text-primary-300 transition-colors">
            Hot Deals
          </Link>
          <Link to="/cart" className="text-primary-400 hover:text-primary-300 transition-colors">
            Your Cart
          </Link>
          <Link to="/faqs" className="text-primary-400 hover:text-primary-300 transition-colors">
            FAQs
          </Link>
          <Link to="/contact" className="text-primary-400 hover:text-primary-300 transition-colors">
            Contact Support
          </Link>
        </div>
      </motion.div>
    </section>
  )
}
