import { buildChartData, seasonDate } from './progress'
import { campaign, signupDay } from './preseason'
import type { PracticeSnapshot } from './preseason'

export const practiceStart = signupDay
export const practiceEnd = `${campaign.year}-06-30`
export const july = campaign
export const practicePace = Math.ceil(july.goal / 31)

const easternDay = new Intl.DateTimeFormat('sv-SE', { timeZone: july.timeZone })
export function practiceToday() {
  return easternDay.format(new Date())
}

export function practiceMonth(day: string) {
  const month = day.slice(0, 7)
  const year = Number(day.slice(0, 4))
  const days = new Date(year, Number(month.slice(5)), 0).getDate()
  return { ...july, year, startsOn: month + '-01', endsOn: month + '-' + days, goal: practicePace * days }
}

// The calendar can browse earlier sets. The chart always tracks this month.
export function practiceChart(totals: Record<string, number>, today: string) {
  const month = practiceMonth(today)
  const points = buildChartData(totals, month, new Date(today + 'T12:00:00'))
    .map(point => ({
      ...point,
      you: seasonDate(month, point.day) <= today ? point.you : null,
      required: null,
    }))
  return { month, points }
}

export function practiceProgress(sets: PracticeSnapshot['sets'], today: string) {
  const totals: Record<string, number> = {}
  let total = 0
  for (const row of sets) {
    totals[row.day] = (totals[row.day] ?? 0) + row.count
    total += row.count
  }
  const cursor = new Date(today + 'T12:00:00Z')
  if (!totals[today]) cursor.setUTCDate(cursor.getUTCDate() - 1)
  let streak = 0
  while (totals[cursor.toISOString().slice(0, 10)]) {
    streak++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return {
    totals, total, streak, today: totals[today] ?? 0,
    best: Math.max(0, ...Object.values(totals)), days: Object.keys(totals).length,
  }
}
