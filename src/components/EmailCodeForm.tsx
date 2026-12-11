'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { isPlausibleEmailCode, normalizeEmailCode } from '@/lib/auth-providers'

interface EmailCodeFormProps {
  email: string
  onVerified: () => void
}

// Shown after a sign-in email is sent. The same email carries a link and a
// one-time code; typing the code signs in on this device even when a work
// inbox's link scanner has already used up the link.
export default function EmailCodeForm({ email, onVerified }: EmailCodeFormProps) {
  const [code, setCode] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!isPlausibleEmailCode(code) || verifying) {
      setError('Enter the code from the email.')
      return
    }

    setError(null)
    setVerifying(true)
    const supabase = createClient()
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code,
      type: 'email',
    })

    if (verifyError) {
      setError(
        verifyError.message.toLowerCase().includes('expired')
          ? 'That code expired. Send a new email and use the newest code.'
          : 'That code did not work. Check it and try again, or send a new email.'
      )
      setVerifying(false)
      return
    }

    onVerified()
  }

  return (
    <form onSubmit={handleSubmit} className="auth-email-form auth-code-form">
      <label className="auth-label" htmlFor="email-code">
        Or type the code from the email
      </label>
      <input
        id="email-code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        value={code}
        onChange={(event) => {
          setCode(normalizeEmailCode(event.target.value))
          setError(null)
        }}
        className="input auth-code-input"
        placeholder="123456"
        aria-describedby={error ? 'email-code-error' : undefined}
      />
      <button
        type="submit"
        disabled={verifying || !isPlausibleEmailCode(code)}
        className="btn-gold w-full py-3 disabled:opacity-50"
      >
        {verifying ? 'Checking code...' : 'Sign in with code'}
      </button>
      {error && (
        <div id="email-code-error" className="auth-error" role="alert">
          {error}
        </div>
      )}
    </form>
  )
}
