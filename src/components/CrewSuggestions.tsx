'use client'

import { useState } from 'react'
import { ReturningCrew, type CrewHistory } from './CrewHistory'

export default function CrewSuggestions({ crews, year, userId, pending, join }: {
  crews: CrewHistory[]; year: number; userId: string; pending: string; join: (code: string) => void
}) {
  // Only the previous roster ID is stored. A dismissal never writes a membership.
  const key = `libertylift.hidden-crews.${userId}.${year}`
  const [hidden, setHidden] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []
    } catch { return [] }
  })
  const [temporary, setTemporary] = useState(false)
  const available = crews.filter(c => !c.current && c.previous && c.roster)
  const dismissed = available.filter(c => hidden.includes(c.previous!))
  if (!available.length) return null

  function update(ids: string[]) {
    setHidden(ids)
    try {
      localStorage.setItem(key, JSON.stringify(ids))
      setTemporary(false)
    } catch { setTemporary(true) }
  }

  return <section className="crew-list mb-8">
    <h2 className="font-bebas text-3xl mb-3">Rejoin your crews</h2>
    {available.filter(c => !hidden.includes(c.previous!)).map(c =>
      <ReturningCrew key={c.code} crew={c} year={year} pending={pending} join={() => join(c.code)}
        dismiss={() => update([...hidden, c.previous!])} />
    )}
    {dismissed.length > 0 && <details className="card p-4">
      <summary className="cursor-pointer font-semibold">Hidden for {year} ({dismissed.length})</summary>
      <p className="text-sm text-white/70 my-3">
        {temporary ? 'Hidden until you leave this page.' : 'Hidden on this device only.'} Past results and invite links stay available.
      </p>
      {dismissed.map(c => <div key={c.code} className="flex items-center justify-between gap-3 border-t border-white/15">
        <span className="break-words min-w-0">{c.name}</span>
        <button className="min-h-11 text-liberty-gold font-semibold" onClick={() => update(hidden.filter(id => id !== c.previous))}>Restore</button>
      </div>)}
    </details>}
    {temporary && <p role="status">This browser couldn’t save your preference.</p>}
  </section>
}
