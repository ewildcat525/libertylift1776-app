'use client'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { createClient, US_STATES } from '@/lib/supabase'
import { BoardHeader, Identity, Metrics, Place, useDesktop, useViewer } from '@/components/DesktopBoard'
import Navigation from '@/components/Navigation'

interface StateStats {
  state_code: string
  participants: number
  total_pushups: number
  avg_pushups: number
  state_rank: number
}

export default function StatesPage() {
  return <SeasonPage purpose="results"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const [stateStats, setStateStats] = useState<StateStats[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = useMemo(() => createClient(), [])

  const desktop = useDesktop()
  const viewer = useViewer(desktop)
  const [mine, setMine] = useState<{ state_code: string | null; total_pushups: number } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!viewer) return
    let active = true
    supabase.from('season_leaderboard').select('state_code, total_pushups')
      .eq('season_year', season.year).eq('id', viewer).maybeSingle()
      .then(({ data }) => { if (active) setMine(data) })
    return () => { active = false }
  }, [viewer, season.year, supabase])

  useEffect(() => {
    const loadStats = async () => {
      const { data, error } = await supabase
        .from('season_state_leaderboard')
        .select('*').eq('season_year', season.year)
        .order('total_pushups', { ascending: false })
      
      setFailed(!!error)
      setStateStats(data || [])
      setLoading(false)
    }

    loadStats()
  }, [season, supabase])

  const patriots = stateStats.reduce((sum, s) => sum + s.participants, 0)
  const reps = stateStats.reduce((sum, s) => sum + s.total_pushups, 0)
  const average = patriots ? Math.round(reps / patriots) : 0
  const home = stateStats.find(s => s.state_code === mine?.state_code)
  const featured = home ?? stateStats[0]
  const stateUrl = (code: string) => `/states/${code}?year=${season.year}`

  return (
    <>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-4xl mx-auto standings-board">
          <YearMenu purpose="results" />
          <BoardHeader title="State Battle" tag="State standings" year={season.year}>
            Select a state to see its top patriots.
          </BoardHeader>
          {!desktop && <>
            <div className="mb-8">
              <div className="app-eyebrow mb-3">State versus state</div>
              <h1 className="app-title text-6xl sm:text-7xl">State Battle</h1>
              <p className="text-white/60 mt-3">Fifty states compete for push-up supremacy.</p>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-liberty-red">
                  {stateStats.length}
                </div>
                <div className="text-xs text-white/50 uppercase">States Active</div>
              </div>
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-white">
                  {patriots}
                </div>
                <div className="text-xs text-white/50 uppercase">Total Patriots</div>
              </div>
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-white">
                  {reps.toLocaleString()}
                </div>
                <div className="text-xs text-white/50 uppercase">Total Push-ups</div>
              </div>
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-white">
                  {average}
                </div>
                <div className="text-xs text-white/50 uppercase">Avg Per Patriot</div>
              </div>
            </div>

          </>}
          {failed ? <p role="alert">Couldn’t load state rankings. Please refresh.</p> :
          loading ? (
            <div className="text-center text-white/50 py-12">Loading state rankings...</div>
          ) : stateStats.length === 0 ? (
            <div className="card p-12 text-center">
              <h2 className="font-bebas text-3xl text-liberty-red mb-2">No states on the board yet.</h2>
              <p className="text-white/60">Be the first to represent your state in the push-up challenge.</p>
            </div>
          ) : desktop ? (
            <div className="standings-layout">
              <aside>
                <div className="standings-summary">
                  <section className="standings-panel">
                    <div className="flex items-center justify-between">
                      <h2>{home ? 'Your state' : 'Leading state'}</h2>
                      <Link href={stateUrl(featured.state_code)} className="standings-find">View board →</Link>
                    </div>
                    <Identity value={`#${featured.state_rank}`} name={US_STATES[featured.state_code] || featured.state_code}>
                      National rank
                    </Identity>
                    <Metrics items={{
                      'Push-ups': featured.total_pushups, Patriots: featured.participants,
                      'Avg per patriot': featured.avg_pushups,
                      ...(home && mine ? { 'Your reps': mine.total_pushups } : { 'Active states': stateStats.length }),
                    }} />
                  </section>
                  <section className="standings-panel">
                    <h2>Across the country</h2>
                    <div className="board-stat"><span>Active states</span><span>{stateStats.length}</span></div>
                    <div className="board-stat"><span>Patriots</span><span>{patriots.toLocaleString()}</span></div>
                    <div className="board-stat"><span>Push-ups</span><span>{reps.toLocaleString()}</span></div>
                    <div className="board-stat"><span>Average per patriot</span><span>{average.toLocaleString()}</span></div>
                  </section>
                </div>
              </aside>
              <section className="standings-results">
                <h2>State rankings</h2>
                <table className="state-table" aria-label="State rankings">
                  <thead><tr>
                    <th scope="col">Rank</th><th scope="col">State</th><th scope="col">Patriots</th>
                    <th scope="col">Avg / person</th><th scope="col" aria-sort="descending">Push-ups <span aria-hidden="true">↓</span></th>
                  </tr></thead>
                  <tbody>{stateStats.map(state => (
                    <tr key={state.state_code} className={state === home ? 'is-you' : undefined}>
                      <td><Place rank={state.state_rank} /></td>
                      <td><Link href={stateUrl(state.state_code)}>{US_STATES[state.state_code] || state.state_code}</Link>
                        {state === home && <span className="standings-you ml-2">You</span>}
                      </td>
                      <td>{state.participants.toLocaleString()}</td>
                      <td>{state.avg_pushups.toLocaleString()}</td>
                      <td className="font-bebas">{state.total_pushups.toLocaleString()}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </section>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="divide-y divide-white/10">
                {stateStats.map((state) => (
                  <Link
                    key={state.state_code}
                    href={stateUrl(state.state_code)}
                    className="flex items-center gap-4 p-4 hover:bg-white/5 transition-colors"
                    aria-label={`View ${US_STATES[state.state_code] || state.state_code} state leaderboard`}
                  >
                    <div className={`w-10 h-10 flex items-center justify-center font-bold text-lg ${
                      state.state_rank === 1 ? 'bg-liberty-red text-white' :
                      state.state_rank === 2 ? 'bg-white text-liberty-dark' :
                      state.state_rank === 3 ? 'bg-white/70 text-liberty-dark' :
                      'bg-white/10 text-white/70'
                    }`}>
                      {String(state.state_rank).padStart(2, '0')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-white flex items-center gap-2">
                        {US_STATES[state.state_code] || state.state_code}
                      </div>
                      <div className="text-sm text-white/50">
                        {state.participants} patriot{state.participants !== 1 ? 's' : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bebas text-2xl text-white">
                        {state.total_pushups.toLocaleString()}
                      </div>
                      <div className="text-xs text-white/50">
                        avg {state.avg_pushups}/person
                      </div>
                    </div>
                    <div className="text-white/30" aria-hidden="true">→</div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Call to Action */}
          <div className="mt-8 text-center lg:hidden">
            <p className="text-white/60 mb-4">
              Rep your state! Set your state in your profile to contribute to your state&apos;s ranking.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
