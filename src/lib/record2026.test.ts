import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RECORD_2026, RECORD_2026_AVERAGE, RECORD_2026_LINE, standings } from './record2026'

describe('2026 record', () => {
  it('derives the headline and average from the one record', () => {
    expect(RECORD_2026_LINE).toBe('219 patriots. 357,879 push-ups.')
    expect(RECORD_2026_AVERAGE).toBe(1634)
  })

  it('keeps the database snapshot in sync with the published standings', () => {
    const sql = readFileSync('supabase/migrations/20261212120000_reps_count_for_a_state.sql', 'utf8')
    expect(sql).toContain(`when p_season_year = 2026 then ${RECORD_2026.pushups}::bigint`)
  })

  it('ranks Georgia, North Carolina and Maryland on top', () => {
    expect(standings.slice(0, 3).map(s => s.name)).toEqual(['Georgia', 'North Carolina', 'Maryland'])
  })
})
