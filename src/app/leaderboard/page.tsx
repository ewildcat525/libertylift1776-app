'use client'

import { BoardHeader, useDesktop } from '@/components/DesktopBoard'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'
import { createClient, US_STATES } from '@/lib/supabase'
import { challengePhase, finalPushPhase, localDateString, seasonForDisplay, seasonForLogging } from '@/lib/dates'
import CommunityMilestoneBanner from '@/components/CommunityMilestoneBanner'
import FinalPushBanner from '@/components/FinalPushBanner'
import Navigation from '@/components/Navigation'
import ClickableName from '@/components/UserPushupChartModal'
import { useRegistration } from '@/lib/useRegistration'
import { canUseChat } from '@/lib/flags'
import { categories, type Category, type Standing } from './standings'
import { useStandings } from './useStandings'
import RecruitInvite from './RecruitInvite'
import { StandingsTable, StandingPanel } from './DesktopStandings'

export default function LeaderboardPage() {
  return <SeasonPage purpose="results"><Content /></SeasonPage>
}

// SeasonPage mounts this subtree on the client and keys it by season.
function Content() {
  const season = useSelectedSeason()
  const registration = useRegistration()
  const current = seasonForDisplay()
  const target = seasonForLogging()
  const phase = season.year < current.year ? 'ended' : challengePhase()
  const ended = phase === 'ended'
  const [filter, setFilter] = useState<Category>(() => {
    const tab = new URLSearchParams(location.search).get('tab')
    if (tab === 'recruits' || tab === 'finalpush') return tab
    return season.year === current.year && finalPushPhase() === 'live' ? 'finalpush' : 'all'
  })
  const [userId, setUserId] = useState<string | null>(null)
  const [showChat, setShowChat] = useState(false)
  const desktop = useDesktop()
  const results = useRef<HTMLElement>(null)
  const final = filter === 'finalpush'
  const { rows, visible, outside, error, personalError, retry } = useStandings(
    season.year, filter, ended, final && !desktop ? null : userId,
  )

  useEffect(() => {
    createClient().auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id ?? null)
      setShowChat(canUseChat(user?.email))
    })
  }, [])

  // Direct links can open a category beyond the visible mobile tab strip.
  useEffect(() => {
    if (desktop) return
    const tabs = results.current?.querySelector<HTMLElement>('.standings-tabs')
    const active = tabs?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    if (tabs && active) {
      tabs.scrollLeft += active.getBoundingClientRect().left - tabs.getBoundingClientRect().left
        - (tabs.clientWidth - active.offsetWidth) / 2
    }
  }, [desktop, filter])

  function select(next: Category) {
    const board = results.current
    if (desktop && board && board.getBoundingClientRect().top < 65) board.scrollIntoView()
    setFilter(next)
  }

  function findMe() {
    const name = results.current?.querySelector<HTMLButtonElement>('tr.is-you button')
    if (!name) return
    const { top, bottom } = name.getBoundingClientRect()
    if (top < 190 || bottom > window.innerHeight - 28) name.scrollIntoView({ block: 'center' })
    name.focus({ preventScroll: true })
  }

  const hall = <Link href={`/finale?year=${season.year}`} className="standings-hall inline-flex items-center min-h-11 text-sm font-semibold text-liberty-gold hover:underline">
    Hall of Honor →
  </Link>
  const finalLink = ended || phase === 'grace' ? hall : (
    <Link href={`/final-push?year=${season.year}`} className="text-sm text-liberty-gold hover:underline">
      Watch the day live in the war room →
    </Link>
  )
  const provisional = phase === 'grace' && <p className="text-white/70 mt-3">Results are provisional until July logging closes.</p>
  const extras = !ended && (
    <div className="native-board-extras">
      <CommunityMilestoneBanner userId={userId} className="mb-8" />
      <FinalPushBanner userId={userId} className="mb-8" />
    </div>
  )
  const invite = filter === 'recruits' && (registration === 'practice' || registration === 'official') && (
    <RecruitInvite key={userId} userId={userId} archivedYear={ended ? season.year : undefined} />
  )
  const upcoming = final && localDateString() < season.finalPushOn

  return (
    <>
      <Navigation />
      <main className="native-standings-screen min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="standings-board max-w-4xl mx-auto">
          <YearMenu purpose="results" action={desktop && ended && hall} />
          {desktop ? (
            <BoardHeader title="Standings" tag="National board" year={season.year}>
              {target.year > current.year ? `The ${target.year} leaderboard opens July 1.` :
                phase === 'grace' ? 'Results are provisional until July logging closes.' : null}
            </BoardHeader>
          ) : (
            <header className="mb-5">
              <div className="app-eyebrow mb-2">National board</div>
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <h1 className="app-title text-5xl sm:text-7xl">Standings</h1>
                {ended && hall}
              </div>
              {provisional}
            </header>
          )}

          {!desktop && extras}
          <div className="standings-layout">
            {desktop && (
              <aside>
                <StandingPanel
                  invite={invite} filter={filter} ended={ended} userId={userId} leader={rows?.[0]}
                  mine={visible ?? outside} inList={!!visible} onFind={findMe} onSelect={select}
                  failed={personalError || error} retry={retry}
                />
                {extras}
              </aside>
            )}
            <section className="standings-results" aria-label="National standings" ref={results}>
              <div className="standings-tabs -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:justify-center sm:px-0" role="group" aria-label="Leaderboard category">
                {(Object.keys(categories) as Category[]).map(key => (
                  <button
                    key={key}
                    onClick={() => select(key)}
                    aria-pressed={filter === key}
                    className={`min-h-11 shrink-0 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.1em] transition-colors border ${
                      filter === key
                        ? 'bg-liberty-red border-liberty-red text-white'
                        : 'bg-transparent border-white/20 text-white/70 hover:bg-white hover:text-liberty-dark'
                    }`}
                  >
                    {key === 'finalpush' && !desktop && '🔥 '}
                    {key === 'streak' && desktop && !ended ? 'Current streak' : categories[key]}
                  </button>
                ))}
              </div>
              {!desktop && invite}
              {error ? (
                <div role="alert" className="p-10 text-center">
                  Couldn’t load standings. <button className="underline" onClick={retry}>Try again</button>
                </div>
              ) : !rows ? (
                <div className="native-board-loading text-center text-white/60 py-12" role="status"><span />Loading standings…</div>
              ) : !rows.length ? (
                <div className="card p-12 text-center">
                  <h2 className="font-bebas text-3xl text-liberty-red mb-2">
                    {upcoming ? 'This board fills on July 31.' : 'No one on the board yet.'}
                  </h2>
                  <p className="text-white/60">
                    {upcoming ? `The biggest verified single-day total takes the crown, within the ${season.dailyCap.toLocaleString()}-rep daily limit.` :
                      ended ? 'There are no recorded results for this board.' : 'Be the first to log your push-ups and claim the top spot.'}
                  </p>
                </div>
              ) : desktop ? (
                <StandingsTable rows={rows} filter={filter} ended={ended} userId={userId} />
              ) : (
                <>
                  <MobileList rows={rows} userId={userId} filter={filter} ended={ended} />
                  {outside && !final && (
                    <div className="mt-4">
                      <div className="app-eyebrow mb-2">Your standing</div>
                      <MobileList rows={[outside]} userId={userId} filter={filter} ended={ended} />
                    </div>
                  )}
                </>
              )}
              {final && rows && <div className="text-center my-4">{finalLink}</div>}
            </section>
          </div>

          {showChat && (
            <Link href="/chat" className="card mt-8 p-5 flex items-center justify-between gap-4 hover:bg-white/5 transition-colors group">
              <div>
                <div className="font-bebas text-2xl text-liberty-red">Got something to say? 🗣️</div>
                <p className="text-sm text-white/60">Take it to the nationwide chat.</p>
              </div>
              <span className="text-liberty-gold text-sm font-bold group-hover:translate-x-1 transition-transform">→</span>
            </Link>
          )}
        </div>
      </main>
    </>
  )
}

function MobileList({ rows, userId, filter, ended }: {
  rows: Standing[]; userId: string | null; filter: Category; ended: boolean
}) {
  const units = { all: 'push-ups', streak: 'days', daily: 'in one day', recruits: 'recruited', finalpush: 'on July 31' }
  return (
    <div className="native-leaderboard-list card overflow-hidden divide-y divide-white/10" role="list">
      {rows.map(({ entry, rank, score }) => (
        <div key={entry.id} className={`native-leaderboard-row flex items-center gap-4 p-4 transition-colors ${entry.id === userId ? 'is-you' : ''}`} role="listitem">
          <div className={`native-rank-badge w-10 h-10 flex items-center justify-center font-bold text-lg ${
            rank === 1 ? 'bg-liberty-red text-white' :
            rank === 2 ? 'bg-white text-liberty-dark' :
            rank === 3 ? 'bg-white/70 text-liberty-dark' :
            'bg-white/10 text-white/70'
          }`}>
            {String(rank).padStart(2, '0')}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-white truncate">
              <ClickableName userId={entry.id} displayName={entry.display_name} stateCode={entry.state_code} className="max-w-full truncate" />
            </div>
            <div className="text-sm text-white/50">
              {entry.state_code ? US_STATES[entry.state_code] : 'No state'}
              {'longest_streak' in entry && (ended
                ? entry.longest_streak > 0 && ` / best streak ${entry.longest_streak} days`
                : entry.current_streak > 0 && ` / ${entry.current_streak} day streak`)}
            </div>
          </div>
          <div className="text-right">
            <div className="font-bebas text-2xl text-white">{score.toLocaleString()}</div>
            <div className="text-xs text-white/50">{units[filter]}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
