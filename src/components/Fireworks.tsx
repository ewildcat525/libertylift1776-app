'use client'

import { useEffect, useRef } from 'react'
import CelebrationStage from './celebrations/CelebrationStage'
import { startFireworks, type ShowCue } from './celebrations/fireworksEngine'

export type FireworksVariant = 'liberty' | 'fourth' | 'bell' | 'finale'

interface FireworksProps {
  /** Called once the show wraps up (or is skipped) so the parent can unmount us. */
  onDone: () => void
  /** Which show to fire. Sets the choreography and the default copy. */
  variant?: FireworksVariant
  kicker?: string
  title?: string
  subtitle?: string
  /** Text the finale shell paints in the sky, e.g. "1776". */
  formation?: string
  /** Optional odometer above the headline. */
  stat?: { value: number; label: string }
}

const SHOW_MS = 9000

const DEFAULT_COPY: Record<FireworksVariant, { kicker: string; title: string; subtitle: string; formation?: string }> = {
  liberty: {
    kicker: '1,776 push-ups. Done.',
    title: 'Liberty Achieved',
    subtitle: 'Every rep. Every day. Founding Father.',
    formation: '1776',
  },
  fourth: {
    kicker: 'July 4th',
    title: 'Happy Birthday, America',
    subtitle: 'Celebrate the right way. Drop and give her fifty.',
    formation: 'USA',
  },
  bell: {
    kicker: 'One nation, one count',
    title: 'Let Freedom Ring',
    subtitle: 'Every rep counted.',
  },
  finale: {
    kicker: 'The books are closed',
    title: "That's The Bell",
    subtitle: 'The Liberty Lift is complete.',
    formation: '1776',
  },
}

// Each show opens with single shells, builds, paints its formation (if any),
// then closes on a tight finale volley. Times are on the show clock (ms).
function choreography(variant: FireworksVariant, hasFormation: boolean): ShowCue[] {
  const opener: ShowCue[] =
    variant === 'bell'
      ? [
          { at: 150, kind: 'ring', x: 0.5, y: 0.26, palette: 'gold' },
          { at: 700, kind: 'peony', x: 0.25, palette: 'red' },
          { at: 1000, kind: 'peony', x: 0.75, palette: 'blue' },
          { at: 1500, kind: 'ring', x: 0.5, y: 0.2, palette: 'white' },
          { at: 2100, kind: 'chrysanthemum', x: 0.3, palette: 'gold' },
          { at: 2400, kind: 'star', x: 0.7, palette: 'red' },
          { at: 2900, kind: 'willow', x: 0.5, y: 0.22 },
        ]
      : [
          { at: 150, kind: 'chrysanthemum', x: 0.32, palette: 'red' },
          { at: 550, kind: 'peony', x: 0.68, palette: 'white' },
          { at: 950, kind: 'star', x: 0.5, y: 0.24, palette: 'blue' },
          { at: 1450, kind: 'ring', x: 0.22, palette: 'gold' },
          { at: 1650, kind: 'ring', x: 0.78, palette: 'red' },
          { at: 2150, kind: 'palm', x: 0.5, y: 0.3 },
          { at: 2650, kind: 'crossette', x: 0.3, palette: 'flag' },
          { at: 2850, kind: 'crossette', x: 0.7, palette: 'flag' },
        ]

  const middle: ShowCue[] = hasFormation
    ? [
        { at: 3500, kind: 'formation', x: 0.5, y: 0.3 },
        { at: 4300, kind: 'willow', x: 0.14, y: 0.2 },
        { at: 4500, kind: 'willow', x: 0.86, y: 0.2 },
      ]
    : [
        { at: 3500, kind: 'willow', x: 0.5, y: 0.2 },
        { at: 3800, kind: 'star', x: 0.25, palette: 'white' },
        { at: 4100, kind: 'star', x: 0.75, palette: 'gold' },
        { at: 4600, kind: 'palm', x: 0.5, y: 0.28 },
      ]

  // Finale: a fast fan of shells across the sky, then a glitter curtain.
  const fan: ShellKindPalette[] = [
    ['peony', 'red'],
    ['peony', 'white'],
    ['peony', 'blue'],
    ['chrysanthemum', 'gold'],
    ['ring', 'red'],
    ['peony', 'blue'],
    ['chrysanthemum', 'white'],
    ['peony', 'red'],
  ]
  const finale: ShowCue[] = fan.map(([kind, palette], i) => ({
    at: 5700 + i * 115,
    kind,
    palette,
    x: 0.12 + (i / (fan.length - 1)) * 0.76,
    y: 0.18 + (i % 2) * 0.1,
  }))
  finale.push(
    { at: 6750, kind: 'strobe', x: 0.3, y: 0.22 },
    { at: 6800, kind: 'strobe', x: 0.7, y: 0.22 },
    { at: 6900, kind: 'willow', x: 0.5, y: 0.16 },
  )
  return [...opener, ...middle, ...finale]
}

type ShellKindPalette = [Exclude<ShowCue['kind'], 'formation'>, NonNullable<ShowCue['palette']>]

export default function Fireworks({
  onDone,
  variant = 'fourth',
  kicker,
  title,
  subtitle,
  formation,
  stat,
}: FireworksProps) {
  const copy = DEFAULT_COPY[variant]
  const sky = formation ?? copy.formation

  return (
    <CelebrationStage
      onDone={onDone}
      durationMs={SHOW_MS}
      titleAtMs={350}
      placement="bottom"
      scrim
      kicker={kicker ?? copy.kicker}
      title={title ?? copy.title}
      subtitle={subtitle ?? copy.subtitle}
      stat={stat}
      className="celebration--fireworks"
    >
      {reduced => (reduced ? <StillBurst /> : <FireworksCanvas variant={variant} formation={sky} />)}
    </CelebrationStage>
  )
}

function FireworksCanvas({ variant, formation }: { variant: FireworksVariant; formation?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return startFireworks(canvas, {
      cues: choreography(variant, Boolean(formation)),
      formation,
    })
  }, [variant, formation])

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
}

// Reduced motion: one frozen starburst behind the headline, no movement.
function StillBurst() {
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="still-burst" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD86B" stopOpacity="0.55" />
          <stop offset="0.4" stopColor="#B22234" stopOpacity="0.18" />
          <stop offset="1" stopColor="#0A0A0F" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="140" r="170" fill="url(#still-burst)" />
      <g stroke="#FFD86B" strokeWidth="1.4" strokeLinecap="round" opacity="0.45">
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i / 36) * Math.PI * 2
          const r0 = 26 + (i % 3) * 6
          const r1 = 84 + (i % 2) * 24
          return (
            <line
              key={i}
              x1={200 + Math.cos(a) * r0}
              y1={140 + Math.sin(a) * r0}
              x2={200 + Math.cos(a) * r1}
              y2={140 + Math.sin(a) * r1}
            />
          )
        })}
      </g>
    </svg>
  )
}
