// A short buzz for the beat a celebration lands on (the title slam, the flag
// locking upright), where the browser supports vibration. Reduced-motion
// users get none, since the buzz is part of the show.
export function celebrationHit(strength: 'heavy' | 'medium' = 'heavy') {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // Browsers refuse vibration before the user has interacted with the page.
  const activated = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true
  if (activated && typeof navigator.vibrate === 'function') navigator.vibrate(strength === 'heavy' ? 40 : 20)
}
