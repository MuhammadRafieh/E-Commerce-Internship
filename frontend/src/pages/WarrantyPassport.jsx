import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Shield, Check, X, ChevronLeft } from '../components/ui/Icons'
import { orderService } from '../services/orderService'
import { formatCurrency } from '../utils/formatCurrency'

export default function WarrantyPassport({ mode = 'card' }) {
  const { orderId, code } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    const req =
      mode === 'verify'
        ? orderService.verifyWarrantyCode(code)
        : orderService.getOrderWarranty(orderId)

    req
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Warranty record could not be verified'))
      .finally(() => setLoading(false))
  }, [mode, orderId, code])

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-gray-400 mt-4">Verifying warranty passport...</p>
      </div>
    )
  }

  if (error || !data?.authentic) {
    return (
      <section className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-night-900 border border-red-500/30 rounded-2xl p-8 space-y-4">
          <div className="w-14 h-14 rounded-full bg-red-500/15 text-red-400 flex items-center justify-center mx-auto">
            <X size={28} />
          </div>
          <h1 className="text-2xl font-bold text-white">Verification Failed</h1>
          <p className="text-sm text-red-300">{error || 'Invalid or tampered warranty code.'}</p>
          <Link
            to="/"
            className="inline-flex px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500"
          >
            Back to Store
          </Link>
        </div>
      </section>
    )
  }

  const verifyUrl = `${window.location.origin}/verify-warranty/${data.code}`
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(verifyUrl)}`

  return (
    <section className="max-w-2xl mx-auto px-4 py-8 sm:py-12">
      <Link
        to={mode === 'verify' ? '/' : '/orders'}
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-200 mb-6 print:hidden"
      >
        <ChevronLeft size={16} />
        {mode === 'verify' ? 'Back to Store' : 'Back to My Orders'}
      </Link>

      <div className="bg-gradient-to-br from-night-900 via-night-900 to-emerald-950/50 border border-primary-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-night-700">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-500/20 border border-primary-500/40 text-primary-300 text-xs font-bold uppercase tracking-wider mb-3">
              <Check size={13} />
              Authentic · {data.active ? 'Warranty Active' : 'Warranty Expired'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
              <Shield size={26} className="text-primary-400 shrink-0" />
              Digital Warranty Passport
            </h1>
            <p className="text-sm text-gray-400 mt-1">Order {data.orderRef}</p>
          </div>

          <div className="bg-white p-2.5 rounded-2xl shrink-0 self-start">
            <img
              src={qrSrc}
              alt="Warranty Verification QR Code"
              className="w-28 h-28 sm:w-32 sm:h-32"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-6 border-b border-night-700 text-sm">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider">Purchase Date</p>
            <p className="font-semibold text-white mt-0.5">
              {new Date(data.purchaseDate).toLocaleDateString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider">Valid Until</p>
            <p className="font-semibold text-white mt-0.5">
              {new Date(data.expiresAt).toLocaleDateString()}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs text-gray-500 uppercase tracking-wider">Days Remaining</p>
            <p className={`font-bold mt-0.5 ${data.active ? 'text-primary-400' : 'text-red-400'}`}>
              {data.daysRemaining} / {data.warrantyDays} days
            </p>
          </div>
        </div>

        <div className="py-6 space-y-3">
          <p className="text-xs text-gray-500 uppercase tracking-wider">Covered Products</p>
          {data.items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 bg-night-950/70 border border-night-800 rounded-xl p-3">
              <img
                src={item.image}
                alt={item.name}
                className="w-12 h-12 rounded-lg object-cover bg-night-800 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">{item.name}</p>
                <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
              </div>
              <span className="text-sm font-semibold text-white whitespace-nowrap">
                {formatCurrency(item.price * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-night-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] font-mono text-gray-500 break-all">
            HMAC Code: {data.code}
          </p>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-primary-600 text-white text-xs font-semibold rounded-xl hover:bg-primary-500 print:hidden shrink-0"
          >
            Print Passport
          </button>
        </div>
      </div>
    </section>
  )
}
