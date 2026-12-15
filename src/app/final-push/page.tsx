import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { seasonForDisplay, seasonByYear } from '@/lib/seasons'
import WarRoomClient from './WarRoomClient'
import { siteUrl } from '@/lib/site'

export const metadata: Metadata = {
  title: 'The Final Push — Liberty Lift 1776',
  description:
    'July 31: one day, as many as you can. The live war room for the last day of the Liberty Lift — the national count, the board, and the clock to the closing bell.',
  alternates: { canonical: `${siteUrl}/final-push` },
  openGraph: {
    title: 'The Final Push — Liberty Lift 1776',
    description:
      'One day. As many as you can. The biggest single-day total on July 31 crowns the Final Push Champion.',
    url: `${siteUrl}/final-push`,
  },
}

export default async function FinalPushPage({searchParams}:{searchParams:Promise<{year?:string}>}) {
  const requested = (await searchParams).year
  const season = requested ? seasonByYear(Number(requested)) : seasonForDisplay()
  if (!season || season.year > seasonForDisplay().year) redirect('/leaderboard')
  if (Date.now() >= Date.parse(season.finalPushDeadline)) redirect('/leaderboard?year='+season.year+'&tab=finalpush')
  return <WarRoomClient />
}
