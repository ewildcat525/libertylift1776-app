'use client'

// Where reps get logged: presets, count and date, then the success, error
// and milestone messages. In the iOS app it renders as a bottom sheet.
import ShareProgress from '@/components/ShareProgress'
import { liveStreak } from '@/lib/dates'
import type { Season } from '@/lib/seasons'
import type { Profile, UserStats } from '@/lib/supabase'
import type { MilestoneFact } from './useRepLogger'

const PRESETS = [10, 20, 25, 50, 100]

interface LogCardProps {
  practice?: boolean
  season: Season
  profile: Profile | null
  stats: UserStats | null
  pushupCount: string
  onPushupCountChange: (value: string) => void
  logDate: string
  onLogDateChange: (value: string) => void
  logging: boolean
  onLog: () => void
  showSuccess: boolean
  /** Reps in the set that just saved, for the success note. */
  lastLogged: number
  error: string | null
  fact: MilestoneFact | null
  onDismissFact: () => void
}

export default function LogCard({
  season,
  practice = false,
  profile,
  stats,
  pushupCount,
  onPushupCountChange,
  logDate,
  onLogDateChange,
  logging,
  onLog,
  showSuccess,
  lastLogged,
  error,
  fact,
  onDismissFact,
}: LogCardProps) {
  const share = (context: 'log_success' | 'milestone', className?: string) =>
    profile?.display_name && (
      <ShareProgress
        handle={profile.display_name}
        totalPushups={stats?.total_pushups || 0}
        currentStreak={liveStreak(stats?.current_streak, stats?.last_log_date)}
        stateCode={profile.state_code}
        context={context}
        className={className}
      />
    )

  return (
    <>
      <div id="log-pushups" className="card p-5 sm:p-8 mb-8" aria-labelledby="log-pushups-title">
        <h2 id="log-pushups-title" className="font-bebas text-3xl text-liberty-red mb-5 text-center">
          {practice ? 'Log practice push-ups' : 'Log your push-ups'}
        </h2>

        <div className="native-safety-note mb-5 border border-amber-300/25 bg-amber-300/[0.06] p-4 text-sm leading-relaxed text-amber-100/80" role="note">
          <strong className="text-amber-100">Train safely.</strong> Use controlled form, rest
          between sets, and stop if anything feels wrong. Limit of {season.perLogCap.toLocaleString()} per set and {season.dailyCap.toLocaleString()} per day.
        </div>

        {/* Quick Add Buttons */}
        <div className="native-log-presets grid grid-cols-5 gap-2 mb-4" aria-label="Rep presets">
          {PRESETS.map((num) => (
            <button
              key={num}
              type="button"
              disabled={logging}
              onClick={() => onPushupCountChange(num.toString())}
              className={`min-h-12 ${pushupCount === num.toString() ? 'bg-liberty-red text-white' : 'bg-white/10 hover:bg-white/20'} text-sm font-bold transition-colors ${pushupCount === num.toString() ? 'is-selected' : ''}`}
              aria-pressed={pushupCount === num.toString()}
            >
              +{num}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 items-center justify-center">
          <div className="native-log-fields flex flex-col sm:flex-row gap-3 items-center w-full max-w-xl">
            <div className="native-log-field w-full min-w-0 flex-1">
            <label htmlFor="pushup-count" className="block mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">Reps completed</label>
            <input
              id="pushup-count"
              type="number"
              value={pushupCount}
              onChange={(e) => onPushupCountChange(e.target.value)}
              placeholder="0"
              min="1"
              max={season.perLogCap}
              inputMode="numeric"
              disabled={logging}
              className="input w-full min-w-0 text-center text-2xl font-bold flex-1"
            />
            </div>
            <div className="native-log-field w-full min-w-0 flex-1">
            <label htmlFor="pushup-date" className="block mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">Date completed</label>
            <input
              id="pushup-date"
              type="date"
              value={logDate}
              onChange={(e) => onLogDateChange(e.target.value)}
              min={season.startsOn}
              max={season.endsOn}
              disabled={logging}
              className="input w-full min-w-0 text-center flex-1"
            />
            </div>
          </div>
          <button
            onClick={onLog}
            disabled={logging || !pushupCount}
            className="btn-gold px-8 py-3 disabled:opacity-50 w-full max-w-xl"
          >
            {logging ? 'Saving…' : practice ? 'Log practice set' : 'Log push-ups'}
          </button>
        </div>

        {showSuccess && (
          <div className="log-success mt-4" role="status">
            <div className="log-success-head">
              <svg className="log-success-check" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12.5 9.5 18 20 6.5" />
              </svg>
              <b>+{lastLogged.toLocaleString()}</b>
              <span>{practice ? 'Practice set saved.' : 'Logged. Keep going.'}</span>
            </div>
            {share('log_success')}
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 p-4 bg-red-500/20 border border-red-500/50 text-center text-red-300">
            {error}
          </div>
        )}

        {fact && (
          <div className="milestone-card mt-4" role="status">
            <div className="milestone-card-stripes" aria-hidden="true" />
            <div className="milestone-card-body">
              <div className="milestone-card-badge">
                <small>Milestone</small>
                <b>{fact.threshold.toLocaleString()}</b>
              </div>
              <div className="milestone-card-copy">
                <p>{fact.fact}</p>
                <div
                  className="milestone-card-meter"
                  style={{ ['--pct' as string]: Math.min(1, fact.threshold / season.goal) }}
                  aria-hidden="true"
                >
                  <i />
                </div>
                <div className="milestone-card-meter-label">
                  {Math.min(100, Math.round((fact.threshold / season.goal) * 100))}% of {season.goal.toLocaleString()}
                </div>
              </div>
            </div>
            {share('milestone', 'mt-4')}
            <button onClick={onDismissFact} className="milestone-card-dismiss">
              Dismiss
            </button>
          </div>
        )}
      </div>
    </>
  )
}
