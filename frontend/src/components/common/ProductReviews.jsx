import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Star } from '../ui/Icons'
import { productService } from '../../services/productService'
import { useAuth } from '../../context/AuthContext'

export default function ProductReviews({ productId, onSummaryChange }) {
  const { user } = useAuth()
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [rating, setRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadReviews = useCallback(async () => {
    if (!productId) return
    setLoading(true)
    try {
      const res = await productService.getReviews(productId)
      setReviews(res.data || [])
    } catch {
      setReviews([])
    } finally {
      setLoading(false)
    }
  }, [productId])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await productService.submitReview(productId, { rating, comment })
      toast.success('Review submitted!')
      setComment('')
      if (onSummaryChange && res.data) {
        onSummaryChange({ rating: res.data.rating, numReviews: res.data.numReviews })
      }
      await loadReviews()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit review')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mt-12 pt-10 border-t border-night-800">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          Customer Reviews ({reviews.length})
        </h2>
      </div>

      {/* Write a Review */}
      <div className="bg-night-900 border border-night-700 rounded-2xl p-5 sm:p-6 mb-8">
        {user ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="text-sm font-medium text-gray-300 mb-2">Your Rating</p>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= (hoverRating || rating)
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1 transition-transform hover:scale-110"
                      aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                    >
                      <Star
                        size={24}
                        fill={active ? 'currentColor' : 'none'}
                        className={active ? 'text-amber-400' : 'text-gray-600'}
                      />
                    </button>
                  )
                })}
                <span className="ml-2 text-xs text-gray-400">{rating}/5</span>
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-sm font-medium text-gray-300 mb-1.5">
                Your Review
              </label>
              <textarea
                id="review-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what you liked or didn't like about this product..."
                maxLength={1000}
                className="w-full px-4 py-2.5 bg-night-950 border border-night-700 rounded-xl text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        ) : (
          <p className="text-sm text-gray-400">
            Please{' '}
            <Link to="/login" className="text-primary-400 font-medium hover:text-primary-300">
              sign in
            </Link>{' '}
            to leave a review.
          </p>
        )}
      </div>

      {/* Reviews List */}
      {loading ? (
        <p className="text-sm text-gray-500">Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-gray-500">
          No customer reviews yet. Be the first to review this product!
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-night-900 border border-night-700 rounded-2xl p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{rev.userName}</span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        fill={s <= rev.rating ? 'currentColor' : 'none'}
                        className={s <= rev.rating ? 'text-amber-400' : 'text-gray-600'}
                      />
                    ))}
                  </div>
                </div>
                <span className="text-xs text-gray-500">
                  {new Date(rev.updatedAt || rev.createdAt).toLocaleDateString()}
                </span>
              </div>
              {rev.comment && (
                <p className="text-sm text-gray-300 leading-relaxed">{rev.comment}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
