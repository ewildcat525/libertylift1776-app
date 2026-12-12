'use client'

import CelebrationStage from './celebrations/CelebrationStage'
import WavingFlag from './celebrations/WavingFlag'

// Show length with motion, and the beat the flag locks upright (the title
// slams in on it). Choreography lives in globals.css under "Iwo Jima".
const SHOW_MS = 9600
const LOCK_MS = 4900

// Drifting battlefield smoke behind the summit: x, y, size, delay (s).
const SMOKE = [
  [140, 470, 120, 0],
  [260, 500, 150, 0.6],
  [820, 470, 130, 0.3],
  [930, 510, 160, 1.1],
  [60, 520, 140, 1.6],
  [720, 520, 110, 2.2],
]

// Embers rising after the flag locks: x, drift, delay (s), size.
const EMBERS = Array.from({ length: 22 }, (_, i) => [
  470 + ((i * 53) % 340),
  ((i * 37) % 60) - 30,
  5 + ((i * 0.27) % 2.6),
  1.2 + ((i * 7) % 5) / 4,
])

interface IwoJimaFlagRaisingProps {
  /** Called once the flag has flown and the scene has faded out. */
  onDone: () => void
  kicker?: string
  title?: string
  subtitle?: string
}

/**
 * The 177,600 milestone (1,776 × 100): a silhouette of the flag raising on
 * Mount Suribachi, in the spirit of the Marine Corps War Memorial. Dawn
 * breaks behind the summit, six figures drive the pole up through the
 * smoke, it locks upright with a flash of sunrise, and Old Glory catches
 * the wind.
 */
export default function IwoJimaFlagRaising({
  onDone,
  kicker = '1,776 × 100',
  title = 'The Flag Is Up',
  subtitle = 'Raised together, rep by rep.',
}: IwoJimaFlagRaisingProps) {
  return (
    <CelebrationStage
      onDone={onDone}
      durationMs={SHOW_MS}
      reducedDurationMs={5000}
      titleAtMs={LOCK_MS}
      placement="bottom"
      kicker={kicker}
      title={title}
      subtitle={subtitle}
      stat={{ value: 177600, label: 'push-ups, together' }}
      className="celebration--summit"
    >
      {still => (
        <svg className="scene-camera w-full h-full block" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="ij-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#060918" />
              <stop offset="0.38" stopColor="#151a3e" />
              <stop offset="0.62" stopColor="#40295a" />
              <stop offset="0.82" stopColor="#a24b4a" />
              <stop offset="1" stopColor="#f0954a" />
            </linearGradient>
            <radialGradient id="ij-sun" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff4d6" />
              <stop offset="0.22" stopColor="#ffd28a" />
              <stop offset="0.5" stopColor="#ff9a4f" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ff7a3c" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ij-ray" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd9a0" stopOpacity="0" />
              <stop offset="1" stopColor="#ffd9a0" stopOpacity="0.5" />
            </linearGradient>
            <radialGradient id="ij-smoke" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#3a2b3e" stopOpacity="0.55" />
              <stop offset="1" stopColor="#3a2b3e" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="ij-flash" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff1c8" stopOpacity="0.9" />
              <stop offset="0.4" stopColor="#ffbf6a" stopOpacity="0.35" />
              <stop offset="1" stopColor="#ff8a3c" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="1000" height="640" fill="url(#ij-sky)" />

          {/* Last stars of the night, fading as the sun comes up */}
          <g fill="#fff" className="ij-stars">
            {[[120, 80, 1.6], [300, 50, 1.2], [520, 90, 1.4], [760, 60, 1.6], [880, 140, 1.2], [210, 160, 1.1], [660, 150, 1.1], [420, 30, 1], [940, 40, 1.3]].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} opacity={0.4 + (i % 3) * 0.15} />
            ))}
          </g>

          {/* Everything anchored to the summit shifts left on portrait so the
              pole and flag stay in frame; terrain runs past the edges. */}
          <g className="flag-raising-action">
            {/* The sun breaking behind the summit, with slow god rays */}
            <g transform="translate(600, 372)">
              <g className="ij-rays">
                {Array.from({ length: 11 }, (_, i) => (
                  <path key={i} d="M-14,0 L14,0 L60,-620 L-60,-620 Z" fill="url(#ij-ray)" transform={`rotate(${-75 + i * 15})`} opacity={0.35 + (i % 2) * 0.25} />
                ))}
              </g>
              <g className="ij-sun">
                <circle r="210" fill="url(#ij-sun)" />
              </g>
            </g>

            {/* Distant ridges */}
            <path d="M-120,640 L-120,580 L0,572 C160,548 300,532 420,520 C560,506 720,512 850,526 C930,534 980,544 1000,548 L1120,566 L1120,640 Z" fill="#2a1f36" opacity="0.85" />
            <path d="M-120,640 L-120,568 L0,560 C140,540 260,520 380,505 C520,488 700,492 830,510 C900,520 960,532 1000,540 L1120,556 L1120,640 Z" fill="#141528" />

            {/* Smoke drifting across the beach */}
            {!still && (
              <g>
                {SMOKE.map(([x, y, r, d], i) => (
                  <circle
                    key={i}
                    className="ij-smoke"
                    cx={x}
                    cy={y}
                    r={r}
                    fill="url(#ij-smoke)"
                    style={{ ['--d' as string]: `${d}s` }}
                  />
                ))}
              </g>
            )}

            {/* The flash of sunrise when the pole locks */}
            <g transform="translate(640, 200)">
              <circle className="ij-flash" r="260" fill="url(#ij-flash)" />
            </g>

            {/* Mount Suribachi */}
            <path
              d="M-120,640 L-120,552 L0,540 C110,522 210,478 320,436 C390,410 445,378 472,364 L500,358 L700,354 C745,357 800,382 862,420 C920,456 968,498 1000,514 L1120,530 L1120,640 Z"
              fill="#090c19"
            />
            {/* Rim light on the summit edge, lit by the sunrise */}
            <path d="M320,436 C390,410 445,378 472,364 L500,358 L700,354 C745,357 800,382 862,420" fill="none" stroke="#ff9a5a" strokeWidth="1.6" opacity="0.45" className="ij-rim" />

            {/* Rubble */}
            <g fill="#05070f">
              <ellipse cx="470" cy="366" rx="26" ry="7" />
              <ellipse cx="676" cy="360" rx="30" ry="8" />
              <ellipse cx="712" cy="368" rx="18" ry="6" />
              <path d="M448,370 L460,358 L478,368 Z" />
              <path d="M688,362 L698,352 L714,362 Z" />
              <path d="M720,366 L736,340 L742,346 L748,366 Z" />
            </g>

            {/* Pole + Old Glory: rotates up from -58° about the base (640,358) */}
            <g className="flag-raising-pole">
              <line x1="640" y1="358" x2="640" y2="142" stroke="#0b0d18" strokeWidth="5" strokeLinecap="round" />
              <line x1="641" y1="356" x2="641" y2="144" stroke="#ffb27a" strokeWidth="1" opacity="0.5" />
              <g transform="translate(642, 146)">
                <g className="flag-raising-flag">
                  <WavingFlag width={104} height={62} amplitude={5} period={1.15} still={still} />
                </g>
              </g>
            </g>

            {/* Six figures driving the pole up */}
            <g className="ij-team" stroke="#05070f" fill="#05070f" strokeLinecap="round" strokeLinejoin="round">
              <g opacity="0.94">
                <polyline points="490,364 498,344 500,324" strokeWidth="9" fill="none" />
                <polyline points="505,364 505.5,344 500,324" strokeWidth="9" fill="none" />
                <line x1="500" y1="324" x2="492" y2="288" strokeWidth="15" />
                <line x1="494" y1="290" x2="468.7" y2="251" strokeWidth="8" />
                <circle cx="488" cy="277" r="7" />
              </g>
              <g>
                <polyline points="515,362 523.5,342 526,322" strokeWidth="9" fill="none" />
                <polyline points="533,362 532.5,342 526,322" strokeWidth="9" fill="none" />
                <line x1="526" y1="322" x2="515" y2="288" strokeWidth="15" />
                <line x1="517" y1="290" x2="494.1" y2="266.9" strokeWidth="8" />
                <line x1="517" y1="290" x2="504.3" y2="273.2" strokeWidth="8" />
                <circle cx="511" cy="276.5" r="7.5" />
              </g>
              <g>
                <polyline points="546,362 554.5,343 557,324" strokeWidth="9" fill="none" />
                <polyline points="565,362 564,343 557,324" strokeWidth="9" fill="none" />
                <line x1="557" y1="324" x2="545" y2="291" strokeWidth="15" />
                <line x1="547" y1="293" x2="521.3" y2="283.8" strokeWidth="8" />
                <line x1="547" y1="293" x2="531.4" y2="290.2" strokeWidth="8" />
                <circle cx="541" cy="279.5" r="7.5" />
              </g>
              <g>
                <polyline points="575,361 583.5,342 586,323" strokeWidth="9" fill="none" />
                <polyline points="595,361 593.5,342 586,323" strokeWidth="9" fill="none" />
                <line x1="586" y1="323" x2="571" y2="293" strokeWidth="15" />
                <line x1="573" y1="295" x2="556.9" y2="306.1" strokeWidth="8" />
                <line x1="573" y1="295" x2="567.1" y2="312.4" strokeWidth="8" />
                <circle cx="567" cy="281.5" r="7.5" />
              </g>
              <g>
                <polyline points="604,360 611.5,345.5 613,331" strokeWidth="9" fill="none" />
                <polyline points="626,360 622.5,345.5 613,331" strokeWidth="9" fill="none" />
                <line x1="613" y1="331" x2="597" y2="307" strokeWidth="15" />
                <line x1="599" y1="309" x2="590.8" y2="327.3" strokeWidth="8" />
                <line x1="599" y1="309" x2="601" y2="333.6" strokeWidth="8" />
                <circle cx="593" cy="296" r="7" />
              </g>
              <g>
                <polyline points="633,359 641,343 643,327" strokeWidth="9" fill="none" />
                <polyline points="651,359 650,343 643,327" strokeWidth="9" fill="none" />
                <line x1="643" y1="327" x2="627" y2="307" strokeWidth="15" />
                <line x1="629" y1="309" x2="619.6" y2="345.3" strokeWidth="8" />
                <circle cx="623" cy="296" r="7" />
              </g>
            </g>

            {/* Embers lifting off the summit once it's done */}
            {!still && (
              <g fill="#ffc27a">
                {EMBERS.map(([x, dx, d, r], i) => (
                  <circle
                    key={i}
                    className="ij-ember"
                    cx={x}
                    cy={360}
                    r={r}
                    style={{ ['--dx' as string]: `${dx}px`, ['--d' as string]: `${d}s` }}
                  />
                ))}
              </g>
            )}
          </g>
        </svg>
      )}
    </CelebrationStage>
  )
}
