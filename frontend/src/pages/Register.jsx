import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Eye, EyeOff, UserPlus, Mail, ArrowRight } from '../components/ui/Icons'
import { useAuth } from '../context/AuthContext'
import { authService } from '../services/authService'
import GoogleSignInButton from '../components/auth/GoogleSignInButton'

export default function Register() {
  const { applyAuthenticatedUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [step, setStep] = useState('details') // 'details' | 'otp'
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [otp, setOtp] = useState('')
  const [infoMessage, setInfoMessage] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    setStep('details')
    setForm({ name: '', email: '', password: '', confirmPassword: '' })
    setOtp('')
    setInfoMessage(null)
    setError(null)
  }, [location.pathname])

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleRequestOtp = async (e) => {
    e.preventDefault()
    setError(null)

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      const res = await authService.requestRegistrationOtp({
        name: form.name,
        email: form.email,
        password: form.password,
      })
      setInfoMessage(res.data?.message || 'Verification OTP sent to your email.')
      setStep('otp')
      toast.success('OTP sent to your email')
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send verification OTP')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await authService.verifyRegistrationOtp({
        email: form.email,
        otp: otp.trim(),
      })
      applyAuthenticatedUser(res.data.user)
      toast.success('Account verified and created!')
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid verification code')
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    setError(null)
    setResending(true)
    try {
      const res = await authService.requestRegistrationOtp({
        name: form.name,
        email: form.email,
        password: form.password,
      })
      setInfoMessage(res.data?.message || 'A new OTP has been sent to your email.')
      toast.success('New OTP sent')
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resend OTP')
    } finally {
      setResending(false)
    }
  }

  return (
    <section className="max-w-md mx-auto px-4 py-10 sm:py-12 lg:py-20">
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          {step === 'otp' ? 'Verify your email' : 'Create account'}
        </h1>
        <p className="text-sm sm:text-base text-gray-500 mt-2">
          {step === 'otp'
            ? `Enter the 6-digit OTP sent to ${form.email}`
            : 'Join us and start shopping'}
        </p>
      </div>

      <div className="bg-night-900 rounded-2xl border border-night-700 p-5 sm:p-8 shadow-sm">
        {step === 'details' ? (
          <>
            <div className="mb-5">
              <GoogleSignInButton label="Continue with Gmail" />
            </div>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-night-700" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-night-900 px-3 text-gray-500">or register with email</span>
              </div>
            </div>

            <form onSubmit={handleRequestOtp} className="space-y-4 sm:space-y-5" autoComplete="off">
              {error && (
                <div className="px-4 py-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={update('name')}
                  className="w-full px-4 py-2.5 border border-night-700 rounded-xl text-sm bg-night-950 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow"
                  placeholder="John Doe"
                  autoComplete="name"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-gray-300 mb-1.5">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={update('email')}
                  className="w-full px-4 py-2.5 border border-night-700 rounded-xl text-sm bg-night-950 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow"
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-gray-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={form.password}
                    onChange={update('password')}
                    className="w-full px-4 py-2.5 pr-11 border border-night-700 rounded-xl text-sm bg-night-950 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow"
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={6}
                  value={form.confirmPassword}
                  onChange={update('confirmPassword')}
                  className="w-full px-4 py-2.5 border border-night-700 rounded-xl text-sm bg-night-950 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow"
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-500 transition-colors active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Mail size={18} />
                )}
                {loading ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-5" autoComplete="off">
            {infoMessage && (
              <div className="px-4 py-3 bg-primary-500/10 border border-primary-500/20 text-primary-300 text-sm rounded-xl">
                {infoMessage}
              </div>
            )}
            {error && (
              <div className="px-4 py-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="otp-code" className="block text-sm font-medium text-gray-300 mb-1.5">
                6-Digit Verification Code
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-4 py-3 border border-night-700 rounded-xl text-center text-xl font-bold tracking-[0.4em] bg-night-950 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow"
                placeholder="000000"
                autoComplete="one-time-code"
              />
              <p className="text-xs text-gray-500 mt-2">
                Code expires in 10 minutes. Check your spam folder if you don&apos;t see it.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-500 transition-colors active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <UserPlus size={18} />
              )}
              {loading ? 'Verifying...' : 'Verify & Create Account'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep('details')
                  setOtp('')
                  setError(null)
                }}
                className="text-gray-400 hover:text-gray-200 transition-colors"
              >
                Change email
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending}
                className="inline-flex items-center gap-1 text-primary-400 font-medium hover:text-primary-300 disabled:opacity-50 transition-colors"
              >
                {resending ? 'Resending...' : 'Resend OTP'}
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-400 font-medium hover:text-primary-300">
            Sign in
          </Link>
        </p>
      </div>
    </section>
  )
}
