'use client'

import { useEffect, useState } from 'react'
import Fireworks, { type FireworksVariant } from '@/components/Fireworks'
import MilestoneCelebration from '@/components/celebrations/MilestoneCelebration'
import BadgeUnlockToast, { type UnlockedBadge } from '@/components/celebrations/BadgeUnlockToast'

type Show =
  | { kind: 'fireworks'; variant: FireworksVariant }
  | { kind: 'community'; threshold: number; hero: boolean }
  | { kind: 'badges' }

const SHOWS: { label: string; note: string; show: Show }[] = [
  { label: 'Liberty Achieved', note: 'Your 1,776th rep', show: { kind: 'fireworks', variant: 'liberty' } },
  { label: 'Happy Fourth', note: 'Logging on July 4th', show: { kind: 'fireworks', variant: 'fourth' } },
  { label: '50,000 bell', note: 'Community milestone, crowd view', show: { kind: 'community', threshold: 50000, hero: false } },
  { label: '100,000 bell (hero)', note: 'You pressed the milestone rep', show: { kind: 'community', threshold: 100000, hero: true } },
  { label: 'Flag raising', note: '177,600 community milestone', show: { kind: 'community', threshold: 177600, hero: false } },
  { label: 'Moon landing', note: '239,000 community milestone', show: { kind: 'community', threshold: 239000, hero: false } },
  { label: 'Artemis record', note: '252,757 community milestone', show: { kind: 'community', threshold: 252757, hero: false } },
  { label: 'Final bell', note: 'War room, season close', show: { kind: 'fireworks', variant: 'finale' } },
  { label: 'Badge unlock', note: 'Two badges from one set', show: { kind: 'badges' } },
]

const SAMPLE_BADGES: UnlockedBadge[] = [
  { id: 'centurion', name: 'Centurion', description: '100 push-ups in a single day', icon: '💯' },
  { id: 'minuteman', name: 'Minuteman', description: '7-day streak', icon: '🔥' },
]

const KEYS: Record<string, Show> = {
  liberty: SHOWS[0].show,
  fourth: SHOWS[1].show,
  bell: SHOWS[2].show,
  hero: SHOWS[3].show,
  summit: SHOWS[4].show,
  moon: SHOWS[5].show,
  artemis: SHOWS[6].show,
  finale: SHOWS[7].show,
  badges: SHOWS[8].show,
}

export default function PreviewClient() {
  const [show, setShow] = useState<Show | null>(null)
  const [round, setRound] = useState(0)

  // ?play=moon autoplays a scene (handy for screen recordings).
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get('play')
    if (key && KEYS[key]) setShow(KEYS[key])
  }, [])

  const play = (next: Show) => {
    setRound(r => r + 1)
    setShow(next)
  }
  const done = () => setShow(null)

  return (
    <div className="min-h-screen app-surface px-4 py-16">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-bebas text-5xl text-white">Celebration previews</h1>
        <p className="text-white/60 mt-2 mb-8">
          Every milestone animation in the app. Tap a card to play it; tap anywhere or press Escape to skip.
          Turn on Reduce Motion in your OS settings to check the still versions.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          {SHOWS.map(s => (
            <button key={s.label} type="button" onClick={() => play(s.show)} className="card card-hover p-5 text-left">
              <div className="font-bebas text-3xl text-white leading-none">{s.label}</div>
              <div className="text-white/50 text-sm mt-1">{s.note}</div>
            </button>
          ))}
        </div>
      </div>

      {show?.kind === 'fireworks' && <Fireworks key={round} variant={show.variant} onDone={done} />}
      {show?.kind === 'community' && (
        <MilestoneCelebration key={round} threshold={show.threshold} hero={show.hero} onDone={done} />
      )}
      {show?.kind === 'badges' && <BadgeUnlockToast key={round} badges={SAMPLE_BADGES} onDone={done} />}
    </div>
  )
}
