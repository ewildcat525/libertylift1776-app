'use client'

// Watches for badges granted by the log that just landed and announces them
// with the medal toast. Lives at the page level (not inside the badge case,
// which is hidden in the iOS app and sits under a backdrop-filter that would
// trap a fixed overlay), and portals the toast to <body>.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient, type Achievement, type UserStats } from '@/lib/supabase'
import BadgeUnlockToast from './BadgeUnlockToast'

export default function BadgeUnlockWatcher({ userId, stats }: { userId: string; stats: UserStats | null }) {
  const supabase = createClient()
  const definitions = useRef<Achievement[] | null>(null)
  const known = useRef<Set<string> | null>(null)
  const [unlocked, setUnlocked] = useState<Achievement[]>([])
  const clear = useCallback(() => setUnlocked([]), [])

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      if (!definitions.current) {
        const { data } = await supabase.from('achievements').select('*')
        definitions.current = data ?? []
      }
      const { data } = await supabase.from('user_achievements').select('achievement_id').eq('user_id', userId)
      if (cancelled || !data) return
      const ids = new Set(data.map(row => row.achievement_id))
      // The first load is the baseline; only later arrivals are news.
      if (known.current) {
        const fresh = definitions.current.filter(a => ids.has(a.id) && !known.current!.has(a.id))
        if (fresh.length > 0) setUnlocked(prev => [...prev, ...fresh])
      }
      known.current = ids
    }
    void check()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, stats?.total_pushups, stats?.longest_streak, stats?.best_day])

  if (unlocked.length === 0 || typeof document === 'undefined') return null
  return createPortal(<BadgeUnlockToast badges={unlocked} onDone={clear} />, document.body)
}
