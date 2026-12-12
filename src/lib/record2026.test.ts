import { describe, expect, it } from 'vitest'
import { RECORD_2026, RECORD_2026_AVERAGE, RECORD_2026_LINE } from './record2026'

describe('2026 record', () => {
  it('derives the headline and average from the one record', () => {
    expect(RECORD_2026_LINE).toBe('219 patriots. 357,879 push-ups.')
    expect(RECORD_2026_AVERAGE).toBe(1634)
  })

  it('keeps the top states inside the national total', () => {
    const topReps = RECORD_2026.topStates.reduce((sum, s) => sum + s.reps, 0)
    expect(topReps).toBeLessThan(RECORD_2026.pushups)
  })
})
