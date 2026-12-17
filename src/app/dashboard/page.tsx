'use client'
import './desktop.css'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

// The signed-in patriot's board. Data loading lives in useDashboardData,
// logging in useRepLogger, and the math in lib/progress; this file only lays the sections out.
import { type ComponentProps, useEffect, useMemo, useState } from 'react'
import { track } from '@vercel/analytics'
import { challengePhase, localDateString, type ChallengePhase } from '@/lib/dates'
import { seasonForDisplay, seasonForLogging } from '@/lib/seasons'
import { buildChartData, paceFor, requiredPerDay as requiredPerDayFor } from '@/lib/progress'
import AccountSettings from '@/components/AccountSettings'
import BadgeCase from '@/components/BadgeCase'
import BadgeUnlockWatcher from '@/components/celebrations/BadgeUnlockWatcher'
import CommunityMilestoneBanner from '@/components/CommunityMilestoneBanner'
import FinalPushBanner from '@/components/FinalPushBanner'
import Fireworks from '@/components/Fireworks'
import Navigation from '@/components/Navigation'
import PledgeWidget from '@/components/PledgeWidget'
import Link from 'next/link'
import Preview from '../practice-preview/Preview'
import Results from './Results'
import Preseason from './Preseason'
import { useRegistration } from '@/lib/useRegistration'
import LogCard from './LogCard'
import MerchUnlockDialog from './MerchUnlockDialog'
import ProfileHeader from './ProfileHeader'
import ProgressChart from './ProgressChart'
import CompanyCard from './CompanyCard'
import RecruitCard from './RecruitCard'
import SeasonCalendar from './SeasonCalendar'
import StatePickerCard from './StatePickerCard'
import StatsCard from './StatsCard'
import StatusCard from './StatusCard'
import { useDashboardData } from './useDashboardData'
import { useRepLogger } from './useRepLogger'

const displaySeason = seasonForDisplay()
const loggingSeason = seasonForLogging()
const NO_LOGS: Record<string, number> = {}

// The day a new log defaults to: today, clamped into the logging season.
function defaultLogDate(): string {
  const today = localDateString()
  if (today < loggingSeason.startsOn) return loggingSeason.startsOn
  if (today > loggingSeason.endsOn) return loggingSeason.endsOn
  return today
}

export default function DashboardPage() {
  return <SeasonPage purpose="personal"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const registration = useRegistration()
  if (!registration) return null
  if (Date.now() >= Date.parse(season.loggingClosesAt)) {
    return <>
      <Navigation />
      <main className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-4xl mx-auto standings-board archive-board">
          <YearMenu purpose="personal" />
          <Results />
        </div>
      </main>
    </>
  }
  if (registration === 'waiting') {
    return <>
      <Navigation />
      <div className="pt-24 px-4 max-w-4xl mx-auto">
        <YearMenu purpose="personal" />
      </div>
      <Preview embedded />
    </>
  }
  return <ActiveDashboard />
}
function ActiveDashboard() {
  // Challenge lifecycle, resolved after mount so the prerendered HTML (which
  // has no clock) matches the first client render.
  const [phase, setPhase] = useState<ChallengePhase | null>(null)
  const [logDate, setLogDate] = useState(defaultLogDate)
  const [showMerchUnlock, setShowMerchUnlock] = useState(false)

  useEffect(() => {
    setPhase(challengePhase())
  }, [])

  const registration = useRegistration()
  const data = useDashboardData(loggingSeason, phase)
  const { user, profile, stats } = data
  const logger = useRepLogger(data, displaySeason, logDate)

  const dailyLogs = data.dailyLogs ?? NO_LOGS
  const chartData = useMemo(
    () => (data.dailyLogs ? buildChartData(data.dailyLogs, displaySeason) : []),
    [data.dailyLogs],
  )
  const requiredPerDay = requiredPerDayFor(chartData, displaySeason)
  const pace = paceFor(stats?.total_pushups ?? 0, displaySeason)

  if (!user || !registration) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-white/50">Loading...</div>
        </div>
      </>
    )
  }

  const invite = profile?.display_name && (registration === 'practice' || registration === 'official') && (
    <RecruitCard handle={profile.display_name} stateCode={profile.state_code}
      stats={registration === 'official' ? stats : undefined} recruitCount={data.recruitCount} />
  )

  return (
    <>
      <Navigation />
      {logger.fireworksShow && (
        <Fireworks
          onDone={() => {
            // The archived finisher merch belongs to the 2026 campaign.
            if (logger.fireworksShow === 'liberty' && displaySeason.year === 2026) {
              setShowMerchUnlock(true)
              track('merch_unlock_cta_shown')
            }
            logger.endFireworks()
          }}
          variant={logger.fireworksShow}
          {...(logger.fireworksShow === 'liberty' && {
            kicker: `${displaySeason.goal.toLocaleString()} push-ups. Done.`,
            formation: String(displaySeason.goal),
          })}
        />
      )}
      <BadgeUnlockWatcher userId={user.id} stats={stats} />
      {showMerchUnlock && (
        <MerchUnlockDialog season={displaySeason} onClose={() => setShowMerchUnlock(false)} />
      )}
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="dashboard-board max-w-4xl mx-auto">
          <YearMenu purpose="personal" action={invite && (
            <a href="#invite" className="hidden lg:inline-flex items-center min-h-11 ml-auto mr-5 text-sm font-semibold text-liberty-gold hover:underline">
              Invite friends
            </a>
          )} />
          {(registration === 'practice' || invite) && (
            <div className="dashboard-links mb-4 flex flex-wrap gap-x-5 text-sm font-semibold text-liberty-gold">
              {invite && <a href="#invite" className="inline-flex items-center min-h-11">Invite friends</a>}
              {registration === 'practice' && <>
                <Link href="/pledge" className="inline-flex items-center min-h-11">My pledge</Link>
                <Link href="/crews" className="inline-flex items-center min-h-11">My crews</Link>
              </>}
            </div>
          )}
          {(registration === 'practice' || phase !== 'ended') && profile && !profile.state_code && (
            <StatePickerCard supabase={data.supabase} userId={user.id} onProfileChange={data.setProfile} />
          )}
          {registration === 'practice' && !profile && <p>Loading your profile…</p>}
          {registration === 'practice' && profile && (
            <Preseason key={user.id} phase={registration} invite={invite} displayName={profile.display_name || undefined} stateCode={profile.state_code} />
          )}
          {registration !== 'practice' && (
            <SeasonAccess key={user.id} phase={registration} invite={invite} stateCode={profile?.state_code ?? null}>
              <ProfileHeader
                supabase={data.supabase}
                userId={user.id}
                profile={profile}
                onProfileChange={data.setProfile}
                totalPushups={stats?.total_pushups ?? 0}
                phase={phase}
                season={displaySeason}
              />

              <StatusCard
                phase={phase}
                pace={pace}
                season={displaySeason}
                profile={profile}
                stats={stats}
                requiredPerDay={requiredPerDay}
                finalRank={data.finalRank}
                boardSize={data.boardSize}
              />

              <CompanyCard userId={user.id} />

              {/* The Final Push: last-day blitz. Keyed to the user's total so the
                  day board moves the moment their reps land. */}
              <FinalPushBanner
                userId={user.id}
                refreshKey={stats?.total_pushups ?? 0}
                className="mb-8"
              />

              <div className="contents dashboard-top">
                {/* Hidden once the books are closed. */}
                {phase !== 'ended' && profile?.state_code && (
                  <LogCard
                    season={loggingSeason}
                    profile={profile}
                    stats={stats}
                    pushupCount={logger.pushupCount}
                    onPushupCountChange={logger.setPushupCount}
                    logDate={logDate}
                    onLogDateChange={setLogDate}
                    logging={logger.logging}
                    onLog={logger.log}
                    showSuccess={logger.showSuccess}
                    lastLogged={logger.lastLogged}
                    error={logger.error}
                    fact={logger.fact}
                    onDismissFact={logger.dismissFact}
                  />
                )}

                {/* Nationwide count + milestone celebration. Keyed to the user's
                    total so it refetches right after a log — if that rep rang the
                    bell, the fireworks fire on the spot. */}
                <CommunityMilestoneBanner
                  userId={user.id}
                  refreshKey={stats?.total_pushups ?? 0}
                  className="mb-8"
                />

                <StatsCard stats={stats} season={displaySeason} />
              </div>

              {invite}
              <div className="web-dashboard-detail"><BadgeCase userId={user.id} stats={stats} /></div>

              <div className="contents dashboard-bottom">
                <ProgressChart chartData={chartData} requiredPerDay={requiredPerDay} season={displaySeason} />

                <SeasonCalendar
                  season={displaySeason}
                  dailyLogs={dailyLogs}
                  selectedDate={logDate}
                  onSelectDate={setLogDate}
                  phase={phase}
                  onClearDay={logger.clearSelectedDay}
                />
              </div>

              <div className="web-dashboard-detail">
                <PledgeWidget userId={user.id} totalPushups={stats?.total_pushups || 0} />
              </div>

            </SeasonAccess>
          )}
          <div className="web-dashboard-detail"><AccountSettings /></div>
        </div>
      </div>
    </>
  )
}

function SeasonAccess(props: ComponentProps<typeof Preseason>) {
  if (props.phase === 'waiting') return <>{props.children}</>
  return <Preseason {...props} />
}
