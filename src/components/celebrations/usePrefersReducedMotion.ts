'use client'

import { useState } from 'react'

// Read once on mount: a celebration that changes style halfway through
// because a setting flipped would be worse than either version.
export function usePrefersReducedMotion() {
  const [reduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  return reduced
}
