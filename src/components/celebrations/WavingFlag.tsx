'use client'

// Old Glory as a cloth, in plain SVG: the flag is drawn once (stripes and the
// fifty-star field are patterns, so it's three rects), then shown through
// vertical strips that each ride a phase-shifted wave with a moving shadow.
// The hoist stays pinned to the pole and the fly end swings widest. All the
// motion is CSS transforms and opacity, so it stays on the compositor.
import { useId } from 'react'

const STAR = 'M0,-1 L0.294,-0.405 L0.951,-0.309 L0.476,0.155 L0.588,0.809 L0,0.5 L-0.588,0.809 L-0.476,0.155 L-0.951,-0.309 L-0.294,-0.405 Z'

interface WavingFlagProps {
  width: number
  height: number
  /** Swing at the fly end, in scene units. */
  amplitude?: number
  /** Seconds for one wave to travel the flag. */
  period?: number
  /** Number of cloth strips; more is smoother and costs more nodes. */
  strips?: number
  /** Freeze the cloth (reduced motion). */
  still?: boolean
}

export default function WavingFlag({
  width: W,
  height: H,
  amplitude = 4,
  period = 1.3,
  strips = 30,
  still = false,
}: WavingFlagProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const stripeH = H / 13
  const cW = W * 0.4
  const cH = stripeH * 7
  const tileW = cW / 6
  const tileH = cH / 5
  const starR = Math.min(tileW, tileH) * 0.32
  const stripW = W / strips

  return (
    <g className={still ? 'waving-flag waving-flag--still' : 'waving-flag'} style={{ ['--period' as string]: `${period}s` }}>
      <defs>
        <pattern id={`${uid}s`} width={W} height={stripeH * 2} patternUnits="userSpaceOnUse">
          <rect width={W} height={stripeH} fill="#B22234" />
          <rect y={stripeH} width={W} height={stripeH} fill="#F4F1E8" />
        </pattern>
        <pattern id={`${uid}t`} width={tileW} height={tileH} patternUnits="userSpaceOnUse">
          {[
            [tileW / 2, tileH / 2],
            [0, 0],
            [tileW, 0],
            [0, tileH],
            [tileW, tileH],
          ].map(([x, y], i) => (
            <path key={i} d={STAR} fill="#F4F1E8" transform={`translate(${x},${y}) scale(${starR})`} />
          ))}
        </pattern>
        <g id={`${uid}f`}>
          <rect width={W} height={H} fill={`url(#${uid}s)`} />
          <rect width={cW} height={cH} fill="#2B2C5E" />
          <rect
            x={cW / 12 - starR * 1.2}
            y={cH / 10 - starR * 1.2}
            width={(cW * 10) / 12 + starR * 2.4}
            height={(cH * 8) / 10 + starR * 2.4}
            fill={`url(#${uid}t)`}
          />
        </g>
        {Array.from({ length: strips }, (_, i) => (
          <clipPath key={i} id={`${uid}c${i}`}>
            <rect x={i * stripW - 0.35} y={-amplitude * 2} width={stripW + 0.7} height={H + amplitude * 4} />
          </clipPath>
        ))}
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {Array.from({ length: strips }, (_, i) => {
        // The hoist barely moves; the fly end swings the full amplitude.
        const reach = Math.pow((i + 0.5) / strips, 0.85)
        return (
          <g
            key={i}
            className="waving-flag-strip"
            style={{
              ['--a' as string]: (amplitude * reach).toFixed(2),
              // Negative delays start every strip mid-cycle; the lag grows
              // toward the fly end, so the wave runs away from the pole.
              ['--delay' as string]: `${((i / strips) * period * 0.9 - period * 2).toFixed(3)}s`,
              ['--shade-delay' as string]: `${((i / strips) * period * 0.9 - period * 2.25).toFixed(3)}s`,
            }}
          >
            <g clipPath={`url(#${uid}c${i})`}>
              <use href={`#${uid}f`} />
              <rect x={i * stripW - 0.35} width={stripW + 0.7} height={H} fill={`url(#${uid}g)`} />
              <rect
                className="waving-flag-shade"
                x={i * stripW - 0.35}
                width={stripW + 0.7}
                height={H}
                fill="#05060c"
              />
            </g>
          </g>
        )
      })}
    </g>
  )
}
