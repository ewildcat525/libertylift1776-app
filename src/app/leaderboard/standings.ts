import type { FinalPushRow } from '@/components/FinalPushBanner'
import type { LeaderboardEntry } from '@/lib/supabase'

export const categories = {
  all: 'Total Push-ups',
  streak: 'Best Streak',
  daily: 'Best Day',
  recruits: 'Top Recruiters',
  finalpush: 'Final Push',
}
export type Category = keyof typeof categories
export type RegularCategory = Exclude<Category, 'finalpush'>
export type Standing = {
  entry: LeaderboardEntry | FinalPushRow
  rank: number
  score: number
}

export const boardSize = 100
export const finalSize = 500

export function sortColumn(filter: RegularCategory, ended: boolean) {
  switch (filter) {
    case 'streak': return ended ? 'longest_streak' : 'current_streak'
    case 'daily': return 'best_day'
    case 'recruits': return 'recruits'
    case 'all': return 'total_pushups'
  }
}

// The database orders the full season before applying the limit. For the
// secondary boards, equal scores share their first position (1, 1, 3).
export function rankRows(rows: LeaderboardEntry[], filter: RegularCategory, ended: boolean): Standing[] {
  const key = sortColumn(filter, ended)
  let rank = 0
  return rows.map((entry, i) => {
    const score = entry[key]
    if (i === 0 || score !== rows[i - 1][key]) rank = i + 1
    return { entry, score, rank: filter === 'all' ? entry.global_rank : rank }
  })
}

export function finalStanding(entry: FinalPushRow): Standing {
  return { entry, rank: entry.final_push_rank, score: entry.final_day_pushups }
}
