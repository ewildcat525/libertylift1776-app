'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import InviteLink from '@/components/InviteLink'
import { createClient } from '@/lib/supabase'

export default function RecruitInvite({ userId, archivedYear }: { userId: string | null; archivedYear?: number }) {
  const [account, setAccount] = useState<{ handle: string; count: number | null } | null>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return
    let active = true
    const client = createClient()
    // A participant may have no official reps yet. Never use the displayed
    // leader's name or the archived season's count for a personal invite.
    Promise.all([
      client.from('profiles').select('display_name').eq('id', userId).single(),
      client.rpc('get_recruit_count'),
    ]).then(([profile, recruits]) => {
      if (active) setAccount(profile.error ? null : {
        handle: profile.data.display_name ?? '', count: recruits.data,
      })
    })
    return () => { active = false }
  }, [userId, attempt])

  if (!userId) return (
    <Link className="standings-panel block p-4 text-liberty-gold underline" href="/login?next=%2Fleaderboard%3Ftab%3Drecruits">
      Sign in to get your invite link
    </Link>
  )
  if (account === undefined) return <p className="p-4" role="status">Loading your invite link…</p>
  if (!account) return (
    <p className="p-4" role="alert">Couldn’t load your invite link.{' '}
      <button className="underline" onClick={() => { setAccount(undefined); setAttempt(n => n + 1) }}>Retry</button>
    </p>
  )
  return <InviteLink {...account} context="recruiters" archivedYear={archivedYear} />
}
