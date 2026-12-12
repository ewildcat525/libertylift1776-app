'use client'

import CelebrationStage from './celebrations/CelebrationStage'
import WavingFlag from './celebrations/WavingFlag'

// Deterministic star field (no Math.random, so server and client agree).
const SKY_STARS = Array.from({ length: 70 }, (_, i) => ({
  cx: Math.round(((i * 137.5) % 1000) * 10) / 10,
  cy: Math.round((((i * 89.7) % 330) + 8) * 10) / 10,
  r: 0.6 + ((i * 7) % 12) / 10,
  o: 0.3 + ((i * 13) % 55) / 100,
  twinkle: i % 5 === 0,
}))

// Regolith kicked up when the pole bites: horizontal drift, peak height,
// delay (s), size. Low gravity, so the arcs are long and lazy.
const DUST = Array.from({ length: 16 }, (_, i) => {
  const side = i % 2 === 0 ? -1 : 1
  return [side * (14 + ((i * 23) % 60)), 18 + ((i * 17) % 34), (i % 4) * 0.04, 1.4 + ((i * 3) % 4) * 0.5]
})

const SHOW_MS = 9600
const PLANT_MS = 4300

interface MoonLandingProps {
  /** Called once the flag is planted and the scene has faded out. */
  onDone: () => void
  kicker?: string
  title?: string
  subtitle?: string
}

/**
 * The 239,000 milestone: one push-up for every mile to the moon. The camera
 * eases in on Tranquility Base, the astronaut drives the pole into the
 * regolith with a lazy low-gravity puff of dust, and Old Glory telescopes
 * out along its crossbar, stiff and rippled like the real one, while Earth
 * turns in the black.
 */
export default function MoonLanding({
  onDone,
  kicker = 'One push-up per mile',
  title = 'The Eagle Has Landed',
  subtitle = 'All the way to the moon.',
}: MoonLandingProps) {
  return (
    <CelebrationStage
      onDone={onDone}
      durationMs={SHOW_MS}
      reducedDurationMs={5000}
      titleAtMs={PLANT_MS}
      placement="top"
      kicker={kicker}
      title={title}
      subtitle={subtitle}
      stat={{ value: 239000, label: 'miles to the moon' }}
      className="celebration--moon"
    >
      {still => (
        <svg className="scene-camera w-full h-full block" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="ml-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#010207" />
              <stop offset="0.75" stopColor="#04060d" />
              <stop offset="1" stopColor="#0a0c16" />
            </linearGradient>
            <linearGradient id="ml-ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#8a8e99" />
              <stop offset="0.25" stopColor="#5d616d" />
              <stop offset="1" stopColor="#24262e" />
            </linearGradient>
            <radialGradient id="ml-earthglow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0.55" stopColor="#6fa8ff" stopOpacity="0.4" />
              <stop offset="1" stopColor="#6fa8ff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="ml-earthshade" cx="0.32" cy="0.36" r="0.75">
              <stop offset="0.55" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.85" />
            </radialGradient>
            <linearGradient id="ml-foil" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff3c4" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff3c4" stopOpacity="0.85" />
              <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
            </linearGradient>
            <clipPath id="ml-earthclip">
              <circle cx="230" cy="112" r="38" />
            </clipPath>
            <clipPath id="ml-foilclip">
              <path d="M716,376 L804,376 L812,398 L812,412 L708,412 L708,398 Z" />
            </clipPath>
          </defs>

          <rect x="0" y="0" width="1000" height="640" fill="url(#ml-sky)" />
          <g fill="#fff">
            {SKY_STARS.map((s, i) => (
              <circle
                key={i}
                cx={s.cx}
                cy={s.cy}
                r={s.r}
                opacity={s.o}
                className={s.twinkle && !still ? 'scene-twinkle' : undefined}
                style={s.twinkle ? { ['--d' as string]: `${(i % 7) * 0.4}s` } : undefined}
              />
            ))}
          </g>

          {/* Earth, a quarter million miles from home, turning slowly */}
          <circle cx="230" cy="112" r="64" fill="url(#ml-earthglow)" />
          <circle cx="230" cy="112" r="38" fill="#2a5cc0" />
          <g clipPath="url(#ml-earthclip)">
            <g className="ml-earth-spin">
              {[0, 160].map(off => (
                <g key={off} transform={`translate(${off}, 0)`}>
                  <path d="M130,96 C150,88 168,98 182,92 C196,86 212,90 222,100 C216,112 196,116 184,110 C170,104 150,108 136,104 Z" fill="#3f8f5a" />
                  <path d="M206,118 C218,112 236,116 246,126 C240,138 222,140 210,132 Z" fill="#4c9a5e" />
                  <path d="M244,92 C254,86 270,90 276,100 C268,106 254,104 246,100 Z" fill="#6aa064" />
                  <path d="M120,84 C150,76 190,86 220,80 C250,74 270,80 290,86 L290,78 L120,74 Z" fill="#eef3fa" opacity="0.85" />
                  <path d="M150,128 C176,122 200,134 228,126 C252,120 272,128 290,124 L290,134 C260,142 200,142 150,136 Z" fill="#eef3fa" opacity="0.7" />
                </g>
              ))}
            </g>
            <circle cx="230" cy="112" r="38" fill="url(#ml-earthshade)" />
          </g>

          <g className="moon-landing-action">
            {/* Mare, with a sunlit horizon line */}
            <path
              d="M-120,640 L-120,436 C40,424 180,442 340,432 C500,422 660,440 810,430 C920,424 1060,436 1120,430 L1120,640 Z"
              fill="url(#ml-ground)"
            />
            <path
              d="M-120,436 C40,424 180,442 340,432 C500,422 660,440 810,430 C920,424 1060,436 1120,430"
              fill="none"
              stroke="#c4c8d2"
              strokeWidth="1.6"
              opacity="0.55"
            />

            {/* Craters: shadowed bowl with a lit far rim */}
            {[[180, 480, 52], [420, 520, 34], [900, 500, 60], [660, 560, 44], [80, 590, 38], [300, 600, 24]].map(([cx, cy, r], i) => (
              <g key={i}>
                <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.24} fill="#1d1f26" opacity="0.6" />
                <path d={`M${cx - r},${cy} A${r},${r * 0.24} 0 0 0 ${cx + r},${cy}`} fill="none" stroke="#9a9eaa" strokeWidth="1.5" opacity="0.5" />
              </g>
            ))}

            {/* Bootprints between the lander and the flag */}
            <g fill="#2a2c34" opacity="0.7">
              {[[640, 446], [622, 452], [604, 447], [660, 452], [678, 447]].map(([x, y], i) => (
                <ellipse key={i} cx={x} cy={y} rx="6.5" ry="2.2" />
              ))}
            </g>

            {/* The Eagle */}
            <g>
              <ellipse cx="760" cy="442" rx="96" ry="9" fill="#000" opacity="0.35" />
              <path d="M736,336 L784,336 L792,352 L792,370 L728,370 L728,352 Z" fill="#3a3f4f" />
              <path d="M736,336 L784,336 L788,344 L732,344 Z" fill="#5a6074" />
              <path d="M740,348 L752,348 L750,358 L740,358 Z" fill="#141826" />
              <rect x="726" y="370" width="68" height="6" fill="#262a38" />
              <line x1="760" y1="336" x2="760" y2="310" stroke="#3a3f4f" strokeWidth="2.5" />
              <circle cx="760" cy="308" r="3.5" fill="#5a6074" />
              <path d="M716,376 L804,376 L812,398 L812,412 L708,412 L708,398 Z" fill="#8a6f26" />
              <path d="M716,376 L804,376 L807,384 L713,384 Z" fill="#c9a24a" />
              <g clipPath="url(#ml-foilclip)">
                <rect className="ml-foil-shine" x="690" y="370" width="40" height="50" fill="url(#ml-foil)" />
              </g>
              <g stroke="#262a38" strokeLinecap="round">
                <line x1="716" y1="400" x2="686" y2="438" strokeWidth="5" />
                <line x1="804" y1="400" x2="834" y2="438" strokeWidth="5" />
                <line x1="730" y1="412" x2="716" y2="438" strokeWidth="4" />
              </g>
              <g fill="#262a38">
                <ellipse cx="686" cy="440" rx="12" ry="4" />
                <ellipse cx="834" cy="440" rx="12" ry="4" />
                <ellipse cx="716" cy="440" rx="9" ry="3.5" />
              </g>
              <path d="M748,412 L772,412 L778,426 L742,426 Z" fill="#1a1d28" />
            </g>

            {/* Pole + flag: tilts up from -30° about the base, then the flag
                telescopes out along its crossbar */}
            <g className="moon-landing-pole">
              <line x1="588" y1="444" x2="588" y2="296" stroke="#e8e4d8" strokeWidth="3.5" strokeLinecap="round" />
              <g transform="translate(590, 298)">
                <g className="moon-landing-flag">
                  <line x1="0" y1="0" x2="76" y2="0" stroke="#e8e4d8" strokeWidth="2.5" strokeLinecap="round" />
                  <g transform="translate(0, 1.5)">
                    <WavingFlag width={76} height={46} amplitude={1.6} period={3.2} strips={14} still={still} />
                  </g>
                </g>
              </g>
            </g>

            {/* Dust kicked up when the pole bites */}
            {!still && (
              <g fill="#b9bcc6">
                {DUST.map(([dx, h, d, r], i) => (
                  <g key={i} className="ml-dust" style={{ ['--dx' as string]: `${dx}px`, ['--d' as string]: `${d}s` }}>
                    <circle className="ml-dust-dot" cx="588" cy="444" r={r} style={{ ['--h' as string]: `${-h}px` }} />
                  </g>
                ))}
              </g>
            )}

            {/* The astronaut */}
            <g>
              <ellipse cx="546" cy="443" rx="30" ry="4" fill="#000" opacity="0.35" />
              <g fill="#d9dbe2" stroke="#d9dbe2" strokeLinecap="round">
                <rect x="518" y="360" width="20" height="34" rx="4" fill="#b8bbc5" stroke="none" />
                <rect x="532" y="358" width="26" height="40" rx="10" stroke="none" />
                <circle cx="550" cy="348" r="12.5" stroke="none" />
                <path d="M548,341 A9,9 0 0 1 560,351 L548,352 Z" fill="#d6a03c" stroke="none" />
                <path d="M553,343 A5,5 0 0 1 558,347" fill="none" stroke="#fff6d8" strokeWidth="1.4" />
                <path d="M540,396 L534,414 L528,440" fill="none" strokeWidth="10" />
                <path d="M552,396 L558,418 L562,440" fill="none" strokeWidth="10" />
                <path d="M556,366 L574,354 L586,344" fill="none" strokeWidth="9" />
                <path d="M556,376 L572,372 L585,366" fill="none" strokeWidth="9" />
              </g>
              {/* Shadow side of the suit, away from the sun */}
              <g fill="#7c808c" opacity="0.6">
                <rect x="532" y="372" width="10" height="26" rx="5" />
                <ellipse cx="526" cy="442" rx="8" ry="3.5" fill="#3a3c44" />
                <ellipse cx="564" cy="442" rx="8" ry="3.5" fill="#3a3c44" />
              </g>
            </g>
          </g>
        </svg>
      )}
    </CelebrationStage>
  )
}
