'use client'

import { useEffect } from 'react'

type NavigatorWithStandalone = Navigator & {
  standalone?: boolean
}

/**
 * Marks <html data-app-environment> as 'standalone' when the site runs from
 * the home screen, so CSS can pad for the safe area.
 */
export default function AppEnvironment() {
  useEffect(() => {
    const root = document.documentElement
    const standaloneQuery = window.matchMedia('(display-mode: standalone)')

    const updateEnvironment = () => {
      const isStandalone = standaloneQuery.matches
        || (window.navigator as NavigatorWithStandalone).standalone === true
      root.dataset.appEnvironment = isStandalone ? 'standalone' : 'browser'
    }

    updateEnvironment()
    standaloneQuery.addEventListener?.('change', updateEnvironment)

    return () => {
      standaloneQuery.removeEventListener?.('change', updateEnvironment)
      delete root.dataset.appEnvironment
    }
  }, [])

  return null
}
