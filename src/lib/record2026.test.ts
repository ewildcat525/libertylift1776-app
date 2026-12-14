import { describe, expect, it } from 'vitest'
import { RECORD_2026_AVERAGE, RECORD_2026_LINE, standings } from './record2026'

describe('2026 record', () => {
  it('derives the headline and average from the one record', () => {
    expect(RECORD_2026_LINE).toBe('219 patriots. 357,879 push-ups.')
    expect(RECORD_2026_AVERAGE).toBe(1634)
  })

  it('ranks Georgia, North Carolina and Maryland on top', () => {
    expect(standings.slice(0, 3).map(s => s.name)).toEqual(['Georgia', 'North Carolina', 'Maryland'])
  })
})
