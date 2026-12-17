import { expect, it } from 'vitest'
import { practiceStart, july, practiceChart, practiceMonth, practicePace, practiceProgress } from '../practice'

it('keeps practice totals and streaks across month boundaries', () => {
  const sets = ['01-31', '02-01', '02-01'].map((day, i) => ({
    day: '2027-' + day, count: 20, date: '', id: String(i),
  }))
  expect(practiceProgress(sets, '2027-02-01')).toMatchObject({ total: 60, today: 40, best: 40, days: 2, streak: 2 })
  expect(practiceProgress(sets, '2027-02-02').streak).toBe(2)
  expect(practiceProgress(sets, '2027-02-03').streak).toBe(0)
  expect(practiceMonth('2027-02-14').endsOn).toBe('2027-02-28')
})

it('uses the July daily and single-entry limits for practice', () => {
  expect(july.dailyCap).toBe(5000)
  expect(july.perLogCap).toBe(1000)
  expect(practiceMonth('2027-03-01').dailyCap).toBe(july.dailyCap)
})

it('uses the preview date for the calendar year and month length', () => {
  expect(practiceMonth('2026-12-14')).toMatchObject({
    year: 2026, startsOn: '2026-12-01', endsOn: '2026-12-31',
  })
  expect(practiceMonth('2024-02-15').endsOn).toBe('2024-02-29')
})

it('keeps December practice in the 2027 season across New Year', () => {
  expect(practiceStart).toBe('2026-12-15')
  expect(july.year).toBe(2027)
  const sets = ['2026-12-31','2027-01-01'].map(day => ({ id:day, day, date:day, count:25 }))
  expect(practiceProgress(sets, '2027-01-01')).toMatchObject({total:50, today:25, streak:2})
})

it('keeps the pace line through month end and stops actual practice reps at today', () => {
  const { month, points } = practiceChart({
    '2026-12-31': 500, '2027-01-01': 30, '2027-01-03': 10,
  }, '2027-01-03')
  expect(month.startsOn).toBe('2027-01-01')
  expect(points).toHaveLength(31)
  expect(points.slice(0, 4).map(point => point.you)).toEqual([30, 30, 40, null])
  expect(points[30]).toMatchObject({ day: 31, pace: practicePace * 31, you: null })
})

it('shows the whole current month on day one and includes the final day when reached', () => {
  const start = practiceChart({ '2027-02-01': 10 }, '2027-02-01')
  expect(start.points).toHaveLength(28)
  expect(start.points[0].you).toBe(10)
  expect(start.points.slice(1).every(point => point.you === null)).toBe(true)
  const end = practiceChart({ '2024-02-29': 20 }, '2024-02-29')
  expect(end.points).toHaveLength(29)
  expect(end.points[28].you).toBe(20)
})
