'use client'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { track } from '@vercel/analytics'
import Navigation from '@/components/Navigation'
import { BoardHeader, Identity, Metrics, useDesktop, useViewer } from '@/components/DesktopBoard'
import { StandingsTable } from '@/app/leaderboard/DesktopStandings'
import { useStandings } from '@/app/leaderboard/useStandings'
import ClickableName from '@/components/UserPushupChartModal'
import { createClient, isValidStateCode, US_STATES } from '@/lib/supabase'

interface StateStats {
  state_code: string
  participants: number
  total_pushups: number
  avg_pushups: number
  state_rank: number
}

type Filter = 'all' | 'streak' | 'daily'

export default function StateBoardClient() {
  return <SeasonPage purpose="results"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const params = useParams()
  const router = useRouter()
  const stateCode = String(params.code || '').toUpperCase()
  const stateName = US_STATES[stateCode]
  const [stats, setStats] = useState<StateStats | null>(null)
  const desktop = useDesktop()
  const viewer = useViewer(desktop)
  const ended = Date.now() >= Date.parse(season.loggingClosesAt)
  const [filter, setFilter] = useState<Filter>('all')
  const [copied, setCopied] = useState(false)

  const { rows, visible, outside, error, personalError, retry } = useStandings(season.year, filter, ended, viewer, stateCode)
  const mine = visible ?? outside
  const featured = mine ?? rows?.[0]
  const entry = featured?.entry
  const shareState = async () => {
    const url = `${window.location.origin}/states/${stateCode}?year=${season.year}`
    const text = stats?.total_pushups
      ? `${stateName} has ${stats.total_pushups.toLocaleString()} push-ups on the Liberty Lift 1776 board (#${stats.state_rank} nationally).`
      : `Put ${stateName} on the Liberty Lift 1776 board. 1,776 push-ups in July:`

    if (typeof navigator.share === 'function') {
      track('share_clicked', { channel: 'native', context: 'state_board' })
      try {
        await navigator.share({ title: `Liberty Lift 1776 — ${stateName}`, text, url })
      } catch {
        // user dismissed the share sheet
      }
      return
    }

    track('share_clicked', { channel: 'copy', context: 'state_board' })
    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // clipboard unavailable
    }
  }

  useEffect(() => {
    if (!isValidStateCode(stateCode)) {
      router.push('/states')
      return
    }

    let active = true
    createClient().from('season_state_leaderboard').select('*')
      .eq('season_year', season.year).eq('state_code', stateCode).maybeSingle()
      .then(({ data }) => { if (active) setStats(data) })
    return () => { active = false }
  }, [season.year, router, stateCode])

  const totalPushups = stats?.total_pushups || 0
  const participants = stats?.participants || 0
  const avgPushups = stats?.avg_pushups || 0
  const stateRank = stats?.state_rank || null

  return (
    <>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-4xl mx-auto standings-board">
          <YearMenu purpose="results" action={<Link className="hidden lg:block standings-hall" href={`/states?year=${season.year}`}>← All states</Link>} />
          <BoardHeader title={stateName || stateCode} tag="State board" year={season.year}>
            Top 100 patriots by {filter === 'all' ? 'total push-ups' : filter === 'daily' ? 'best day' : ended ? 'best streak' : 'current streak'}.
          </BoardHeader>
          <div className="lg:hidden">
            <Link href={`/states?year=${season.year}`} className="inline-flex items-center gap-2 text-white/60 hover:text-white mb-6 transition-colors">
              ← Back to states
            </Link>

            <div className="mb-8">
              <div className="app-eyebrow mb-3">State board</div>
              <h1 className="app-title text-6xl sm:text-7xl">{stateName || stateCode}</h1>
              <p className="text-white/60 mt-3">
                {stateName || stateCode} lifters putting reps on the national board.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-liberty-red">
                  {stateRank ? `#${stateRank}` : '-'}
                </div>
                <div className="text-xs text-white/50 uppercase">National Rank</div>
              </div>
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-white">{participants}</div>
                <div className="text-xs text-white/50 uppercase">Patriots</div>
              </div>
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-white">{totalPushups.toLocaleString()}</div>
                <div className="text-xs text-white/50 uppercase">Push-ups</div>
              </div>
              <div className="card p-4 text-center">
                <div className="font-bebas text-3xl text-white">{avgPushups}</div>
                <div className="text-xs text-white/50 uppercase">Avg Per Patriot</div>
              </div>
            </div>

          </div>
          <div className="standings-layout">
            {desktop && <aside>
              <div className="standings-summary">
                {personalError && <p className="standings-panel">Your rank is unavailable. <button className="underline" onClick={retry}>Retry</button></p>}
                {featured && entry && 'total_pushups' in entry && <section className="standings-panel">
                  <h2>{mine ? 'Your standing' : 'State leader'}</h2>
                  <Identity value={`#${featured.rank}`} name={entry.display_name || 'Anonymous'}>
                    {stateName} · #{entry.global_rank} nationally by total
                  </Identity>
                  <Metrics items={{ 'Push-ups': entry.total_pushups, 'Best day': entry.best_day,
                    [ended ? 'Best streak' : 'Current streak']: ended ? entry.longest_streak : entry.current_streak,
                    'Days logged': entry.days_logged }} />
                </section>}
                <section className="standings-panel">
                  <h2>{stateName} totals</h2>
                  {stats && <>
                    <div className="board-stat"><span>National rank</span><span>#{stateRank}</span></div>
                    <div className="board-stat"><span>Patriots</span><span>{participants.toLocaleString()}</span></div>
                    <div className="board-stat"><span>Push-ups</span><span>{totalPushups.toLocaleString()}</span></div>
                    <div className="board-stat"><span>Average per patriot</span><span>{avgPushups.toLocaleString()}</span></div>
                  </>}
                  <button onClick={shareState} className="standings-find mt-4">{copied ? 'Link copied!' : 'Share state board ↗'}</button>
                </section>
              </div>
            </aside>}
            <section className="standings-results">
              <div className="standings-tabs three-tabs flex justify-center gap-2 mb-8">
                {[
                  { key: 'all', label: 'Total Push-ups' },
                  { key: 'streak', label: ended ? 'Best Streak' : 'Current Streak' },
                  { key: 'daily', label: 'Best Day' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    aria-pressed={filter === tab.key}
                    onClick={() => setFilter(tab.key as Filter)}
                    className={`px-4 py-2 text-xs font-extrabold uppercase tracking-[0.1em] transition-colors border ${
                      filter === tab.key
                        ? 'bg-liberty-red border-liberty-red text-white'
                        : 'bg-transparent border-white/20 text-white/70 hover:bg-white hover:text-liberty-dark'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {error ? <p role="alert" className="p-6">Couldn’t load rankings. <button className="underline" onClick={retry}>Retry</button></p> : !rows ? (
                <div className="text-center text-white/50 py-12">Loading {stateName || stateCode}...</div>
              ) : rows.length === 0 ? (
                <div className="card p-12 text-center">
                  <h2 className="font-bebas text-3xl text-liberty-red mb-2">No reps logged here yet.</h2>
                  <p className="text-white/60 mb-6">
                    Be the first to put {stateName || stateCode} on the board.
                  </p>
                  <Link href="/signup" className="btn-gold inline-flex">
                    Join your state
                  </Link>
                </div>
              ) : desktop ? (
                <StandingsTable rows={rows} userId={viewer} ended={ended} filter={filter} local />
              ) : (
                <div className="card overflow-hidden divide-y divide-white/10">
                  {rows.map(({ entry, rank, score }) => 'total_pushups' in entry && (
                    <div key={entry.id} className="flex items-center gap-4 p-4 hover:bg-white/5 transition-colors">
                      <div className={`w-10 h-10 flex items-center justify-center font-bold text-lg ${
                        rank === 1 ? 'bg-liberty-red text-white' :
                        rank === 2 ? 'bg-white text-liberty-dark' :
                        rank === 3 ? 'bg-white/70 text-liberty-dark' :
                        'bg-white/10 text-white/70'
                      }`}>
                        {String(rank).padStart(2, '0')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-white truncate">
                          <ClickableName
                            userId={entry.id}
                            displayName={entry.display_name}
                            stateCode={entry.state_code}
                            className="max-w-full truncate"
                          />
                        </div>
                        <div className="text-sm text-white/50">
                          {`${ended ? entry.longest_streak : entry.current_streak} day streak`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bebas text-2xl text-white">
                          {score.toLocaleString()}
                        </div>
                        <div className="text-xs text-white/50">
                          {filter === 'streak' ? 'days' : filter === 'daily' ? 'in one day' : 'push-ups'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </section>
          </div>
          <div className="mt-8 text-center lg:hidden">
            <p className="text-white/60 mb-4">
              Share this state board with people from {stateName || stateCode} and move the ranking.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button onClick={shareState} className="btn-gold px-6 py-3">
                {copied ? 'Link copied!' : `Share the ${stateName || stateCode} board`}
              </button>
              <Link href={`/states?year=${season.year}`} className="campaign-button campaign-button-light">
                View all states <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
