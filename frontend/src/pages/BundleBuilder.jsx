import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ShoppingBag, Search, ArrowRight, Percent } from '../components/ui/Icons'
import api from '../services/api'
import { useCart } from '../context/CartContext'
import { formatCurrency } from '../utils/formatCurrency'

const PRESETS = [
  { goal: 'Work-from-home desk setup', budget: 250 },
  { goal: 'Coffee lover gift set', budget: 120 },
  { goal: 'Fitness & gym starter kit', budget: 250 },
  { goal: 'Skincare self-care bundle', budget: 100 },
  { goal: 'Developer coding essentials', budget: 220 },
]

export default function BundleBuilder() {
  const { addToCart } = useCart()
  const navigate = useNavigate()
  const [goal, setGoal] = useState('')
  const [budget, setBudget] = useState(250)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const runBundle = async (nextGoal = goal, nextBudget = budget) => {
    setError(null)
    setLoading(true)
    try {
      const res = await api.post('/ai/bundle', {
        goal: String(nextGoal).trim(),
        budget: Number(nextBudget),
      })
      setResult(res.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not build bundle')
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    runBundle()
  }

  const handleAddBundle = () => {
    if (!result?.items?.length) return
    for (const p of result.items) {
      addToCart(p.id, 1, p.name, p.price, p.image)
    }
    toast.success(`Added ${result.items.length} bundle items to cart!`)
    navigate('/cart')
  }

  return (
    <section className="max-w-5xl mx-auto px-4 py-8 sm:py-12">
      <div className="text-center max-w-2xl mx-auto mb-8">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-500/15 border border-primary-500/30 text-primary-300 text-xs font-semibold uppercase tracking-wider mb-3">
          <Percent size={13} />
          AI Goal-Based Shopping · 5% Bundle Savings
        </span>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
          Smart Budget Bundle Builder
        </h1>
        <p className="mt-2 text-sm sm:text-base text-gray-400">
          Tell us what you need and your maximum budget. We pick real in-stock products from Neon Postgres and save you 5% on bundles of 2+ items.
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-night-900 border border-night-700 rounded-2xl p-5 sm:p-6 mb-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-3">
            <label htmlFor="bundle-goal" className="block text-sm font-medium text-gray-300 mb-1.5">
              What are you shopping for?
            </label>
            <div className="relative">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                id="bundle-goal"
                type="text"
                required
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Work-from-home desk setup"
                className="w-full pl-10 pr-4 py-2.5 bg-night-950 border border-night-700 rounded-xl text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bundle-budget" className="block text-sm font-medium text-gray-300 mb-1.5">
              Max Budget (Rs)
            </label>
            <input
              id="bundle-budget"
              type="number"
              min={10}
              step={1}
              required
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full px-4 py-2.5 bg-night-950 border border-night-700 rounded-xl text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-500 mr-1">Try:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.goal}
              type="button"
              onClick={() => {
                setGoal(preset.goal)
                setBudget(preset.budget)
                runBundle(preset.goal, preset.budget)
              }}
              className="px-3 py-1 rounded-full text-xs bg-night-800 border border-night-700 text-gray-300 hover:text-primary-300 hover:border-primary-500/40 transition-colors"
            >
              {preset.goal} (Rs {preset.budget})
            </button>
          ))}
        </div>

        {error && (
          <div className="px-4 py-2.5 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500 transition-colors disabled:opacity-50"
          >
            {loading ? 'Building bundle...' : 'Build My Bundle'}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>

      {/* Bundle Result */}
      {result && (
        <div className="bg-night-900 border border-night-700 rounded-2xl p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Recommended Bundle</h2>
            <p className="text-sm text-gray-400 mt-1">{result.rationale}</p>
          </div>

          {result.items.length > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {result.items.map((item) => (
                  <Link
                    key={item.id}
                    to={`/product/${item.id}`}
                    className="bg-night-950 border border-night-700 rounded-xl overflow-hidden hover:border-primary-500/40 transition-colors"
                  >
                    <div className="aspect-square bg-night-800 overflow-hidden">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] uppercase tracking-wider text-primary-400 truncate">
                        {item.category}
                      </p>
                      <h3 className="text-sm font-semibold text-white line-clamp-2 min-h-[2.5rem] mt-0.5">
                        {item.name}
                      </h3>
                      <p className="text-sm font-bold text-white mt-1.5 whitespace-nowrap">
                        {formatCurrency(item.price)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>

              <div className="bg-night-950 border border-night-700 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-4 text-gray-400">
                    <span>Subtotal: <strong className="text-gray-200">{formatCurrency(result.subtotal)}</strong></span>
                    {result.discount > 0 && (
                      <span className="text-green-400">
                        5% Bundle Off: <strong>-{formatCurrency(result.discount)}</strong>
                      </span>
                    )}
                  </div>
                  <p className="text-base sm:text-lg font-bold text-white">
                    Bundle Total: {formatCurrency(result.total)}{' '}
                    <span className="text-xs font-normal text-primary-400">
                      (Rs {result.remaining.toFixed(2)} under budget)
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddBundle}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500 transition-colors active:scale-[0.97]"
                >
                  <ShoppingBag size={18} />
                  Add Whole Bundle to Cart
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}
