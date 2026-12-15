import { SEASONS } from './seasons'

// Publish the next campaign in the season catalog after the current freeze.
export const campaign = SEASONS[SEASONS.length - 1]
export const signupDay = campaign.year === 2027 ? '2026-12-15' : `${campaign.year}-01-01`
export const SIGNUP_START = Date.parse(`${signupDay}T05:00:00Z`)
export const JULY_START = Date.parse(campaign.loggingOpensAt)
export const SIGNUP_END = Date.parse(campaign.finalPushDeadline)

export function registrationPhase(now = Date.now()) {
  if (now < SIGNUP_START) return 'waiting'
  if (now < JULY_START) return 'practice'
  if (now < SIGNUP_END) return 'official'
  return 'archive'
}

export type PracticeSnapshot = {
  registered: boolean
  sets: { id: string; count: number; date: string; day: string }[]
}
