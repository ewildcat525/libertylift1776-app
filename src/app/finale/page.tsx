import type { Metadata } from 'next'
import FinaleClient from './FinaleClient'
import { loadHallData, type HallData } from './hallData'
import SeasonPage from '@/components/SeasonPage'
import { availableYears } from '@/lib/years'
import { createPublicClient } from '@/lib/supabase-public'
import { siteUrl } from '@/lib/site'

// The standings are frozen once the Hall opens, so a minute-old copy is as
// good as a live one and the page arrives already rendered.
export const revalidate = 60

export const metadata: Metadata = {
  title: 'The Hall of Honor — Liberty Lift 1776',
  description:
    'Explore each completed Liberty Lift season. Final standings, champions, one-of-a-kind moments, and a thank-you to every patriot who put reps on the board.',
  alternates: { canonical: `${siteUrl}/finale` },
  openGraph: {
    title: 'The Hall of Honor — Liberty Lift 1776',
    description:
      'Explore each completed Liberty Lift season. See the final count, the champions, and the moments that made history.',
    url: `${siteUrl}/finale`,
  },
}

async function hallData(year: number, goal: number): Promise<HallData | null> {
  const supabase = createPublicClient(revalidate)
  if (!supabase) return null
  try {
    return await loadHallData(supabase, goal, year)
  } catch (error) {
    // The client fetches for itself when the server could not.
    console.error('Hall of Honor prefetch failed:', error)
    return null
  }
}

export default async function FinalePage({searchParams}:{searchParams:Promise<{year?:string}>}) {
  const year = (await searchParams).year
  const years = availableYears('hall')
  const season = year ? years.find(s=>String(s.year)===year) : years[0]
  const data = season ? await hallData(season.year,season.goal) : null
  return <SeasonPage purpose="hall"><FinaleClient initialData={data} initialYear={season?.year} /></SeasonPage>
}
