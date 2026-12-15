'use client'
import Link from 'next/link'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import type { User } from '@supabase/supabase-js'
import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient, type Pledge } from '@/lib/supabase'
import { CHARITY_DONATE_URLS } from '@/lib/charities'
import Navigation from '@/components/Navigation'
import { canEnroll } from '@/lib/years'
import PledgeSetup from '@/components/PledgeSetup'

export default function PledgePage() {
  return <SeasonPage purpose="personal"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const [user, setUser] = useState<User | null>(null)
  const [existingPledge, setExistingPledge] = useState<Pledge | null>(null)
  const [prior,setPrior] = useState<Pledge | null>(null)
  const [registered,setRegistered] = useState(false)
  const [amount,setAmount] = useState(0)
  const [failed,setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showSuccess, setShowSuccess] = useState(false)
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const loadData = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login?next='+encodeURIComponent(location.pathname+location.search))
        return
      }
      setUser(user)

      // Load existing pledge
      const { data: pledges,error } = await supabase
        .from('pledges')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .lte('season_year',season.year)
        .order('season_year',{ascending:false})
      const enrollment = await supabase.from('season_registrations').select('season_year').eq('user_id',user.id).eq('season_year',season.year).maybeSingle()
      const estimate = await supabase.from('season_pledge_leaderboard').select('pledged_amount').eq('season_year',season.year).eq('user_id',user.id).maybeSingle()
      setFailed(!!(error || enrollment.error || estimate.error))
      setRegistered(!!enrollment.data)
      setAmount(estimate.data?.pledged_amount ?? 0)
      setExistingPledge(pledges?.find(p=>p.season_year===season.year) ?? null)
      setPrior(pledges?.find(p=>p.season_year<season.year) ?? null)
      setLoading(false)
    }
    loadData()
  }, [router, supabase, season])

  const handleComplete = () => {
    setShowSuccess(true)
    setTimeout(() => {
      router.push('/dashboard')
    }, 2000)
  }

  if (loading || !user) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-white/50">Loading...</div>
        </div>
      </>
    )
  }

  if (failed || !canEnroll(season) || !registered) return <>
    <Navigation /><main className="min-h-screen pt-24 px-4 app-surface"><div className="max-w-2xl mx-auto">
      <YearMenu purpose="personal" />
      <h1 className="app-title text-5xl mb-6">My {season.year} pledge</h1>
      <section className="card p-6 space-y-3">
        {failed ? <p>Unable to load your pledge. Please refresh.</p> : existingPledge ? <>
          <p>Wounded Warrior Project · ${(existingPledge.rate_cents/100).toFixed(2)} per official rep</p>
          <p className="text-3xl">Pledged ${amount.toFixed(2)}</p><p>Read only · Payment is made directly to the charity.</p>
        </> : Date.now() >= Date.parse(season.finalPushDeadline) ? <p>No pledge recorded this season.</p> : <>
          {prior && <p>Your {prior.season_year} rate was ${(prior.rate_cents/100).toFixed(2)} per rep for Wounded Warrior Project.</p>}
          <p>{canEnroll(season) ? 'Register on the dashboard to confirm your pledge.' : 'Registration opens January 1.'} Nothing carries over without your confirmation.</p>
          <Link className="text-liberty-gold" href="/dashboard">Open dashboard</Link>
        </>}
      </section>
    </div></main></>
  if (showSuccess) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center app-surface">
          <div className="text-center">
            <div className="app-eyebrow justify-center mb-3">Pledge saved</div>
            <h1 className="app-title text-5xl mb-2">Your {season.year} pledge is confirmed.</h1>
            <p className="text-white/60">Redirecting to dashboard...</p>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-2xl mx-auto">
          <YearMenu purpose="personal" />
          {!existingPledge && prior && <p className="mb-4">We filled in your {prior.season_year} rate. Confirm to pledge for {season.year}. Practice reps are excluded.</p>}
          <div className="mb-8">
            <div className="app-eyebrow mb-3">Push-ups with purpose</div>
            <h1 className="app-title text-6xl sm:text-7xl">
              {existingPledge ? 'Update Your Pledge' : 'Make a Pledge'}
            </h1>
            <p className="text-white/60 max-w-md mt-3">
              Turn your push-ups into real impact. Pledge a fixed amount per push-up to Wounded Warrior Project, and donate based on your July total.
            </p>
          </div>

          {/* Pledge Setup */}
          <div className="card p-8">
            <PledgeSetup
              userId={user.id}
              existingPledge={existingPledge}
              year={season.year}
              suggestedRate={prior?.rate_cents}
              onComplete={handleComplete}
            />
          </div>

          {!existingPledge && <Link className="inline-block py-4 text-liberty-gold" href="/dashboard">Skip this year</Link>}
          {/* Info section */}
          <div className="mt-8 p-6 bg-white/[0.035] border border-white/15">
            <h3 className="font-semibold text-white mb-3">How it works</h3>
            <ul className="space-y-2 text-white/60 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-liberty-gold">1.</span>
                Set your donation rate per push-up
              </li>
              <li className="flex items-start gap-2">
                <span className="text-liberty-gold">2.</span>
                Complete push-ups throughout July
              </li>
              <li className="flex items-start gap-2">
                <span className="text-liberty-gold">3.</span>
                <span>
                  At month&apos;s end, donate your pledged amount to Wounded Warrior Project through our{' '}
                  <a
                    href={CHARITY_DONATE_URLS.wounded_warrior}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-liberty-gold hover:underline"
                  >
                    official WWP fundraiser page
                  </a>
                </span>
              </li>
            </ul>
            <p className="mt-4 text-white/40 text-xs">
              This is an honor-system pledge. We don&apos;t collect payment — you donate directly to Wounded Warrior Project at the end of the challenge.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
