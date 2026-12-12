'use client'

// The frame every milestone celebration plays in: a full-screen takeover with
// cinematic letterbox bars, a vignette and grain, the kinetic title lockup,
// an optional odometer, tap/Escape to skip, a haptic on the landing beat and
// a screen-reader announcement. Scenes render their art as children.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { celebrationHit } from '@/lib/native-auth'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'
import { stageStarted } from './stageActivity'

// How long the exit fade takes once the show ends or is skipped.
const EXIT_MS = 420

export interface CelebrationCopy {
  /** Small gold line above the headline, e.g. "AMERICA'S 177,600TH PUSH-UP". */
  kicker?: string
  title: string
  subtitle?: string
}

interface CelebrationStageProps extends CelebrationCopy {
  onDone: () => void
  /** Full run time with motion. */
  durationMs: number
  /** Run time for the reduced-motion poster. */
  reducedDurationMs?: number
  /** When the headline slams in (and the haptic fires). */
  titleAtMs?: number
  /** Animated count shown above the headline, e.g. 239,000 miles. */
  stat?: { value: number; label: string }
  /** Where the lockup sits: 'top' over an empty sky, 'bottom' over the
   *  foreground, 'center' for scenes with no art to keep clear. */
  placement?: 'top' | 'center' | 'bottom'
  /** Dims the page under scenes that don't paint the whole screen. */
  scrim?: boolean
  className?: string
  children?: (reducedMotion: boolean) => ReactNode
}

export default function CelebrationStage({
  onDone,
  durationMs,
  reducedDurationMs = 4200,
  titleAtMs = 400,
  stat,
  placement = 'bottom',
  scrim = false,
  kicker,
  title,
  subtitle,
  className = '',
  children,
}: CelebrationStageProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [exiting, setExiting] = useState(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  const doneRef = useRef(false)

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    setExiting(true)
    window.setTimeout(() => onDoneRef.current(), EXIT_MS)
  }, [])

  useEffect(() => stageStarted(), [])

  useEffect(() => {
    const total = reducedMotion ? reducedDurationMs : durationMs
    const end = window.setTimeout(finish, Math.max(0, total - EXIT_MS))
    const hit = reducedMotion ? 0 : window.setTimeout(() => void celebrationHit('heavy'), titleAtMs + 180)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(end)
      window.clearTimeout(hit)
      window.removeEventListener('keydown', onKey)
    }
  }, [reducedMotion, durationMs, reducedDurationMs, titleAtMs, finish])

  const announcement = [kicker, title, subtitle].filter(Boolean).join('. ')

  return (
    <div
      className={`celebration-stage celebration-stage--${placement} ${
        reducedMotion ? 'celebration-stage--still' : ''
      } ${exiting ? 'celebration-stage--exit' : ''} ${className}`}
      style={{ ['--title-at' as string]: `${titleAtMs}ms`, ['--run' as string]: `${durationMs}ms` }}
      onClick={finish}
    >
      <div role="status" aria-live="assertive" className="sr-only">
        {announcement}
      </div>

      {scrim && <div className="celebration-scrim" aria-hidden="true" />}
      <div className="celebration-art" aria-hidden="true">
        {children?.(reducedMotion)}
      </div>

      {/* Lens dressing: vignette, grain, letterbox bars */}
      <div className="celebration-vignette" aria-hidden="true" />
      <div className="celebration-grain" aria-hidden="true" />
      <div className="celebration-bar celebration-bar--top" aria-hidden="true" />
      <div className="celebration-bar celebration-bar--bottom" aria-hidden="true" />

      <div className="celebration-lockup" aria-hidden="true">
        {stat && (
          <div className="celebration-stat">
            <Odometer value={stat.value} still={reducedMotion} delayMs={Math.max(0, titleAtMs - 900)} />
            <span>{stat.label}</span>
          </div>
        )}
        {kicker && <div className="celebration-kicker">{kicker}</div>}
        <h2 className="celebration-title">
          {title.split(' ').map((word, i) => (
            <span key={`${word}-${i}`} style={{ ['--i' as string]: i }}>
              {word}
            </span>
          ))}
        </h2>
        <div className="celebration-rule" />
        {subtitle && <div className="celebration-subtitle">{subtitle}</div>}
      </div>

      <button type="button" className="celebration-skip" onClick={finish}>
        Tap to skip
      </button>
    </div>
  )
}

/** Counts up to `value` with a hard ease-out, then holds. */
function Odometer({ value, still, delayMs }: { value: number; still: boolean; delayMs: number }) {
  const [shown, setShown] = useState(still ? value : 0)

  useEffect(() => {
    if (still) {
      setShown(value)
      return
    }
    let raf = 0
    const DURATION = 1700
    const start = performance.now() + delayMs
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION))
      const eased = 1 - Math.pow(1 - t, 4)
      setShown(Math.round(value * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, still, delayMs])

  return <b className="tabular-nums">{shown.toLocaleString()}</b>
}
