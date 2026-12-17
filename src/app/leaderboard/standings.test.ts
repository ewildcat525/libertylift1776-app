import { describe, expect, it } from 'vitest'
import type { LeaderboardEntry } from '@/lib/supabase'
import { rankRows, finalStanding } from './standings'

const entry: LeaderboardEntry = {
  id: 'a', display_name: null, state_code: null, avatar_url: null, created_at: '2026-07-01',
  current_streak: 0, longest_streak: 12, days_logged: 15, global_rank: 18,
  total_pushups: 1234, best_day: 250, recruits: 4,
}

describe('season standings', () => {
  it('keeps the published ranks for totals and Final Push', () => {
    expect(rankRows([entry], 'all', true)[0]).toMatchObject({ rank: 18, score: 1234 })
    expect(finalStanding({ ...entry, final_push_rank: 7, final_day_pushups: 90 }))
      .toMatchObject({ rank: 7, score: 90 })
  })

  it('uses the live streak until results are final', () => {
    expect(rankRows([entry], 'streak', false)[0].score).toBe(0)
    expect(rankRows([entry], 'streak', true)[0].score).toBe(12)
  })

  it('shares a rank on ties and skips the next position regardless of total', () => {
    const rows = [entry, { ...entry, id: 'b', total_pushups: 1100 },
      { ...entry, id: 'c', best_day: 220, recruits: 3, longest_streak: 8 }]
    for (const category of ['daily', 'recruits', 'streak'] as const) {
      expect(rankRows(rows, category, true).map(row => row.rank)).toEqual([1, 1, 3])
    }
  })
})
