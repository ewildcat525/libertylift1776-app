import { redirect } from 'next/navigation'
import { registrationPhase } from '@/lib/preseason'
import SignupForm from './SignupForm'

export const dynamic = 'force-dynamic'

export default function SignupPage() {
  const phase = registrationPhase()
  if (phase === 'waiting') redirect('/#next-year')
  if (phase === 'archive') redirect('/finale')
  return <SignupForm />
}
