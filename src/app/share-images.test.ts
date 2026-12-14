import { afterEach, expect, it, vi } from 'vitest'
import React from 'react'
import stateCard from './states/[code]/opengraph-image'
import profileCard from './p/[handle]/opengraph-image'

vi.mock('@/lib/public-data', () => ({
  fetchStateStats: async () => ({ participants: 44, total_pushups: 91939, state_rank: 1 }),
  fetchProfileStatsByHandle: async () => ({ display_name: 'Test', state_code: 'MD', global_rank: 1, total_pushups: 17315, current_streak: 7, best_day: 800 }),
}))

afterEach(() => vi.unstubAllGlobals())

// ImageResponse streams the render. A 200 status alone doesn't prove that
// the renderer accepted the markup used for a populated leaderboard.
it('renders the ranked state and profile cards as PNGs', async () => {
  vi.stubGlobal('React', React)
  const cards = [
    await stateCard({ params: Promise.resolve({ code: 'GA' }) }),
    await profileCard({ params: Promise.resolve({ handle: 'Test' }) }),
  ]
  for (const response of cards) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  }
})
