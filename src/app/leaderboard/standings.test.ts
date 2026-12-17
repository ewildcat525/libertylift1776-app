import { describe, expect, it } from 'vitest'
import type { LeaderboardEntry } from '@/lib/supabase'
import { competitionRanks, rankRows, finalStanding } from './standings'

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

  it('ranks within a state independently of national position', () => {
    const rows = [entry, { ...entry, id: 'b', global_rank: 23, total_pushups: 1200 }]
    expect(rankRows(rows, 'all', true, true).map(row => row.rank)).toEqual([1, 2])
    expect(rows.map(row => row.global_rank)).toEqual([18, 23])
  })

  it('shares local ranks for equal amounts, including zero', () => {
    expect(competitionRanks([600, 500, 500, 0, 0])).toEqual([1, 2, 2, 4, 4])
    expect(competitionRanks([])).toEqual([])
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
