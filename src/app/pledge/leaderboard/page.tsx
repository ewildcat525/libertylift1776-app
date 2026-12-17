'use client'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import { useState, useEffect, useMemo } from 'react'
import { createClient, US_STATES } from '@/lib/supabase'
import { BoardHeader, Identity, Metrics, Place, useDesktop, useViewer } from '@/components/DesktopBoard'
import { competitionRanks } from '@/app/leaderboard/standings'
import Navigation from '@/components/Navigation'
import ClickableName from '@/components/UserPushupChartModal'
import Link from 'next/link'

interface PledgeLeaderEntry {
  user_id: string
  display_name: string
  state_code: string | null
  charity: 'wounded_warrior' | 'save_the_children'
  pledge_type: 'per_completed' | 'per_short'
  rate_cents: number
  total_pushups: number
  pledged_amount: number
}

const CHARITY_INFO = {
  wounded_warrior: { name: 'Wounded Warrior Project', logo: '🎖️', shortName: 'WWP' },
  save_the_children: { name: 'Save the Children', logo: '🌍', shortName: 'STC' },
}

const LEADERBOARD_LIMIT = 100

export default function PledgeLeaderboardPage() {
  return <SeasonPage purpose="results"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const [entries, setEntries] = useState<PledgeLeaderEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const desktop = useDesktop()
  const viewer = useViewer(desktop)
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const loadLeaderboard = async () => {
      const { data: leaders, error } = await supabase
        .from('season_pledge_leaderboard')
        .select('user_id, display_name, state_code, charity, pledge_type, rate_cents, total_pushups, pledged_amount').eq('season_year', season.year)
        .order('pledged_amount', { ascending: false })
        .order('user_id')
        .limit(LEADERBOARD_LIMIT)

      setFailed(!!error)
      if (!leaders || leaders.length === 0) {
        setLoading(false)
        return
      }

      const combined = leaders.map((leader) => ({
        ...leader,
        pledged_amount: Number(leader.pledged_amount),
      })) as PledgeLeaderEntry[]
      
      setEntries(combined)
      setLoading(false)
    }

    loadLeaderboard()
  }, [season, supabase])

  const cents = entries.map(e => Math.round(e.pledged_amount * 100))
  const ranks = competitionRanks(cents)
  const totalPledged = cents.reduce((total, amount) => total + amount, 0) / 100
  const mine = entries.findIndex(entry => entry.user_id === viewer)
  const featured = entries[Math.max(0, mine)]
  const history = '/pledge?year=' + season.year
  const money = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

  return (
    <>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-4xl mx-auto standings-board">
          <YearMenu purpose="results" />
          <BoardHeader title="Pledges" tag="Pledge board" year={season.year}>
            Top {LEADERBOARD_LIMIT} confirmed pledges by estimated amount.
          </BoardHeader>
          <div className="lg:hidden">
            <div className="mb-8">
              <Link href={history} className="inline-block text-liberty-gold mb-4 underline">My pledge and history</Link>
              <div className="app-eyebrow mb-3">Pledge board</div>
              <h1 className="app-title text-6xl sm:text-7xl">Pledge Leaderboard</h1>
              <p className="text-white/60 mt-3">The top {LEADERBOARD_LIMIT} confirmed pledges for {season.year}.</p>
            </div>

            {/* Total Pledged Banner */}
            <div className="card p-8 mb-8 text-center">
              <div className="text-white/60 mb-2">Top {LEADERBOARD_LIMIT} pledged to Wounded Warrior Project</div>
              <div className="font-bebas text-7xl text-liberty-red mb-2">
                ${totalPledged.toFixed(2)}
              </div>
              <div className="flex justify-center items-center gap-2 text-sm text-white/50">
                <span>🎖️</span>
                <span>Estimated pledges from official reps · Payments are made directly to the charity</span>
              </div>
            </div>

          </div>
          {failed ? <p role="alert">Couldn’t load pledges. Please refresh.</p> : loading ? (
            <div className="text-center text-white/50 py-12">Loading pledges...</div>
          ) : entries.length === 0 ? (
            <div className="card p-12 text-center">
              <h2 className="font-bebas text-3xl text-liberty-red mb-2">No pledges yet.</h2>
              <p className="text-white/60 mb-6">Be the first to make a pledge and support a great cause.</p>
              <Link href="/pledge" className="btn-gold px-6 py-3 inline-block">
                My pledges
              </Link>
            </div>
          ) : desktop ? (
            <div className="standings-layout">
              <aside>
                <div className="standings-summary">
                  <section className="standings-panel">
                    <div className="flex justify-between items-center">
                      <h2>{mine >= 0 ? 'Your pledge' : 'Leading pledge'}</h2>
                      <Link href={history} className="standings-find">My history →</Link>
                    </div>
                    <Identity value={`#${ranks[Math.max(0, mine)]}`} name={featured.display_name || 'Anonymous'}>
                      {CHARITY_INFO[featured.charity].name}
                    </Identity>
                    <Metrics items={{ 'Push-ups': featured.total_pushups,
                      [featured.pledge_type === 'per_short' ? 'Per rep short' : 'Per rep']: money(featured.rate_cents / 100) }} />
                    <div className="board-stat mt-2"><span>Estimated pledge</span><span>{money(featured.pledged_amount)}</span></div>
                  </section>
                  <section className="standings-panel">
                    <h2>Top {LEADERBOARD_LIMIT} pledged</h2>
                    <p className="font-bebas text-6xl text-liberty-gold mt-4">{money(totalPledged)}</p>
                    <p className="mt-2 text-sm text-white/70">Estimated from official reps. Participants donate directly to the charity at the end of July.</p>
                    <Link className="standings-find mt-5 w-fit" href="/pledge">My pledge →</Link>
                  </section>
                </div>
              </aside>
              <section className="standings-results">
                <h2>Pledge rankings</h2>
                <table className="pledge-table" aria-label="Pledge rankings">
                  <thead><tr>
                    <th scope="col">Rank</th><th scope="col">Patriot</th><th scope="col">State</th>
                    <th scope="col">Rate</th><th scope="col">Push-ups</th>
                    <th scope="col" aria-sort="descending">Pledged <span aria-hidden="true">↓</span></th>
                  </tr></thead>
                  <tbody>{entries.map((entry, index) => (
                    <tr key={entry.user_id} className={index === mine ? 'is-you' : undefined}>
                      <td><Place rank={ranks[index]} /></td>
                      <td>
                        <div className="flex items-center gap-2">
                          <ClickableName userId={entry.user_id} displayName={entry.display_name} stateCode={entry.state_code} className="truncate min-w-0" />
                          {index === mine && <span className="standings-you">You</span>}
                        </div>
                        {entry.charity !== 'wounded_warrior' && <small>{CHARITY_INFO[entry.charity].name}</small>}
                      </td>
                      <td>{entry.state_code ? US_STATES[entry.state_code] : 'No state'}</td>
                      <td>{money(entry.rate_cents / 100)}{entry.pledge_type === 'per_short' && ' / short'}</td>
                      <td>{entry.total_pushups.toLocaleString()}</td>
                      <td className="font-bebas">{money(entry.pledged_amount)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </section>
            </div>
          ) : (
            <div className="card overflow-hidden divide-y divide-white/10">
              {entries.map((entry, index) => {
                const charityInfo = CHARITY_INFO[entry.charity]
                return (
                  <div key={entry.user_id} className="flex items-center gap-4 p-4 hover:bg-white/5 transition-colors">
                    {/* Rank */}
                    <div className={`w-10 h-10 flex items-center justify-center font-bold text-lg ${
                      ranks[index] === 1 ? 'bg-liberty-red text-white' :
                      ranks[index] === 2 ? 'bg-white text-liberty-dark' :
                      ranks[index] === 3 ? 'bg-white/70 text-liberty-dark' :
                      'bg-white/10 text-white/70'
                    }`}>
                      {String(ranks[index]).padStart(2, '0')}
                    </div>

                    {/* User info */}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-white truncate">
                        <ClickableName
                          userId={entry.user_id}
                          displayName={entry.display_name}
                          stateCode={entry.state_code}
                          className="max-w-full truncate"
                        />
                      </div>
                      <div className="text-sm text-white/50 flex items-center gap-2">
                        <span>{charityInfo.logo} {charityInfo.shortName}</span>
                        <span>•</span>
                        <span>{entry.pledge_type === 'per_completed' ? '🥕' : '🔥'} ${(entry.rate_cents / 100).toFixed(2)}/push-up</span>
                        {entry.state_code && (
                          <>
                            <span>•</span>
                            <span>{US_STATES[entry.state_code] || entry.state_code}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Amount */}
                    <div className="text-right">
                      <div className="font-bebas text-2xl text-liberty-gold">
                        ${entry.pledged_amount.toFixed(2)}
                      </div>
                      <div className="text-xs text-white/50">
                        {entry.total_pushups.toLocaleString()} push-ups
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* CTA */}
          <div className="mt-8 text-center lg:hidden">
            <Link href="/pledge" className="text-liberty-gold hover:underline">
              Make your pledge →
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
