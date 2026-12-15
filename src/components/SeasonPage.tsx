'use client'
import { Suspense, type ReactNode } from 'react'
import { useSearchParams, usePathname } from 'next/navigation'
import { seasonForDisplay, seasonForLogging } from '@/lib/seasons'
import { availableYears, seasonLabel, type Purpose } from '@/lib/years'
import { useRegistration } from '@/lib/useRegistration'
import Navigation from './Navigation'

import { SelectedSeason, useSelectedSeason } from '@/lib/seasonContext'
export { SelectedSeason, useSelectedSeason }

export function YearMenu({ purpose = 'results' }: { purpose?: Purpose }) {
  const season = useSelectedSeason()
  const target = seasonForLogging()
  const pathname = usePathname()
  const years = availableYears(purpose)
  const upcoming = target.year > seasonForDisplay().year
  return <section className="mb-6 border-y border-white/15 py-4" aria-label="Challenge season">
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <label className="inline-flex items-center gap-3 text-xs uppercase tracking-widest text-white/70">
        Season
        <select className="bg-neutral-900 border border-white/30 text-white text-base font-semibold px-3 min-h-11"
          value={season.year} onChange={event => {
            const url = new URL(location.href)
            url.searchParams.set('year',event.target.value)
            location.assign(url)
          }}>
          {years.map(s => <option value={s.year} key={s.year}>{s.year} · {seasonLabel(s)}</option>)}
        </select>
      </label>
      {pathname === '/dashboard' && season.year === target.year && years[1]
        ? <a className="text-liberty-gold underline" href={'/dashboard?year='+years[1].year}>My {years[1].year} results</a>
        : season.year !== target.year && <a className="text-liberty-gold underline" href="/dashboard">Open {target.year} dashboard</a>}
    </div>
    {purpose === 'results' && upcoming && <p className="mt-3 font-semibold text-liberty-gold">The {target.year} leaderboard opens July 1. Practice reps stay private.</p>}
  </section>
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
