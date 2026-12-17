'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createClient, US_STATES } from '@/lib/supabase'
import Link from 'next/link'
import { campaign, type PracticeSnapshot, type registrationPhase } from '@/lib/preseason'
import PracticeDashboard from './PracticeDashboard'

type Props = {
  displayName?: string
  preview?: boolean
  phase: ReturnType<typeof registrationPhase>
  stateCode: string | null
  children?: ReactNode
  invite?: ReactNode
}

export type PracticeRequest = (
  action: 'read' | 'join' | 'save' | 'remove', id?: string, reps?: number, day?: string
) => Promise<PracticeSnapshot>

const accountRequest: PracticeRequest = async (action, id, reps, day) => {
  const { data, error } = await createClient().rpc('preseason', {
    p_year: campaign.year, p_action: action, p_id: id, p_reps: reps, p_day: day,
  })
  if (error || !data) throw error
  return data
}

export default function Preseason(props: Props) {
  return <PracticePanel {...props} send={accountRequest} />
}

export function PracticePanel({ phase, stateCode, children, invite, send, displayName, preview }: Props & { send: PracticeRequest }) {
  const [snapshot, setSnapshot] = useState<PracticeSnapshot>()
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const historyRef = useRef<HTMLDetailsElement>(null)
  const practice = phase === 'practice'
  const archive = phase === 'archive'

  const request = useCallback(async (...args: Parameters<PracticeRequest>) => {
    if (locked.current) return false
    locked.current = true
    setBusy(true)
    try {
      setSnapshot(await send(...args))
      setError(false)
      return true
    } catch {
      setError(true)
      return false
    } finally {
      locked.current = false
      setBusy(false)
    }
  }, [send])

  useEffect(() => {
    const refresh = () => void request('read')
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [request])

  const total = snapshot?.sets.reduce((sum, row) => sum + row.count, 0) ?? 0
  const enrolled = snapshot?.registered
  const canLog = practice && enrolled
  const hasHistory = total > 0
  // Start compact on desktop, without overriding later user toggles on refresh.
  useEffect(() => {
    if (!preview && historyRef.current && window.matchMedia?.('(min-width: 1024px)').matches) {
      historyRef.current.open = false
    }
  }, [canLog, hasHistory, preview])
  const history = (
    <details ref={historyRef} className={canLog ? 'card px-5 py-2 mb-8' : 'mt-3'} open={!!canLog}>
      <summary className="cursor-pointer py-3 font-semibold">
        Practice history · {total.toLocaleString()} push-ups
      </summary>
      <ul className="max-h-64 overflow-auto divide-y divide-white/10">
        {snapshot?.sets.map(row => (
          <li className="flex flex-wrap items-center gap-2 py-1 tabular-nums" key={row.id}>
            <strong>{row.count} reps</strong>
            <time className="text-sm text-white/70" dateTime={row.date}>{new Date(row.date).toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' })}</time>
            {canLog && <button type="button" className="ml-auto py-3 underline" disabled={busy}
              onClick={() => confirm('Remove this practice set?') && void request('remove', row.id)}>Remove</button>}
          </li>
        ))}
      </ul>
    </details>
  )

  return (
    <>
      {error && <p className="mb-4 text-red-300" role="alert">Couldn’t confirm your changes. <button className="underline" disabled={busy}
          onClick={() => void request('read')}>Refresh your registration and sets</button></p>}
      {canLog && snapshot && (
        <PracticeDashboard displayName={displayName || 'Patriot'} preview={preview}
          invite={invite} sets={snapshot.sets} busy={busy} history={total ? history : null}
          save={(id, reps, day) => request('save', id, reps, day)} />
      )}
      {!canLog && (!archive || error || !!total) && <section className="card mb-8 p-6 sm:p-8">
        <div className="app-eyebrow mb-2">July {campaign.year} · {stateCode && US_STATES[stateCode]}</div>
        {!snapshot && !error && <p>Checking registration…</p>}
        {snapshot && !archive && !enrolled && <>
          <h1 className="font-bebas text-4xl">Join the July challenge</h1>
          <p className="mb-5 text-white/80">1,776 push-ups from July 1–31. {practice && 'Start practicing now. Your July score starts at zero.'}</p>
          {stateCode && <button className="btn-gold px-6 py-3" disabled={busy} onClick={() => void request('join')}>Register for July {campaign.year}</button>}
        </>}
        {enrolled && !practice && !archive && <p>You’re registered for July {campaign.year}.</p>}
        {!!total && history}
      </section>}
      {!enrolled && invite}
      {archive && snapshot && !enrolled && <p>Registration is closed. <Link href="/leaderboard" className="text-liberty-gold">View the standings</Link></p>}
      {enrolled && !practice && children}
    </>
  )
}
