'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { track } from '@vercel/analytics'
import { signupInviteUrl } from '@/lib/referral'

interface Props {
  handle: string
  count: number | null
  context: 'dashboard' | 'recruiters'
  archivedYear?: number
}

export default function InviteLink({ handle, count, context, archivedYear }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<'copied' | 'manual' | 'share-error' | null>(null)
  const url = signupInviteUrl(handle)
  if (!url) return <p id="invite" className="card p-4 mb-4">
    <Link href="/profile" className="text-liberty-gold underline">Set a public handle</Link> to get your invite link.
  </p>

  async function copy() {
    track('share_clicked', { channel: 'invite_link', context })
    try {
      await navigator.clipboard.writeText(url)
      setFeedback('copied')
      setTimeout(() => setFeedback(null), 2500)
    } catch {
      input.current?.focus()
      input.current?.select()
      setFeedback('manual')
    }
  }

  async function share() {
    setFeedback(null)
    track('share_clicked', { channel: 'native', context })
    try {
      await navigator.share({ title: 'Liberty Lift 1776', text: 'Join me for 1,776 push-ups in July!', url })
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setFeedback('share-error')
    }
  }

  return (
    <section id="invite" tabIndex={-1} aria-label="Your invite link" className="invite-card card p-4 sm:p-5 mb-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2 className="font-bebas text-3xl text-liberty-red">Your invite link</h2>
          {count !== null && <span className="text-sm font-semibold text-liberty-gold">
            {count.toLocaleString()} {count === 1 ? 'signup' : 'signups'} all time
          </span>}
        </div>
        <p className="text-sm text-white/70 mt-1">
          Get credit when friends sign up through this link.{' '}
          {archivedYear && <span>{archivedYear} results are final.</span>}
          {context === 'dashboard' && <Link className="text-liberty-gold hover:underline whitespace-nowrap" href="/leaderboard?tab=recruits">Top Recruiters →</Link>}
        </p>
      </div>
      <div className="min-w-0">
        <div className="invite-actions flex flex-wrap items-center gap-2">
          <input aria-label="Personal signup link" readOnly value={url} ref={input}
            onFocus={event => event.currentTarget.select()}
            className="w-full min-w-0 rounded-md border border-white/20 bg-white/5 px-3 h-11 text-white/85 text-sm" />
          <button type="button" className="btn-gold min-h-11 px-4" onClick={copy} aria-live="polite">
            {feedback === 'copied' ? 'Copied!' : 'Copy link'}
          </button>
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' &&
            <button type="button" className="btn-secondary min-h-11 px-4" onClick={share}>Share</button>}
        </div>
        <p role="status" className="text-sm text-white/80 empty:hidden mt-2">
          {feedback === 'manual' && 'Copy the selected link using your device’s copy command.'}
          {feedback === 'share-error' && 'Sharing is unavailable. Use Copy link instead.'}
        </p>
      </div>
    </section>
  )
}
