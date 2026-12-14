import { describe, expect, it } from 'vitest'
import { daily, standings, total } from './record'
import outlines from './assets/states.json'

describe('2026 public record', () => {
  it('reconciles all 31 days and the final state standings', () => {
    expect(daily).toHaveLength(31)
    expect(daily.reduce((sum, reps) => sum + reps, 0)).toBe(357879)
    expect(total).toBe('357,879')
    expect(daily[30]).toBe(Math.max(...daily))
  })

  it('maps each of the 24 ranked states exactly once', () => {
    expect(new Set(standings.map(state => state.name)).size).toBe(24)
    expect(standings).toHaveLength(24)
    expect(standings).toEqual([...standings].sort((a, b) => b.reps - a.reps))
    for (const state of standings) expect(outlines).toHaveProperty(state.name)
  })
})
