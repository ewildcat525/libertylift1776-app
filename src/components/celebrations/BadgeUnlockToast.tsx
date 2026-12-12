'use client'

// Badges are earned by the log that crosses them, but the badge case sits
// far down the dashboard, so the unlock used to happen off screen. This
// drops a medal in from the top instead: the coin flips in, a shine crosses
// it, sparks burst, and it lifts away. Several unlocks play one after another;
// a tap moves to the next.
import { useCallback, useEffect, useState } from 'react'
import { celebrationHit } from '@/lib/native-auth'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'
import { useStageActive } from './stageActivity'

export interface UnlockedBadge {
  id: string
  name: string
  description: string
  icon: string
}

const HOLD_MS = 3800
const EXIT_MS = 380

export default function BadgeUnlockToast({ badges, onDone }: { badges: UnlockedBadge[]; onDone: () => void }) {
  const reducedMotion = usePrefersReducedMotion()
  const [index, setIndex] = useState(0)
  const [leaving, setLeaving] = useState(false)
  // Hold the medal until any full-screen show has finished.
  const waiting = useStageActive()
  const badge = waiting ? undefined : badges[index]

  const next = useCallback(() => {
    setLeaving(true)
    window.setTimeout(() => {
      setLeaving(false)
      if (index + 1 >= badges.length) onDone()
      else setIndex(index + 1)
    }, EXIT_MS)
  }, [index, badges.length, onDone])

  useEffect(() => {
    if (!badge) return
    const hit = reducedMotion ? 0 : window.setTimeout(() => void celebrationHit('medium'), 520)
    const timer = window.setTimeout(next, HOLD_MS)
    return () => {
      window.clearTimeout(hit)
      window.clearTimeout(timer)
    }
  }, [badge, next, reducedMotion])

  if (!badge) return null

  return (
    <div className="badge-toast-wrap">
      <button
        type="button"
        key={badge.id}
        onClick={next}
        className={`badge-toast ${leaving ? 'badge-toast--leaving' : ''} ${reducedMotion ? 'badge-toast--still' : ''}`}
        aria-label={`Badge unlocked: ${badge.name}. ${badge.description}. Tap to dismiss.`}
      >
        <span role="status" aria-live="polite" className="sr-only">
          Badge unlocked: {badge.name}. {badge.description}
        </span>
        <span className="badge-toast-medal" aria-hidden="true">
          <span className="badge-toast-rays" />
          <span className="badge-toast-coin">
            <span className="badge-toast-icon">{badge.icon}</span>
          </span>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="badge-toast-spark" style={{ ['--a' as string]: `${i * 36}deg` }} />
          ))}
        </span>
        <span className="badge-toast-copy" aria-hidden="true">
          <span className="badge-toast-kicker">
            Badge unlocked{badges.length > 1 ? ` · ${index + 1} of ${badges.length}` : ''}
          </span>
          <span className="badge-toast-name">{badge.name}</span>
          <span className="badge-toast-desc">{badge.description}</span>
        </span>
      </button>
    </div>
  )
}
