import { it, expect } from 'vitest'
import { registrationPhase, JULY_START, SIGNUP_START, SIGNUP_END } from '../preseason'
import { challengePhase, postAuthLanding, seasonForDisplay } from '../dates'

it('opens at Eastern midnight in winter and switches to official logging at Eastern midnight in summer', () => {
  expect(SIGNUP_START).toBe(Date.parse('2026-12-15T00:00:00-05:00'))
  expect(registrationPhase(SIGNUP_START)).toBe('practice')
  expect(seasonForDisplay(new Date(SIGNUP_START)).year).toBe(2026)
  expect(registrationPhase(SIGNUP_START - 1)).toBe('waiting')
  expect(registrationPhase(Date.parse('2027-01-01T00:00:00-05:00'))).toBe('practice')
  expect(postAuthLanding(new Date(SIGNUP_START))).toBe('/dashboard')
  expect(registrationPhase(JULY_START - 1)).toBe('practice')
  expect(seasonForDisplay(new Date(JULY_START - 1)).year).toBe(2026)
  expect(registrationPhase(Date.parse('2027-07-01T00:00:00-04:00'))).toBe('official')
  expect(challengePhase(new Date(JULY_START))).toBe('live')
  expect(seasonForDisplay(new Date(JULY_START)).year).toBe(2027)
  expect(registrationPhase(SIGNUP_END)).toBe('archive')
})
