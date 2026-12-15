'use client'

import { useState } from 'react'
import StatsCard from '../dashboard/StatsCard'
import { july as officialSeason } from '@/lib/practice'
import Brand from '@/components/Brand'
import { PracticePanel, type PracticeRequest } from '../dashboard/Preseason'
import type { PracticeSnapshot } from '@/lib/preseason'

const key = `libertylift.practice-preview.${officialSeason.year}.v2`

// The preview uses the real dashboard controls with a tab-local practice log.
const previewRequest: PracticeRequest = async (action, id, reps, day) => {
  const saved = sessionStorage.getItem(key)
  const snapshot: PracticeSnapshot = saved ? JSON.parse(saved) : { registered: true, sets: [] }
  if (action === 'save' && id && reps && day && !snapshot.sets.some(row => row.id === id)) {
    snapshot.sets.unshift({ id, count: reps, day, date: day + 'T16:00:00Z' })
  }
  if (action === 'remove') snapshot.sets = snapshot.sets.filter(row => row.id !== id)
  if (action !== 'read') sessionStorage.setItem(key, JSON.stringify(snapshot))
  return snapshot
}

export default function Preview({ embedded = false }: { embedded?: boolean }) {
  const [july, setJuly] = useState(false)
  return (
    <main className={`app-surface min-h-screen px-4 pb-8 ${embedded ? '' : 'pt-8'}`}>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
          {embedded ? <strong>{july ? `July 1, ${officialSeason.year} simulation` : 'Practice preview'}</strong> : <Brand />}
          <button className="font-semibold text-sm underline underline-offset-4 min-h-11" onClick={() => setJuly(!july)}>
            {july ? 'Back to practice' : 'Preview July 1'}
          </button>
        </div>
        <p className="my-5 text-sm text-white/60">
          {!embedded && (july ? `July 1, ${officialSeason.year} simulation · ` : 'Practice preview · ')}
          Test sets stay in this tab and won’t be saved to your account.
        </p>
        <PracticePanel key={String(july)} phase={july ? 'official' : 'practice'} stateCode="MD"
          displayName="Demo" preview send={previewRequest}>
          <h1 className="app-title text-5xl mb-5">July 1 <em>Official score</em></h1>
          <StatsCard stats={null} season={officialSeason} />
        </PracticePanel>
      </div>
    </main>
  )
}
