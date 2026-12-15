import { SEASONS, type Season, seasonForDisplay, seasonForLogging } from './seasons'
import { registrationPhase } from './preseason'

export type Purpose = 'results' | 'personal' | 'crews' | 'hall'

export function availableYears(purpose: Purpose, now = new Date()) {
  const target = seasonForLogging(now)
  const results = seasonForDisplay(now)
  const phase = registrationPhase(now.getTime())
  return SEASONS.filter(s => {
    if (purpose === 'hall') return Date.parse(s.finalPushDeadline) <= now.getTime()
    if (purpose === 'personal' || (purpose === 'crews' && phase !== 'waiting')) return s.year <= target.year
    return s.year <= results.year
  }).reverse()
}

export function publicSeason(value?: string) {
  const years = availableYears('results')
  return value === undefined ? years[0] : years.find(s => String(s.year) === value)
}

export function seasonLabel(season: Season, now = Date.now()) {
  if (now >= Date.parse(season.loggingClosesAt)) return 'Final'
  if (now >= Date.parse(season.finalPushDeadline)) return 'Provisional'
  if (now >= Date.parse(season.loggingOpensAt)) return 'Live'
  return registrationPhase(now) === 'waiting' ? 'Preview' : 'Practice'
}

export function canEnroll(season: Season, now = new Date()) {
  const phase = registrationPhase(now.getTime())
  return season.year === seasonForLogging(now).year && (phase === 'practice' || phase === 'official')
}
