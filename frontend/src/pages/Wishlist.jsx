import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Heart, ShoppingBag, Trash2, ArrowRight } from '../components/ui/Icons'
import { useWishlist } from '../context/WishlistContext'
import { useCart } from '../context/CartContext'
import { formatCurrency } from '../utils/formatCurrency'

export default function Wishlist() {
  const { items, removeFromWishlist } = useWishlist()
  const { addToCart } = useCart()

  const handleMoveToCart = (item) => {
    addToCart(item.product, 1, item.name, item.price, item.image)
    removeFromWishlist(item.product)
    toast.success('Moved to cart')
  }

  if (items.length === 0) {
    return (
      <section className="max-w-7xl mx-auto px-4 py-16 sm:py-24 text-center">
        <div className="w-20 h-20 rounded-full bg-night-900 border border-night-700 flex items-center justify-center mx-auto mb-5">
          <Heart size={34} className="text-gray-500" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">Your wishlist is empty</h1>
        <p className="text-sm sm:text-base text-gray-400 mb-8 max-w-md mx-auto">
          Tap the heart icon on any product to save your favorites here for later.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500 transition-colors"
        >
          Explore Products
          <ArrowRight size={16} />
        </Link>
      </section>
    )
  }

  return (
    <section className="max-w-7xl mx-auto px-4 py-8 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Heart size={26} className="text-red-500" fill="currentColor" />
            My Wishlist
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {items.length} saved item{items.length === 1 ? '' : 's'}
          </p>
        </div>
        <Link
          to="/shop"
          className="text-sm font-medium text-primary-400 hover:text-primary-300 transition-colors"
        >
          Continue Shopping
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
        {items.map((item) => (
          <div
            key={item.product}
            className="bg-night-900 border border-night-700 rounded-xl overflow-hidden flex flex-col"
          >
            <Link to={`/product/${item.product}`} className="aspect-square bg-night-800 overflow-hidden block">
              <img
                src={item.image}
                alt={item.name}
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </Link>
            <div className="p-3 sm:p-4 flex flex-col flex-1">
              <Link
                to={`/product/${item.product}`}
                className="text-sm font-semibold text-white line-clamp-2 min-h-[2.5rem] hover:text-primary-400 transition-colors"
              >
                {item.name}
              </Link>
              <p className="text-base font-bold text-white mt-2 whitespace-nowrap">
                {formatCurrency(item.price)}
              </p>
              <div className="mt-3 pt-3 border-t border-night-800 flex items-center gap-2">
                <button
                  onClick={() => handleMoveToCart(item)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-primary-600 text-white text-xs font-semibold rounded-lg hover:bg-primary-500 transition-colors"
                >
                  <ShoppingBag size={14} />
                  Move to Cart
                </button>
                <button
                  onClick={() => {
                    removeFromWishlist(item.product)
                    toast.success('Removed from wishlist')
                  }}
                  aria-label="Remove from wishlist"
                  className="p-2 border border-night-700 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
