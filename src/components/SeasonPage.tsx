'use client'
import { Suspense, type ReactNode } from 'react'
import { useSearchParams, usePathname } from 'next/navigation'
import { seasonForDisplay, seasonForLogging } from '@/lib/seasons'
import { availableYears, seasonLabel, type Purpose } from '@/lib/years'
import { useRegistration } from '@/lib/useRegistration'
import Navigation from './Navigation'

import { SelectedSeason, useSelectedSeason } from '@/lib/seasonContext'
export { SelectedSeason, useSelectedSeason }

export function YearMenu({ purpose = 'results', action }: { purpose?: Purpose; action?: ReactNode }) {
  const season = useSelectedSeason()
  const target = seasonForLogging()
  const pathname = usePathname()
  const years = availableYears(purpose)
  const upcoming = target.year > seasonForDisplay().year
  const previous = pathname === '/dashboard' && season.year === target.year ? years[1] : undefined
  const link = previous
    ? { href: '/dashboard?year=' + previous.year, text: `My ${previous.year} results` }
    : season.year !== target.year
      ? { href: '/dashboard', text: `${target.year} dashboard` }
      : null
  const canSwitch = years.length > 1

  return (
    <section className="season-bar" aria-label="Challenge season">
      <div className="season-bar-row">
        <div className="season-choice">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h1m3 0h1M7 17h2m3 0h1" />
          </svg>
          <strong>{season.year}</strong>
          <span className="season-status">{seasonLabel(season)}</span>
          {canSwitch && <>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m3 6 5 5 5-5" />
            </svg>
            <select aria-label="Season" value={season.year} onChange={event => {
              const url = new URL(location.href)
              url.searchParams.set('year', event.target.value)
              location.assign(url)
            }}>
              {years.map(s => <option value={s.year} key={s.year}>{s.year} · {seasonLabel(s)}</option>)}
            </select>
          </>}
        </div>
        {action}
        {link && <a className="season-shortcut" href={link.href}>
          {link.text}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 10h14m-6-6 6 6-6 6" />
          </svg>
        </a>}
      </div>
      {purpose === 'results' && upcoming && (
        <p className="season-opening">The {target.year} leaderboard opens <strong>July 1</strong>.</p>
      )}
    </section>
  )
}

type Props = { purpose?: Purpose; children: ReactNode }
function ResolveSeason({ purpose = 'results', children }: Props) {
  const requested = useSearchParams().get('year')
  const path = usePathname()
  const phase = useRegistration()
  if (!phase) return null
  const years = availableYears(purpose)
  const season = requested === null ? years[0] : years.find(s => String(s.year) === requested)
  if (!season) return <><Navigation /><main className="pt-32 text-center">Season unavailable. <a className="underline" href={path}>View latest season</a></main></>
  return <SelectedSeason.Provider key={season.year} value={season}>{children}</SelectedSeason.Provider>
}
export default function SeasonPage(props: Props) {
  return <Suspense fallback={null}><ResolveSeason {...props} /></Suspense>
}
