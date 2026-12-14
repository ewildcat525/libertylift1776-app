'use client'

import { useState } from 'react'
import Brand from '@/components/Brand'
import { PracticePanel, type PracticeRequest } from '../dashboard/Preseason'
import type { PracticeSnapshot } from '@/lib/preseason'

const key = 'libertylift.practice-preview.2027'

// The preview uses the real dashboard controls with a tab-local practice log.
const previewRequest: PracticeRequest = async (action, id, reps) => {
  const saved = sessionStorage.getItem(key)
  const snapshot: PracticeSnapshot = saved ? JSON.parse(saved) : { registered: true, sets: [] }
  if (action === 'save' && id && reps && !snapshot.sets.some(row => row.id === id)) {
    snapshot.sets.unshift({ id, count: reps, date: new Date().toISOString() })
  }
  if (action === 'remove') snapshot.sets = snapshot.sets.filter(row => row.id !== id)
  if (action !== 'read') sessionStorage.setItem(key, JSON.stringify(snapshot))
  return snapshot
}

export default function Preview() {
  const [july, setJuly] = useState(false)
  return (
    <main className="app-surface min-h-screen px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Brand />
        <div className="my-6">
          <h1 className="app-eyebrow">Practice preview · Demo account</h1>
          <p className="text-sm mt-2 text-white/80">Test sets stay in this tab. They won’t change your account or the leaderboard.</p>
        </div>
        <PracticePanel key={String(july)} phase={july ? 'official' : 'practice'} stateCode="MD" send={previewRequest}>
          <section className="card mb-8 p-6">
            <div className="app-eyebrow">July 1 · Simulated score</div>
            <h2 className="font-bebas text-5xl mt-2">0 / 1,776 push-ups</h2>
          </section>
        </PracticePanel>
        <button className="btn-gold py-3 px-6" onClick={() => setJuly(!july)}>
          {july ? 'Back to practice' : 'Preview July 1'}
        </button>
      </div>
    </main>
  )
}
