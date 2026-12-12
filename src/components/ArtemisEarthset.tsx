'use client'

import CelebrationStage from './celebrations/CelebrationStage'

// Two deterministic star layers, so the near one can drift faster (parallax).
const STARS_FAR = Array.from({ length: 70 }, (_, i) => ({
  cx: Math.round(((i * 137.5) % 1040) * 10) / 10 - 20,
  cy: Math.round((((i * 71.3) % 420) + 6) * 10) / 10,
  r: 0.5 + ((i * 7) % 8) / 10,
  o: 0.25 + ((i * 13) % 45) / 100,
}))
const STARS_NEAR = Array.from({ length: 22 }, (_, i) => ({
  cx: Math.round(((i * 211.7) % 1080) * 10) / 10 - 40,
  cy: Math.round((((i * 97.1) % 400) + 10) * 10) / 10,
  r: 1.1 + ((i * 5) % 6) / 10,
}))

const CRATERS = [
  { cx: 210, cy: 560, r: 46 },
  { cx: 470, cy: 610, r: 30 },
  { cx: 700, cy: 555, r: 54 },
  { cx: 860, cy: 600, r: 34 },
  { cx: 360, cy: 590, r: 22 },
  { cx: 590, cy: 560, r: 18 },
  { cx: 140, cy: 620, r: 26 },
  { cx: 780, cy: 630, r: 20 },
]

const SHOW_MS = 9800
// The last sliver of Earth slips behind the limb and the Sun flares out.
const ECLIPSE_MS = 5600

interface ArtemisEarthsetProps {
  /** Called once Earth has set behind the limb and the scene has faded. */
  onDone: () => void
  kicker?: string
  title?: string
  subtitle?: string
}

// One solar-array wing along +x: boom, then three gold-framed cell panels.
function Wing() {
  return (
    <>
      <rect x="3" y="-1.4" width="11" height="2.8" fill="#8a7a3c" />
      {[14, 32, 50].map(x => (
        <g key={x}>
          <rect x={x} y="-9" width="16" height="18" fill="#1c2749" stroke="#b9902f" strokeWidth="0.9" />
          <line x1={x} y1="0" x2={x + 16} y2="0" stroke="#b9902f" strokeWidth="0.5" opacity="0.8" />
          <line x1={x + 8} y1="-9" x2={x + 8} y2="9" stroke="#3a4a7a" strokeWidth="0.5" />
        </g>
      ))}
    </>
  )
}

/**
 * The 252,757 milestone: one mile farther than the Artemis II crew flew from
 * Earth in April 2026, past the farthest any human has ever traveled. Orion
 * coasts over the Moon's far-side limb while a crescent Earth sets behind it
 * (the mission's "Earthset"); as the last sliver goes, the Sun's corona
 * flares around the limb and the record lands.
 */
export default function ArtemisEarthset({
  onDone,
  kicker = 'Farther than Artemis II',
  title = 'New Human Record',
  subtitle = 'Farther than anyone has ever traveled.',
}: ArtemisEarthsetProps) {
  return (
    <CelebrationStage
      onDone={onDone}
      durationMs={SHOW_MS}
      reducedDurationMs={5000}
      titleAtMs={ECLIPSE_MS}
      placement="top"
      kicker={kicker}
      title={title}
      subtitle={subtitle}
      stat={{ value: 252757, label: 'miles from home' }}
      className="celebration--artemis"
    >
      {still => (
        <svg className="scene-camera w-full h-full block" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="ar-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#010206" />
              <stop offset="0.7" stopColor="#03050c" />
              <stop offset="1" stopColor="#070a15" />
            </linearGradient>
            <radialGradient id="ar-moon" cx="0.38" cy="0.12" r="0.9">
              <stop offset="0" stopColor="#7a7e8a" />
              <stop offset="0.35" stopColor="#555966" />
              <stop offset="1" stopColor="#1e2028" />
            </radialGradient>
            <radialGradient id="ar-corona" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="0.12" stopColor="#fff6d8" stopOpacity="0.85" />
              <stop offset="0.4" stopColor="#ffd98a" stopOpacity="0.25" />
              <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ar-streak" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#9cc2ff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#e8f0ff" stopOpacity="0.9" />
              <stop offset="1" stopColor="#9cc2ff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="ar-atmo" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0.66" stopColor="#5f9bff" stopOpacity="0.5" />
              <stop offset="1" stopColor="#5f9bff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="ar-engine" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#cfe2ff" stopOpacity="0.9" />
              <stop offset="1" stopColor="#6aa0ff" stopOpacity="0" />
            </radialGradient>
            <clipPath id="ar-earthclip">
              <circle cx="0" cy="0" r="34" />
            </clipPath>
          </defs>

          <rect x="0" y="0" width="1000" height="640" fill="url(#ar-sky)" />
          <g fill="#fff" className="ar-stars-far">
            {STARS_FAR.map((s, i) => (
              <circle key={i} cx={s.cx} cy={s.cy} r={s.r} opacity={s.o} />
            ))}
          </g>
          <g fill="#fff" className="ar-stars-near">
            {STARS_NEAR.map((s, i) => (
              <circle key={i} cx={s.cx} cy={s.cy} r={s.r} opacity="0.85" />
            ))}
          </g>

          <g className="artemis-action">
            {/* Crescent Earth, setting behind the limb (drawn first so the
                Moon covers it as it drops) */}
            <g transform="translate(360, 262)">
              <g className="artemis-earth">
                <circle r="48" fill="url(#ar-atmo)" />
                <circle r="34" fill="#071126" />
                <g clipPath="url(#ar-earthclip)">
                  <circle cx="-15" cy="-2" r="34" fill="#2f66c8" />
                  <path d="M-34,-6 C-24,-14 -12,-10 -6,-16 L-6,-24 L-34,-24 Z" fill="#e6eef8" opacity="0.75" />
                  <path d="M-30,14 C-22,10 -14,16 -6,12 L-6,22 C-18,24 -30,22 -34,18 Z" fill="#3f8f5a" opacity="0.8" />
                  <path d="M-26,2 C-20,6 -14,4 -10,8 C-16,12 -24,10 -28,6 Z" fill="#e6eef8" opacity="0.6" />
                </g>
                <path d="M-2,-34 A34,34 0 0 0 -2,34" fill="none" stroke="#bcd6ff" strokeWidth="1.6" opacity="0.7" />
              </g>
            </g>

            {/* The corona flaring around the limb as Earth disappears */}
            <g transform="translate(360, 404)">
              <g className="ar-corona">
                <circle r="170" fill="url(#ar-corona)" />
              </g>
            </g>

            {/* The Moon's far-side limb */}
            <circle cx="500" cy="1150" r="760" fill="url(#ar-moon)" />
            <path d="M100,504 A760,760 0 0 1 900,504" fill="none" stroke="#a9aebb" strokeWidth="2" opacity="0.6" />
            <path className="ar-limb-glow" d="M180,461 A760,760 0 0 1 560,392" fill="none" stroke="#fff1c8" strokeWidth="3" opacity="0" />
            {CRATERS.map((c, i) => (
              <g key={i}>
                <ellipse cx={c.cx} cy={c.cy} rx={c.r} ry={c.r * 0.38} fill="#1b1d24" opacity="0.6" />
                <path d={`M${c.cx - c.r},${c.cy} A${c.r},${c.r * 0.38} 0 0 0 ${c.cx + c.r},${c.cy}`} fill="none" stroke="#8e93a0" strokeWidth="1.4" opacity="0.55" />
              </g>
            ))}

            {/* Anamorphic streak across the lens when the Sun breaks out */}
            <g transform="translate(360, 400)">
              <g className="ar-streak">
                <ellipse rx="520" ry="3.5" fill="url(#ar-streak)" />
              </g>
            </g>

            {/* Orion, coasting up and out */}
            <g transform="translate(640, 200)">
              <g className="artemis-orion">
                <g transform="rotate(-10)">
                  <ellipse className="ar-engine" cx="0" cy="62" rx="9" ry="16" fill="url(#ar-engine)" />
                  <g>
                    <g transform="translate(16,17) rotate(-18)"><Wing /></g>
                    <g transform="translate(16,25) rotate(18)"><Wing /></g>
                    <g transform="scale(-1,1)">
                      <g transform="translate(16,17) rotate(-18)"><Wing /></g>
                      <g transform="translate(16,25) rotate(18)"><Wing /></g>
                    </g>
                    <g transform="translate(16,17) rotate(-18)">
                      <rect className="artemis-glint" x="14" y="-9" width="52" height="18" fill="#eaf1ff" />
                    </g>
                  </g>
                  <rect x="-16" y="10" width="32" height="30" rx="2" fill="#c4c8d1" />
                  <rect x="-16" y="10" width="11" height="30" rx="2" fill="#e6e9ef" opacity="0.85" />
                  <line x1="-16" y1="22" x2="16" y2="22" stroke="#8b909d" strokeWidth="0.7" />
                  <line x1="-16" y1="31" x2="16" y2="31" stroke="#8b909d" strokeWidth="0.7" />
                  <path d="M-7,40 L7,40 L11,55 L-11,55 Z" fill="#565a67" />
                  <ellipse cx="0" cy="55" rx="11" ry="2.8" fill="#33363f" />
                  <path d="M-18,4 L18,4 L16,10 L-16,10 Z" fill="#aeb3be" />
                  <path d="M-20,4 L-17,-4 C-15,-19 -8,-29 0,-29 C8,-29 15,-19 17,-4 L20,4 Z" fill="#eef1f5" />
                  <path d="M0,-29 C8,-29 15,-19 17,-4 L20,4 L0,4 Z" fill="#b5bac6" />
                  <rect x="-21" y="1" width="42" height="5" rx="1.5" fill="#9aa0ad" />
                  <path d="M-8,-14 L1,-14 L0,-9 L-8,-9 Z" fill="#1b2233" />
                  <path d="M-8,-14 L1,-14 L0.5,-12 L-7.6,-12 Z" fill="#7fa8d8" opacity="0.6" />
                  {/* RCS puffs: attitude thrusters correcting the coast */}
                  {!still && (
                    <g fill="#e8eefc">
                      <circle className="ar-rcs" cx="-22" cy="-2" r="3" style={{ ['--dx' as string]: '-14px', ['--d' as string]: '1.6s' }} />
                      <circle className="ar-rcs" cx="22" cy="-2" r="3" style={{ ['--dx' as string]: '14px', ['--d' as string]: '3.9s' }} />
                    </g>
                  )}
                </g>
              </g>
            </g>
          </g>
        </svg>
      )}
    </CelebrationStage>
  )
}
