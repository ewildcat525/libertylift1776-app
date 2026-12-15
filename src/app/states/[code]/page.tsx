import { publicSeason } from '@/lib/years'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { fetchStateStats } from '@/lib/public-data'
import { US_STATES } from '@/lib/supabase'
import StateBoardClient from './StateBoardClient'

export const revalidate = 60

interface PageProps {
  searchParams: Promise<{ year?:string }>
  params: Promise<{ code: string }>
}

export function generateStaticParams() {
  return Object.keys(US_STATES).map((code) => ({ code }))
}

export async function generateMetadata({ params,searchParams }: PageProps): Promise<Metadata> {
  const { code } = await params
  const stateCode = code.toUpperCase()
  const stateName = US_STATES[stateCode]

  if (!stateName) {
    return { title: 'State boards — Liberty Lift 1776' }
  }

  const season = publicSeason((await searchParams).year)
  if (!season) notFound()
  const stats = await fetchStateStats(stateCode,season.year)
  const title = `${stateName} Push-Up Challenge · ${season.year} — Liberty Lift 1776`
  const description = stats?.total_pushups
    ? `${stateName} has ${stats.total_pushups.toLocaleString()} push-ups from ${stats.participants} patriots (#${stats.state_rank} nationally). July ${season.year}.`
    : `Put ${stateName} on the national board. 1,776 push-ups in July ${season.year}. Every rep counts for you and your state.`

  return {
    title,
    description,
    // Page-level openGraph replaces the layout's, so restate the site-wide
    // fields — some unfurlers (e.g. Teams) want og:url/og:type present.
    openGraph: {
      title,
      description,
      images: [`/states/${encodeURIComponent(stateCode)}/opengraph-image?year=${season.year}`],
      url: `/states/${stateCode}?year=${season.year}`,
      type: 'website',
      siteName: 'Liberty Lift 1776',
    },
    twitter: { images: [`/states/${encodeURIComponent(stateCode)}/opengraph-image?year=${season.year}`], card: 'summary_large_image', title, description },
  }
}

export default function StateDetailPage() {
  return <StateBoardClient />
}
