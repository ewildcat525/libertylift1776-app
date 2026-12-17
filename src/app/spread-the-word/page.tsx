import type { Metadata } from 'next'
import Link from 'next/link'
import CopyBlock from '@/components/CopyBlock'
import Navigation from '@/components/Navigation'
import { siteUrl } from '@/lib/site'
import { registrationPhase } from '@/lib/preseason'
import { seasonForLogging } from '@/lib/seasons'
import { catchUpPace, easternNow } from '@/lib/dates'

// Captions quote today's catch-up pace, so re-render at most hourly.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Spread the Word — Liberty Lift 1776',
  description:
    'Ready-made captions, the hashtag, and share links to recruit your state for the 1776 push-up challenge.',
}

function buildCaptions(reps: number, isJulyFourth: boolean) {
  const captions = [
    {
      label: 'The straight challenge',
      text: `1,776 push-ups by July 31. I'm already on the board — join today and it's ${reps} a day. Are you in?\n\n#LibertyLift1776\n${siteUrl}`,
    },
    {
      label: 'Late joiner, zero excuses',
      text: `Think you missed the start of the Liberty Lift 1776 challenge? You didn't. Sign up today, log ${reps} push-ups a day, and you finish all 1,776 right alongside the rest of us.\n\n#LibertyLift1776\n${siteUrl}`,
    },
    {
      label: 'State rivalry',
      text: `My state is on the board for the Liberty Lift 1776 challenge and we are NOT losing to our neighbors. 1,776 push-ups each by July 31 — every recruit counts.\n\nRep your state: ${siteUrl}/states\n#LibertyLift1776`,
    },
    {
      label: 'Call out a friend',
      text: `@friend — 1,776 push-ups by July 31. You vs me, starting today. Loser donates to the winner's charity.\n\n#LibertyLift1776\n${siteUrl}`,
    },
    {
      label: 'Gym / group chat',
      text: `Squad challenge: 1,776 push-ups each by July 31 (${reps} a day if you start today), tracked on a live leaderboard, state vs state. I'm setting up a private crew — reply and I'll send the invite link.\n\n#LibertyLift1776`,
    },
    {
      label: 'Short-form video script',
      text: `Hook: "It's not too late to do 1,776 push-ups this month. Here's the math."\nBeat 1: It's the Liberty Lift 1776 challenge — 1,776 push-ups by July 31, for you AND your state on a national leaderboard.\nBeat 2: Start today and it's ${reps} a day. That's it. Every day you wait, the number climbs.\nBeat 3 (CTA): "Link in bio. Pick your state. Don't let [rival state] win."`,
    },
  ]

  if (isJulyFourth) {
    captions.unshift({
      label: 'The Fourth of July special',
      text: `Signing up for 1,776 push-ups ON the Fourth of July. Peak America. ${reps} a day from today, done by the 31st — and every rep can raise money for Wounded Warrior Project.\n\nWho's in? 🇺🇸\n#LibertyLift1776\n${siteUrl}`,
    })
  }

  return captions
}

export default function SpreadTheWordPage() {
  const now = easternNow()
  const reps = catchUpPace(now) ?? 58
  const isJulyFourth = now.getMonth() === 6 && now.getDate() === 4
  const year = seasonForLogging().year
  const phase = registrationPhase()
  const open = phase === 'practice' || phase === 'official'
  const captions = phase === 'official' ? buildCaptions(reps, isJulyFourth) : [{
    label: `Liberty Lift ${year}`,
    text: phase === 'waiting' ? `Join me for 1,776 push-ups in July ${year}. Registration opens January 1. ${siteUrl}` :
      phase === 'practice' ? `I’m training for July ${year}. Join me for private practice before the July 1 start. ${siteUrl}/signup` :
      `See how our state finished in Liberty Lift ${year}. ${siteUrl}/states?year=${year}`
  }]

  return (
    <>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <div className="app-eyebrow mb-3">Recruiting kit</div>
            <h1 className="app-title text-6xl sm:text-7xl">Spread the word</h1>
            <p className="text-white/60 mt-3 max-w-2xl">
              Copy a caption, post it anywhere, and use the hashtag{' '}
              <span className="text-liberty-gold font-bold">#LibertyLift1776</span>.
              {open && <> To get credit for signups, use{' '}
                <Link href="/leaderboard?tab=recruits" className="text-liberty-gold hover:underline">your personal invite link</Link>
                {' '}in place of the general signup link.</>}
            </p>
          </div>

          <div className="grid gap-4 mb-10">
            {captions.map((c) => (
              <CopyBlock key={c.label} label={c.label} text={c.text} />
            ))}
          </div>

          <div className="card p-6 mb-10">
            <h3 className="font-bebas text-xl text-liberty-red mb-3">Links that unfurl with live stats</h3>
            <ul className="text-white/70 text-sm space-y-2">
              {open && <li>
                Find <strong>Your invite link</strong> on the{' '}
                <Link href="/dashboard" className="text-liberty-gold hover:underline">dashboard</Link> or under{' '}
                <Link href="/leaderboard?tab=recruits" className="text-liberty-gold hover:underline">Top Recruiters</Link>.
              </li>}
              <li>
                <span className="text-white/40">State boards:</span>{' '}
                <span className="font-mono">{siteUrl}/states/TX</span> (works for any state code)
              </li>
              <li>
                <span className="text-white/40">Crew invites:</span>{' '}
                create one on the <Link href="/crews" className="text-liberty-gold hover:underline">crews page</Link>{' '}
                and share the invite link.
              </li>
            </ul>
          </div>

          {open && <div className="text-center">
            <Link href="/leaderboard?tab=recruits" className="btn-gold inline-flex px-8 py-3">
              Get my invite link
            </Link>
          </div>}
        </div>
      </div>
    </>
  )
}
