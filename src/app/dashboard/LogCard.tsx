'use client'

// Where reps get logged: presets, count and date, then the success, error
// and milestone messages. In the iOS app it renders as a bottom sheet.
import type { RefObject } from 'react'
import ShareProgress from '@/components/ShareProgress'
import { liveStreak } from '@/lib/dates'
import type { Season } from '@/lib/seasons'
import type { Profile, UserStats } from '@/lib/supabase'
import type { MilestoneFact } from './useRepLogger'

const PRESETS = [10, 20, 25, 50, 100]

interface LogCardProps {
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
  nativeMode: boolean
  sheetOpen: boolean
  onCloseSheet: () => void
  sheetRef: RefObject<HTMLDivElement>
  inputRef: RefObject<HTMLInputElement>
}

export default function LogCard({
  season,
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
  nativeMode,
  sheetOpen,
  onCloseSheet,
  sheetRef,
  inputRef,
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
      {nativeMode && sheetOpen && (
        <button
          type="button"
          className="native-sheet-backdrop"
          onClick={onCloseSheet}
          aria-label="Close rep logger"
          tabIndex={-1}
        />
      )}
      <div
        ref={sheetRef}
        id="log-pushups"
        className={`card p-8 mb-8 ${nativeMode ? `native-log-sheet ${sheetOpen ? 'is-open' : ''}` : ''}`}
        role={nativeMode && sheetOpen ? 'dialog' : undefined}
        aria-modal={nativeMode && sheetOpen ? true : undefined}
        aria-labelledby={nativeMode && sheetOpen ? 'native-log-sheet-title' : 'log-pushups-title'}
      >
        {nativeMode && (
          <div className="native-sheet-header">
            <div>
              <span>Quick entry</span>
              <strong id="native-log-sheet-title">Add push-ups</strong>
            </div>
            <button type="button" onClick={onCloseSheet} aria-label="Close rep logger">Done</button>
          </div>
        )}
        <h2 id="log-pushups-title" className="font-bebas text-3xl text-liberty-red mb-5 text-center">
          LOG YOUR PUSH-UPS
        </h2>

        <div className="native-safety-note mb-5 border border-amber-300/25 bg-amber-300/[0.06] p-4 text-sm leading-relaxed text-amber-100/80" role="note">
          <strong className="text-amber-100">Train safely.</strong> Use controlled form, rest
          between sets, and stop if anything feels wrong. Daily cap: {season.dailyCap}.
        </div>

        {/* Quick Add Buttons */}
        <div className="native-log-presets grid grid-cols-5 gap-2 mb-4" aria-label="Rep presets">
          {PRESETS.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPushupCountChange(num.toString())}
              className={`min-h-12 bg-white/10 hover:bg-white/20 text-sm font-bold transition-colors ${pushupCount === num.toString() ? 'is-selected' : ''}`}
              aria-pressed={pushupCount === num.toString()}
            >
              +{num}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 items-center justify-center">
          <div className="native-log-fields flex flex-col sm:flex-row gap-3 items-center w-full max-w-xl">
            <div className="native-log-field">
            <label htmlFor="pushup-count" className="sr-only native-field-label">Reps completed</label>
            <input
              id="pushup-count"
              ref={inputRef}
              type="number"
              value={pushupCount}
              onChange={(e) => onPushupCountChange(e.target.value)}
              placeholder="0"
              min="1"
              max={season.dailyCap}
              inputMode="numeric"
              className="input text-center text-2xl font-bold flex-1"
            />
            </div>
            <div className="native-log-field">
            <label htmlFor="pushup-date" className="sr-only native-field-label">Date completed</label>
            <input
              id="pushup-date"
              type="date"
              value={logDate}
              onChange={(e) => onLogDateChange(e.target.value)}
              min={season.startsOn}
              max={season.endsOn}
              className="input text-center flex-1"
            />
            </div>
          </div>
          <button
            onClick={onLog}
            disabled={logging || !pushupCount}
            className="btn-gold px-8 py-3 disabled:opacity-50 w-full max-w-xl"
          >
            {logging ? 'Saving…' : nativeMode ? 'Save set' : 'Log push-ups'}
          </button>
        </div>

        {showSuccess && (
          <div className="log-success mt-4" role="status">
            <div className="log-success-head">
              <svg className="log-success-check" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12.5 9.5 18 20 6.5" />
              </svg>
              <b>+{lastLogged.toLocaleString()}</b>
              <span>Logged. Keep going.</span>
            </div>
            {share('log_success')}
          </div>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-500/20 border border-red-500/50 text-center text-red-300">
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
