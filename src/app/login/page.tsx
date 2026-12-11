'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { postAuthLanding } from '@/lib/dates'
import { isNativeApp, nativeAuthRedirect, openNativeOAuth } from '@/lib/native-auth'
import { OAUTH_PROVIDER_LABEL, oauthOptions, type OAuthProvider } from '@/lib/auth-providers'
import { canUseMicrosoftSignIn } from '@/lib/flags'
import EmailCodeForm from '@/components/EmailCodeForm'
import MicrosoftMark from '@/components/MicrosoftMark'

// An explicit ?next, or null when there isn't a usable one. Callers decide
// what to fall back to: signing in falls back to the war room while the blitz
// is on, but the "join instead" link below must keep pointing new patriots at
// /dashboard, which is where signup writes their state and handle.
function getSafeNext(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//')) {
    return null
  }

  return next
}

function getLoginErrorMessage(message: string) {
  if (message.toLowerCase().includes('signups not allowed for otp')) {
    return 'No account found for that email. Join first, then use sign in next time.'
  }

  return message
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [nextPath, setNextPath] = useState('/dashboard')
  const [loadingProvider, setLoadingProvider] = useState<OAuthProvider | 'email' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [emailSent, setEmailSent] = useState(false)
  const showMicrosoft = canUseMicrosoftSignIn()
  const supabase = createClient()

  // Where a code sign-in lands: the same place the emailed link would.
  const codeDestination = () => {
    const explicitNext = getSafeNext(new URLSearchParams(window.location.search).get('next'))
    return explicitNext ?? postAuthLanding()
  }

  const getRedirectTo = () => {
    if (typeof window === 'undefined') return undefined

    // An explicit ?next — a squad invite, a contest link — is the page this
    // patriot was already trying to reach, so it wins and is passed through
    // untouched. Sending it without intent=login is what tells the callback to
    // honor it verbatim rather than substituting the campaign landing.
    const explicitNext = getSafeNext(new URLSearchParams(window.location.search).get('next'))
    if (explicitNext) {
      return nativeAuthRedirect(`${window.location.origin}/auth/callback?next=${encodeURIComponent(explicitNext)}`)
    }

    // No destination of their own: send the campaign landing, tagged so the
    // callback can re-resolve it if the closing bell rings between requesting
    // a magic link and opening it.
    return nativeAuthRedirect(`${window.location.origin}/auth/callback?intent=login&next=${encodeURIComponent(postAuthLanding())}`)
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setNextPath(getSafeNext(params.get('next')) ?? '/dashboard')

    const errorParam = params.get('error')
    if (errorParam === 'otp_expired') {
      setError('That sign-in link expired or was already used. Enter your email below and we will send you a fresh one.')
    } else if (errorParam) {
      setError('We could not sign you in with that link. Enter your email below to get a new one.')
    }
  }, [])

  const handleOAuthLogin = async (provider: OAuthProvider) => {
    const label = OAUTH_PROVIDER_LABEL[provider]
    setError(null)
    setEmailSent(false)
    setLoadingProvider(provider)

    const native = isNativeApp()
    const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: oauthOptions(provider, getRedirectTo(), native),
    })

    if (oauthError) {
      setError(oauthError.message)
      setLoadingProvider(null)
    } else if (native && data.url) {
      try {
        await openNativeOAuth(data.url)
        // Browser.open resolves once the sheet is presented. Re-enable the
        // controls so cancelling the provider does not strand this screen.
        setLoadingProvider(null)
      } catch {
        setError(`${label} sign-in could not be opened. Please try again or use email.`)
        setLoadingProvider(null)
      }
    } else if (native) {
      setError(`${label} sign-in could not be started. Please try again or use email.`)
      setLoadingProvider(null)
    }
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setEmailSent(false)
    setLoadingProvider('email')

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: getRedirectTo(),
        shouldCreateUser: false,
      },
    })

    if (otpError) {
      setError(getLoginErrorMessage(otpError.message))
      setLoadingProvider(null)
      return
    }

    setEmailSent(true)
    setLoadingProvider(null)
  }

  return (
    <main className="auth-page">
      <div className="native-auth-mark" aria-label="Liberty Lift 1776">
        <span>LL</span>
        <strong>Liberty Lift</strong>
      </div>
      <header className="conversion-nav">
        <Link href="/" className="flex items-center gap-3 campaign-nav-mark">
          <span className="campaign-nav-monogram">LL</span>
          <span className="campaign-nav-name">Liberty Lift / 1776</span>
        </Link>

        <div className="conversion-nav-actions">
          <Link href={`/signup?next=${encodeURIComponent(nextPath)}`} className="campaign-nav-cta">
            Join
          </Link>
        </div>
      </header>

      <section className="auth-shell auth-shell-center">
        <div className="auth-card">
          <div className="text-center mb-7">
            <div className="app-eyebrow justify-center mb-3">Welcome back</div>
            <h1 className="app-title text-5xl">Sign in</h1>
            <p className="text-white/60 mt-3">Get back to your reps and state board.</p>
          </div>

          {showMicrosoft && (
            <button
              type="button"
              onClick={() => void handleOAuthLogin('azure')}
              disabled={loadingProvider !== null}
              className="auth-google-button"
            >
              <span aria-hidden="true"><MicrosoftMark /></span>
              {loadingProvider === 'azure' ? 'Opening Microsoft...' : 'Continue with Microsoft'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleOAuthLogin('google')}
            disabled={loadingProvider !== null}
            className="auth-google-button"
          >
            <span aria-hidden="true">G</span>
            {loadingProvider === 'google' ? 'Opening Google...' : 'Continue with Google'}
          </button>

          <div className="auth-divider">
            <span>or use email</span>
          </div>

          <form onSubmit={handleEmailLogin} className="auth-email-form">
            <label className="auth-label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError(null)
                setEmailSent(false)
              }}
              className="input"
              placeholder="you@example.com"
              required
            />

            <button
              type="submit"
              disabled={loadingProvider !== null}
              className="btn-gold w-full py-3 disabled:opacity-50"
            >
              {loadingProvider === 'email' ? 'Sending link...' : 'Email me a sign-in link'}
            </button>
          </form>

          {emailSent && (
            <div className="auth-success" role="status">
              Check your email for the sign-in link.
            </div>
          )}

          {emailSent && (
            <EmailCodeForm
              email={email}
              onVerified={() => window.location.assign(codeDestination())}
            />
          )}

          {error && (
            <div className="auth-error" role="alert">
              {error}{' '}
              {error.startsWith('No account found') && (
                <Link href={`/signup?next=${encodeURIComponent(nextPath)}`} className="text-liberty-gold hover:underline">
                  Join Liberty Lift.
                </Link>
              )}
            </div>
          )}

          <p className="auth-footnote">
            New here?{' '}
            <Link href={`/signup?next=${encodeURIComponent(nextPath)}`} className="text-liberty-gold hover:underline">
              Join your state
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
