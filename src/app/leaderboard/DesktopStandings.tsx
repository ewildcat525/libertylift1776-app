import { useState, type ReactNode } from 'react'
import ClickableName, { useUserDailyPushups } from '@/components/UserPushupChartModal'
import { Identity, Place } from '@/components/DesktopBoard'
import { US_STATES, type LeaderboardEntry } from '@/lib/supabase'
import { boardSize, categories, finalSize, type Category, type Standing } from './standings'

type BoardProps = { filter: Category; ended: boolean; userId: string | null }

type TableRow = Omit<Standing, 'entry'> & {
  entry: Pick<LeaderboardEntry, 'id' | 'display_name' | 'state_code'> & Partial<Pick<LeaderboardEntry, 'global_rank'>> &
    (Pick<LeaderboardEntry, 'total_pushups' | 'longest_streak' | 'current_streak' | 'best_day'> | { final_day_pushups: number })
}

export function StandingsTable({ rows, filter, ended, userId, local, practice }: BoardProps & {
  rows: TableRow[]; local?: boolean; practice?: boolean
}) {
  if (practice) return (
    <table className="crew-roster" aria-label="Crew roster">
      <thead><tr><th scope="col">Member</th><th scope="col">State</th></tr></thead>
      <tbody>{rows.map(({ entry }) => <tr key={entry.id} className={entry.id === userId ? 'is-you' : undefined}>
        <td>{entry.display_name || 'Anonymous'} {entry.id === userId && <span className="standings-you">You</span>}</td>
        <td>{entry.state_code ? US_STATES[entry.state_code] : 'No state'}</td>
      </tr>)}</tbody>
    </table>
  )
  const final = filter === 'finalpush'
  const streak = ended ? 'Best streak' : 'Streak'
  const heading = { all: 'Push-ups', streak, daily: 'Best day', recruits: 'Recruits', finalpush: 'July 31' }
  return (
    <table className={final ? 'final-standings' : ''} aria-label={filter === 'streak' && !ended ? 'Current streak' : categories[filter]}>
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Patriot</th>
          <th scope="col">{local ? 'National' : 'State'}</th>
          {!final && <>
            <th scope="col">{filter === 'streak' ? 'Best day' : streak}</th>
            <th scope="col">{filter === 'all' ? 'Best day' : 'Push-ups'}</th>
          </>}
          <th scope="col" aria-sort="descending">{heading[filter]} <span aria-hidden="true">↓</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ entry, rank, score }) => (
          <tr key={entry.id} className={entry.id === userId ? 'is-you' : undefined}>
            <td><Place rank={rank} /></td>
            <td>
              <div className="flex items-center gap-2">
                <ClickableName userId={entry.id} displayName={entry.display_name} stateCode={entry.state_code} className="truncate min-w-0" />
                {entry.id === userId && <span className="standings-you">You</span>}
              </div>
            </td>
            <td>{local ? '#'+entry.global_rank : entry.state_code ? US_STATES[entry.state_code] : 'No state'}</td>
            {'total_pushups' in entry && <>
              <td>{filter === 'streak' ? entry.best_day.toLocaleString() : `${ended ? entry.longest_streak : entry.current_streak} days`}</td>
              <td>{(filter === 'all' ? entry.best_day : entry.total_pushups).toLocaleString()}</td>
            </>}
            <td className="font-bebas">{score.toLocaleString()}{filter === 'streak' && ' days'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

type PanelProps = BoardProps & {
  invite: ReactNode
  leader?: Standing
  mine?: Standing | null
  inList: boolean
  onFind: () => void
  onSelect: (category: Category) => void
  failed: boolean
  retry: () => void
}

export function StandingPanel({ invite, filter, ended, userId, leader, mine, inList, onFind, onSelect, failed, retry }: PanelProps) {
  // Visitors and participants without a result see the current category leader.
  const personal = !!userId && mine !== null
  const standing = personal ? mine : leader
  const entry = standing?.entry
  const label = filter === 'streak' && !ended ? 'Current streak' : categories[filter]
  const limit = filter === 'finalpush' ? finalSize : boardSize
  const chartId = personal ? userId : entry?.id

  return (
    <div className="standings-summary">
      <section className="standings-panel">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bebas">{personal ? 'Your standing' : 'National leader'}</h2>
          {inList && <button className="standings-find" onClick={onFind}>Find me <span aria-hidden="true">→</span></button>}
          {mine && !inList && <span className="text-xs text-white/70">{mine.rank > limit ? `Outside top ${limit}` : 'Tied at cutoff'}</span>}
        </div>
        {failed ? (
          <p className="mt-4">Standing unavailable. <button className="underline" onClick={retry}>Retry</button></p>
        ) : standing && entry ? (
          <>
            <Identity value={`#${standing.rank.toLocaleString()}`} name={entry.display_name || 'Anonymous'}>
              {entry.state_code && `${US_STATES[entry.state_code]} · `}{label}
            </Identity>
            <div className="standing-metrics">
              {'total_pushups' in entry ? (
                <>
                  <Metric label="Total push-ups" value={entry.total_pushups} active={filter === 'all'} onClick={() => onSelect('all')} />
                  <Metric label={ended ? 'Best streak (days)' : 'Streak (days)'} value={ended ? entry.longest_streak : entry.current_streak} active={filter === 'streak'} onClick={() => onSelect('streak')} />
                  <Metric label="Best day" value={entry.best_day} active={filter === 'daily'} onClick={() => onSelect('daily')} />
                  <Metric label="Recruits" value={entry.recruits} active={filter === 'recruits'} onClick={() => onSelect('recruits')} />
                </>
              ) : (
                <Metric label="Push-ups on July 31" value={entry.final_day_pushups} active />
              )}
            </div>
            {userId && !personal && <p className="mt-3 text-sm text-white/70">You don’t have a result on this board.</p>}
          </>
        ) : (
          <p className="mt-3 text-sm text-white/70">{leader ? 'Checking your standing…' : 'Rankings appear here as results come in.'}</p>
        )}
      </section>
      {invite || (chartId && <JulyChart key={chartId} id={chartId} personal={personal} />)}
    </div>
  )
}

function Metric({ value, label, active, onClick }: { value: number; label: string; active: boolean; onClick?: () => void }) {
  const content = <><span className="font-bebas">{value.toLocaleString()}</span>{label}</>
  return onClick
    ? <button aria-pressed={active} onClick={onClick}>{content}</button>
    : <div>{content}</div>
}

function JulyChart({ id, personal }: { id: string; personal: boolean }) {
  const { data, summary, loading, error } = useUserDailyPushups(id)
  const [day, setDay] = useState<number | null>(null)
  const best = data.find(point => point.count === summary.bestDay)
  const active = day ? data[day - 1] : best
  const step = summary.bestDay > 500 ? 500 : summary.bestDay > 100 ? 100 : 10
  const max = Math.max(step, Math.ceil(summary.bestDay / step) * step)

  return (
    <section className="standings-panel">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="font-bebas">{personal ? 'Your July' : 'Leader’s July'}</h2>
        {active && summary.total > 0 && <span className="standing-readout" aria-live="polite">
          {active.count === summary.bestDay && 'Best · '}July {active.day} · {active.count.toLocaleString()} reps
        </span>}
      </div>
      {loading || error || !summary.total ? (
        <p className="mt-3 text-sm text-white/70">{loading ? 'Loading July…' : error ? 'Daily totals unavailable.' : 'No daily totals yet.'}</p>
      ) : (
        <div className="standing-chart" role="slider" aria-label="July push-ups by day"
          aria-valuemin={1} aria-valuemax={31} aria-valuenow={active?.day}
          aria-valuetext={`July ${active?.day}, ${active?.count} push-ups`}
          tabIndex={0} onBlur={() => setDay(null)} onMouseLeave={() => setDay(null)}
          onKeyDown={event => {
            const current = active?.day ?? 1
            switch (event.key) {
              case 'ArrowLeft': case 'ArrowDown': setDay(Math.max(1, current - 1)); break
              case 'ArrowRight': case 'ArrowUp': setDay(Math.min(31, current + 1)); break
              case 'Home': setDay(1); break
              case 'End': setDay(31); break
              default: return
            }
            event.preventDefault()
          }}>
          {[0, max / 2, max].map(n => (
            <span key={n} style={{ bottom: `${n / max * 100}%` }}><span>{n}</span></span>
          ))}
          {data.map(point => (
            <div key={point.day} onPointerEnter={() => setDay(point.day)} data-selected={point.day === day}>
              <i style={{ height: `${point.count / max * 100}%` }} data-best={point.day === best?.day} />
              {point.day % 5 === 1 && <span>{point.day}</span>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
