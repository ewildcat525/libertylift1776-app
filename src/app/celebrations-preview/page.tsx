import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PreviewClient from './PreviewClient'

export const metadata: Metadata = {
  title: 'Celebration previews',
  robots: { index: false, follow: false },
}

// A review bench for every milestone celebration. Served locally and on
// Vercel preview deployments only; production returns a 404.
export default function CelebrationsPreviewPage() {
  if (process.env.VERCEL_ENV === 'production') notFound()
  return <PreviewClient />
}
