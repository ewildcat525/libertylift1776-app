'use client'

import InviteLink from '@/components/InviteLink'
import ShareProgress from '@/components/ShareProgress'
import { liveStreak } from '@/lib/dates'
import type { UserStats } from '@/lib/supabase'

interface RecruitCardProps {
  handle: string
  stateCode: string | null
  stats?: UserStats | null
  recruitCount: number | null
}

// Share links credit the sharer as recruiter (see lib/referral.ts).
export default function RecruitCard({ handle, stateCode, stats, recruitCount }: RecruitCardProps) {
  return (
    <>
      <InviteLink key={handle} handle={handle} count={recruitCount} context="dashboard" />
      {stats !== undefined && <details className="web-dashboard-detail card mb-6 p-4 text-center">
        <summary className="cursor-pointer font-semibold">Share your July progress</summary>
        <ShareProgress
          handle={handle}
          totalPushups={stats?.total_pushups || 0}
          currentStreak={liveStreak(stats?.current_streak, stats?.last_log_date)}
          stateCode={stateCode}
          context="dashboard"
          className="mt-4"
        />
        <a href="/spread-the-word" className="inline-block mt-4 text-sm text-white/70 hover:text-white">
          Get ready-made captions →
        </a>
      </details>}
    </>
  )
}
