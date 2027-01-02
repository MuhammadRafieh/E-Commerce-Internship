import { useEffect, useState } from 'react'
import { useNavigate, Link, useLocation } from 'react-router-dom'
import { authService } from '../services/authService'
import { useAuth } from '../context/AuthContext'

export default function AuthCallback() {
  const navigate = useNavigate()
  const location = useLocation()
  const { applyAuthenticatedUser } = useAuth()
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const params = new URLSearchParams(location.search)
        const oauthError = params.get('error_description') || params.get('error')
        if (oauthError) {
          throw new Error(oauthError)
        }

        const verifier = params.get('neon_auth_session_verifier')
        let exchangeRes

        if (verifier) {
          // Server-to-server exchange avoids cross-origin third-party cookie blocks
          exchangeRes = await authService.exchangeNeonVerifier(verifier)
        } else {
          // Fallback if browser already holds a Neon Auth cookie
          const cfgRes = await authService.getNeonConfig()
          const baseUrl = cfgRes.data?.baseUrl?.replace(/\/+$/, '')
          if (!cfgRes.data?.enabled || !baseUrl) {
            throw new Error('Gmail sign-in is not configured.')
          }
          const tokenRes = await fetch(`${baseUrl}/token`, {
            credentials: 'include',
          })
          const tokenData = await tokenRes.json().catch(() => ({}))
          if (!tokenRes.ok || !tokenData?.token) {
            throw new Error(
              'Could not complete Gmail sign-in. Your browser may have blocked third-party cookies — please try again.',
            )
          }
          exchangeRes = await authService.exchangeNeonToken(tokenData.token)
        }

        if (!active) return
        applyAuthenticatedUser(exchangeRes.data.user)
        navigate('/', { replace: true })
      } catch (err) {
        if (!active) return
        setError(err.response?.data?.message || err.message || 'Sign-in failed.')
      }
    })()

    return () => {
      active = false
    }
  }, [applyAuthenticatedUser, location.search, navigate])

  return (
    <section className="max-w-md mx-auto px-4 py-16 text-center">
      {error ? (
        <div className="bg-night-900 border border-night-700 rounded-2xl p-6 space-y-4">
          <h1 className="text-xl font-bold text-white">Gmail sign-in failed</h1>
          <p className="text-sm text-red-400">{error}</p>
          <Link
            to="/login"
            className="inline-flex px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="w-8 h-8 border-2 border-night-600 border-t-primary-500 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-gray-400">Finishing Gmail sign-in...</p>
        </div>
      )}
    </section>
  )
}
