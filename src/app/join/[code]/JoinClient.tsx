'use client'

import Brand from '@/components/Brand'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { createClient, isValidStateCode, type TablesUpdate } from '@/lib/supabase'
import { clearPendingSignup, generateDisplayName, readPendingSignup } from '@/lib/onboarding'

type JoinState = 'loading' | 'ready' | 'needs-auth' | 'joining' | 'joined' | 'error'

interface JoinClientProps {
  year: number
  contestName: string | null
  participantCount: number
}

export default function JoinClient({ year, contestName, participantCount }: JoinClientProps) {
  const params = useParams()
  const router = useRouter()
  const inviteCode = String(params.code || '').trim().toUpperCase()

  const [state, setState] = useState<JoinState>('loading')
  const [message, setMessage] = useState('Checking your invite...')

  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => {
    const joinFromInvite = async () => {
      const supabase = createClient()

      if (!inviteCode) {
        setState('error')
        setMessage('That invite link is missing a code.')
        return
      }

      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        setState('needs-auth')
        setMessage('Sign up or sign in to confirm your place on this crew.')
        return
      }

      if (!confirmed) {
        setState('ready')
        setMessage('Practice stays private. Only official July reps count.')
        return
      }
      setState('joining')
      setMessage('Adding you to the crew...')

      const pendingSignup = readPendingSignup()
      if (pendingSignup && isValidStateCode(pendingSignup.stateCode)) {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, display_name, state_code')
          .eq('id', user.id)
          .single()

        const profileUpdates: TablesUpdate<'profiles'> = {}
        if (!profile?.display_name) {
          profileUpdates.display_name = pendingSignup.displayName || generateDisplayName(pendingSignup.stateCode)
        }
        if (!profile?.state_code) {
          profileUpdates.state_code = pendingSignup.stateCode
        }

        if (profileError?.code === 'PGRST116') {
          await supabase
            .from('profiles')
            .insert({
              id: user.id,
              email: user.email,
              display_name: profileUpdates.display_name,
              state_code: profileUpdates.state_code,
            })
        } else if (Object.keys(profileUpdates).length > 0) {
          await supabase
            .from('profiles')
            .update(profileUpdates)
            .eq('id', user.id)
        }

        clearPendingSignup()
      }

      const { data: contest, error } = await supabase.rpc('enter_crew', {
        p_year: year, p_code: inviteCode,
      })

      if (error || !contest) {
        setState('error')
        setMessage(error?.message?.includes('Invalid invite code') ? 'That invite code is not valid.' : 'Could not join this crew. Try again from the crews page.')
        return
      }

      setState('joined')
      setMessage(`You are in ${contest.name}.`)
      router.replace(`/crews/${contest.id}`)
    }

    joinFromInvite()
  }, [inviteCode, router, confirmed, year])

  const next = `/join/${encodeURIComponent(inviteCode)}`

  return (
    <main className="auth-page">
      <header className="conversion-nav">
        <Brand />
      </header>

      <section className="auth-shell auth-shell-center">
        <div className="auth-card">
          <div className="text-center mb-7">
            <div className="app-eyebrow justify-center mb-3">
              {contestName ? 'You are invited to' : 'Crew invite'}
            </div>
            <h1 className="app-title text-5xl">{contestName || 'Join the board'}</h1>
            {contestName && participantCount > 0 && (
              <p className="text-liberty-gold text-xs font-bold uppercase tracking-[0.15em] mt-3">
                {participantCount} {participantCount === 1 ? 'patriot' : 'patriots'} already on the board
              </p>
            )}
            <p className="text-white/60 mt-3">{message}</p>
          </div>

          <p className="text-center text-xs text-white/40 uppercase tracking-[0.15em] mb-6" aria-live="polite">
            Invite code: <span className="font-mono text-white/70">{inviteCode || 'Missing'}</span>
          </p>

          {state === 'ready' && (
            <button className="btn-gold w-full py-3" onClick={() => setConfirmed(true)}>Join crew for {year}</button>
          )}
          {state === 'needs-auth' && (
            <div className="flex flex-col gap-3">
              <Link href={`/signup?next=${encodeURIComponent(next)}`} className="btn-gold w-full py-3 text-center">
                Join with this invite
              </Link>
              <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn-secondary w-full py-3 text-center">
                I already have an account
              </Link>
            </div>
          )}

          {(state === 'loading' || state === 'joining' || state === 'joined') && (
            <div className="auth-success" role="status">
              {message}
            </div>
          )}

          {state === 'error' && (
            <div className="space-y-4">
              <div className="auth-error" role="alert">
                {message}
              </div>
              <Link href="/crews" className="btn-secondary w-full py-3 text-center">
                Browse crews
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
