import { redirect } from 'next/navigation'
import { registrationPhase } from '@/lib/preseason'
import Preview from './Preview'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Practice preview',
  robots: { index: false, follow: false },
}

export default function PracticePreviewPage() {
  if (registrationPhase() !== 'waiting') redirect('/signup')
  return <Preview />
}
