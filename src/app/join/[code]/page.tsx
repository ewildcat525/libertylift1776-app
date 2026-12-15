import Link from 'next/link'
import type { Metadata } from 'next'
import { fetchContestInvitePreview } from '@/lib/public-data'
import { seasonByYear } from '@/lib/seasons'
import { canEnroll } from '@/lib/years'
import JoinClient from './JoinClient'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ code: string }>
}

function decodeCode(code: string) {
  try {
    return decodeURIComponent(code)
  } catch {
    return code
  }
}

const fallbackTitle = 'You have been challenged — Liberty Lift 1776'
const fallbackDescription =
  'A friend challenged you to 1,776 push-ups in July. Join their crew, log your reps, and put your state on the board.'

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params
  const decodedCode = decodeCode(code)
  const preview = await fetchContestInvitePreview(decodedCode)

  const title = preview ? `${preview.year} · ${preview.name} — Liberty Lift 1776` : fallbackTitle
  const description = preview
    ? `You have been invited to ${preview.name}: 1,776 push-ups in July. Join the crew, log your reps, and put your state on the board.`
    : fallbackDescription

  return {
    title,
    description,
    // Page-level openGraph replaces the layout's, so restate the site-wide
    // fields — some unfurlers (e.g. Teams) want og:url/og:type present.
    openGraph: {
      title,
      description,
      url: `/join/${encodeURIComponent(decodedCode)}`,
      type: 'website',
      siteName: 'Liberty Lift 1776',
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function ContestInvitePage({ params }: PageProps) {
  const { code } = await params
  const preview = await fetchContestInvitePreview(decodeCode(code))

  const season = preview && seasonByYear(preview.year)
  if (!season || !canEnroll(season)) return <main className="min-h-screen pt-24 px-5 text-center app-surface">
    <h1 className="app-title text-5xl mb-6">{season ? season.year+' crew · Closed' : 'Invite unavailable'}</h1>
    <p>This invite isn’t open. Ask the organizer for a current invite.</p>
    <Link className="text-liberty-gold" href="/crews">View crews</Link>
  </main>
  return (
    <JoinClient
      year={season.year}
      contestName={preview ? preview.year+' · '+preview.name : null}
      participantCount={preview?.participant_count ?? 0}
    />
  )
}
