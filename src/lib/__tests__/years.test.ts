import { describe, expect, it } from 'vitest'
import { availableYears, canEnroll, seasonLabel } from '../years'
import { postAuthLanding } from '../dates'
import { SIGNUP_START, JULY_START, SIGNUP_END } from '../preseason'
import { seasonByYear } from '../seasons'

describe('season navigation',()=>{
  const old = seasonByYear(2026)!
  const next = seasonByYear(2027)!
  it('keeps official numbers in the completed year until July',()=>{
    expect(postAuthLanding(new Date('2026-12-14'))).toBe('/dashboard')
    expect(seasonLabel(next,SIGNUP_START-1)).toBe('Preview')
    expect(seasonLabel(next,SIGNUP_START)).toBe('Practice')
    expect(availableYears('personal',new Date(SIGNUP_START-1))).toEqual([next,old])
    expect(availableYears('results',new Date(JULY_START-1))).toEqual([old])
    expect(availableYears('results',new Date(JULY_START))).toEqual([next,old])
    expect(availableYears('hall',new Date(JULY_START))).toEqual([old])
  })
  it('locks historic commitments and separates the closing bell from the freeze',()=>{
    expect(canEnroll(old,new Date(SIGNUP_START))).toBe(false)
    expect(canEnroll(next,new Date(SIGNUP_START))).toBe(true)
    expect(canEnroll(next,new Date(SIGNUP_END))).toBe(false)
    expect(availableYears('hall',new Date(SIGNUP_END))).toEqual([next,old])
    expect(seasonLabel(next,SIGNUP_END)).toBe('Provisional')
    expect(seasonLabel(next,Date.parse(next.loggingClosesAt))).toBe('Final')
    expect(availableYears('personal',new Date('2028-01-01'))).toEqual([next,old])
  })
})
