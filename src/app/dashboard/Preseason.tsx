'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createClient, US_STATES } from '@/lib/supabase'
import type { PracticeSnapshot, registrationPhase } from '@/lib/preseason'

type Props = {
  phase: ReturnType<typeof registrationPhase>
  stateCode: string | null
  children?: ReactNode
}

export type PracticeRequest = (
  action: 'read' | 'join' | 'save' | 'remove', id?: string, reps?: number
) => Promise<PracticeSnapshot>

const accountRequest: PracticeRequest = async (action, id, reps) => {
  const { data, error } = await createClient().rpc('preseason', {
    p_year: 2027, p_action: action, p_id: id, p_reps: reps,
  })
  if (error || !data) throw error
  return data
}

export default function Preseason(props: Props) {
  return <PracticePanel {...props} send={accountRequest} />
}

export function PracticePanel({ phase, stateCode, children, send }: Props & { send: PracticeRequest }) {
  const [snapshot, setSnapshot] = useState<PracticeSnapshot>()
  const [count, setCount] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = useRef<string>()
  const locked = useRef(false)
  const practice = phase === 'practice'
  const archive = phase === 'archive'

  const request = useCallback(async (...args: Parameters<PracticeRequest>) => {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    try {
      setSnapshot(await send(...args))
      setError(false)
      if (args[0] === 'save') {
        pending.current = undefined
        setCount('')
      }
    } catch {
      setError(true)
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
  const history = (
    <details className="mt-5" open={!!canLog}>
      <summary className="cursor-pointer py-3 font-semibold">
        Practice history · {total.toLocaleString()} push-ups
      </summary>
      <ul className="max-h-96 overflow-auto divide-y divide-white/10">
        {snapshot?.sets.map(row => (
          <li className="flex flex-wrap items-center gap-2 py-2 tabular-nums" key={row.id}>
            <strong>{row.count} reps</strong>
            <time className="text-sm text-white/70" dateTime={row.date}>{new Date(row.date).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>
            {canLog && <button type="button" className="ml-auto py-3 underline" disabled={busy}
              onClick={() => confirm('Remove this practice set?') && void request('remove', row.id)}>Remove</button>}
          </li>
        ))}
      </ul>
    </details>
  )

  return (
    <>
      {(!archive || error || !!total) && <section className="card mb-8 p-6 sm:p-8">
        <div className="app-eyebrow mb-2">July 2027 · {stateCode && US_STATES[stateCode]}</div>
        {error && <p role="alert">Couldn’t confirm your changes. <button className="underline" disabled={busy}
          onClick={() => void request('read')}>Refresh your registration and sets</button></p>}
        {!snapshot && !error && <p>Checking registration…</p>}
        {snapshot && !archive && !enrolled && <>
          <h1 className="font-bebas text-4xl">Join the July challenge</h1>
          <p className="mb-5 text-white/80">1,776 push-ups from July 1–31. {practice && 'Start practicing now. Your July score starts at zero.'}</p>
          {stateCode && <button className="btn-gold px-6 py-3" disabled={busy} onClick={() => void request('join')}>Register for July 2027</button>}
        </>}
        {canLog && <>
          <h1 className="font-bebas text-5xl tabular-nums" aria-live="polite">{total.toLocaleString()} practice reps</h1>
          <p className="mt-2 text-white/80">You’re registered. Your official score starts at zero July 1 at midnight Eastern. Your practice history stays here.</p>
          <form className="mt-6" onSubmit={event => {
            event.preventDefault()
            pending.current ??= crypto.randomUUID()
            void request('save', pending.current, Number(count))
          }}>
            <label htmlFor="reps" className="block mb-2">Push-ups in this set</label>
            <div className="flex flex-wrap gap-3">
              <input className="input flex-1 min-w-32" id="reps" type="number" inputMode="numeric" min="1" max="500"
                required disabled={busy} placeholder="1–500" value={count}
                onChange={event => { pending.current = undefined; setCount(event.target.value) }} />
              <button className="btn-gold px-6 py-3" disabled={busy || !count}>Save practice set</button>
            </div>
          </form>
        </>}
        {enrolled && !practice && !archive && <p>You’re registered for July 2027.</p>}
        {!!total && history}
      </section>}
      {(archive || (enrolled && !practice)) && children}
    </>
  )
}
