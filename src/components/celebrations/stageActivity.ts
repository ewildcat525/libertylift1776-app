'use client'

// Whether a full-screen celebration is playing, so smaller announcements
// (the badge toast) can wait for it instead of talking over it.
import { useSyncExternalStore } from 'react'

let active = 0
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(l => l())

export function stageStarted() {
  active++
  notify()
  return () => {
    active = Math.max(0, active - 1)
    notify()
  }
}

export function useStageActive() {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => active > 0,
    () => false,
  )
}
