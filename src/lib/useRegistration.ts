'use client'

import { seasonForDisplay } from './seasons'
import { useEffect, useState } from 'react'
import { JULY_START, SIGNUP_END, SIGNUP_START, registrationPhase } from './preseason'

export function useRegistration() {
  const [phase, setPhase] = useState<ReturnType<typeof registrationPhase> | null>(null)
  useEffect(() => {
    const freeze = Date.parse(seasonForDisplay().loggingClosesAt)
    const frozen = Date.now() >= freeze
    const initial = registrationPhase()
    setPhase(initial)
    // Remount season data (including the archived board) on an open tab.
    let timer: number
    function check() {
      window.clearTimeout(timer)
      const now = Date.now()
      if (registrationPhase(now) !== initial || frozen !== (now >= freeze)) return window.location.reload()
      const next = [SIGNUP_START, JULY_START, SIGNUP_END, freeze].find(t => t > now)
      if (next) timer = window.setTimeout(check, Math.min(next - now, 2_000_000_000))
    }
    check()
    window.addEventListener('focus', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', check)
    }
  }, [])
  return phase
}
