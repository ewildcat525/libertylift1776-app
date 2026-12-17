'use client'

import { practicePace, type practiceProgress } from '@/lib/practice'
import { liveStreak } from '@/lib/dates'
import type { Season } from '@/lib/seasons'
import type { UserStats } from '@/lib/supabase'

// The big number, the progress bar to the goal, and four quick stats.
export default function StatsCard({ stats, season, practice }: {
  stats: UserStats | null
  season: Season
  practice?: ReturnType<typeof practiceProgress>
}) {
  const goal = practice ? practicePace : season.goal
  const reps = practice?.today ?? stats?.total_pushups ?? 0
  const progress = reps / goal * 100

  return (
    <div className="dashboard-stats web-dashboard-detail card p-8 mb-8">
      <div className="dashboard-dial hidden" aria-live="polite" aria-atomic="true">
        <svg aria-hidden="true" viewBox="0 0 200 180" fill="none" strokeWidth="13" strokeLinecap="round">
          <path d="M 36 164 A 90 90 0 1 1 164 164" stroke="#414145" />
          <path d="M 36 164 A 90 90 0 1 1 164 164" pathLength="100"
            stroke={reps >= goal ? '#ffcf54' : '#f12340'}
            strokeDasharray="100" strokeDashoffset={100 - Math.min(progress, 100)}
            opacity={reps ? 1 : 0} />
        </svg>
        <div>
          <strong className="font-bebas">{reps.toLocaleString()} / {goal.toLocaleString()}</strong>
          {practice ? 'Practice reps today' : 'Total push-ups'}
        </div>
        <b>{Math.floor(progress)}%</b>
      </div>
      <div className="dashboard-linear text-center mb-6">
        <div className="font-bebas text-8xl text-white">
          {reps.toLocaleString()}
        </div>
        <div className="text-white/50 uppercase tracking-wider">{practice ? 'Practice reps today' : 'Total Push-ups'}</div>
      </div>

      <div className="dashboard-linear mb-6">
        <div className="flex justify-between text-sm text-white/60 mb-2">
          <span>{practice ? 'Daily pace' : 'Progress to'} {goal.toLocaleString()}</span>
          <span>{practice && reps >= goal ? 'Pace met' : `${progress.toFixed(1)}%`}</span>
        </div>
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-white/40 mt-1">
          <span>0</span>
          <span>{Math.round(goal / 2).toLocaleString()}</span>
          <span>{goal.toLocaleString()}</span>
        </div>
      </div>

      <div className={`dashboard-metrics grid grid-cols-2 ${practice ? '' : 'sm:grid-cols-4'} gap-4`}>
        <div className="text-center p-4 bg-white/[0.04] border border-liberty-red/30">
          <div className="font-bebas text-3xl text-liberty-red">
            {practice?.streak ?? liveStreak(stats?.current_streak, stats?.last_log_date)}
          </div>
          <div className="text-xs text-white/50 uppercase">Day Streak</div>
        </div>
        <div className="text-center p-4 bg-white/[0.04] border border-white/10">
          <div className="font-bebas text-3xl text-white">
            {practice?.best ?? stats?.best_day ?? 0}
          </div>
          <div className="text-xs text-white/50 uppercase">Best Day</div>
        </div>
        <div className="text-center p-4 bg-white/[0.04] border border-white/10">
          <div className="font-bebas text-3xl text-white">
            {practice?.days ?? stats?.days_logged ?? 0}
          </div>
          <div className="text-xs text-white/50 uppercase">Days Logged</div>
        </div>
        <div className="text-center p-4 bg-white/[0.04] border border-white/10">
          <div className="font-bebas text-3xl text-white">
            {practice ? practice.total.toLocaleString() : Math.max(0, goal - reps)}
          </div>
          <div className="text-xs text-white/50 uppercase">{practice ? 'Practice total' : 'Remaining'}</div>
        </div>
      </div>
    </div>
  )
}
