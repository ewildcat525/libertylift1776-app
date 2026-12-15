export const SIGNUP_START = Date.parse('2027-01-01T05:00:00Z')
export const JULY_START = Date.parse('2027-07-01T04:00:00Z')
export const SIGNUP_END = Date.parse('2027-08-01T10:00:00Z')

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
