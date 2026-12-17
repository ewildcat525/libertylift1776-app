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
export function rankRows(rows: LeaderboardEntry[], filter: RegularCategory, ended: boolean, local = false): Standing[] {
  const key = sortColumn(filter, ended)
  const ranks = competitionRanks(rows.map(entry => entry[key]))
  return rows.map((entry, i) => ({
    entry, score: entry[key], rank: filter === 'all' && !local ? entry.global_rank : ranks[i],
  }))
}

export function finalStanding(entry: FinalPushRow): Standing {
  return { entry, rank: entry.final_push_rank, score: entry.final_day_pushups }
}

// Scores must already be sorted, including the tie breaker for display order.
export function competitionRanks(scores: number[]) {
  let rank = 0
  return scores.map((score, i) => {
    if (i === 0 || scores[i - 1] !== score) rank = i + 1
    return rank
  })
}
