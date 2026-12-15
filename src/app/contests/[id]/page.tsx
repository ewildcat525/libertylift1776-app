'use client'

import type { User } from '@supabase/supabase-js'
import { useState, useEffect, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient, Contest, US_STATES, DAILY_PACE } from '@/lib/supabase'
import Navigation from '@/components/Navigation'
import ClickableName from '@/components/UserPushupChartModal'
import Link from 'next/link'
import { canEnroll } from '@/lib/years'
import { SelectedSeason } from '@/components/SeasonPage'
import { seasonByYear } from '@/lib/seasons'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'

interface ContestMember {
  user_id: string
  display_name: string | null
  state_code: string | null
  total_pushups: number
  current_streak: number
  best_day: number
  joined_at: string
}

interface DailyData {
  day: number
  pace: number
  [key: string]: number // user totals keyed by display name
}

// Color palette for chart lines
const CHART_COLORS = [
  '#D32331',
  '#EBE7DC',
  '#64748B',
  '#B91C1C',
  '#94A3B8',
  '#7F1D1D',
  '#CBD5E1',
  '#991B1B',
]

export default function ContestDetailPage() {
  const params = useParams()
  const router = useRouter()
  const contestId = params.id as string
  
  const [contest, setContest] = useState<Contest | null>(null)
  const [members, setMembers] = useState<ContestMember[]>([])
  const [chartData, setChartData] = useState<DailyData[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [isMember, setIsMember] = useState(false)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'streak' | 'daily'>('all')

  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const loadContest = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)

      const { data: contestData, error } = await supabase
        .from('contests')
        .select('*')
        .eq('id', contestId)
        .single()

      if (error || !contestData) {
        router.push('/contests')
        return
      }

      setContest(contestData)

      const { data: participants } = await supabase
        .from('contest_participants')
        .select('user_id, joined_at')
        .eq('contest_id', contestId)

      if (participants && participants.length > 0) {
        const userIds = participants.map(p => p.user_id)
        // Chart the month of the season this contest belongs to.
        const season = seasonByYear(contestData.season_year)
        if (!season) return
        
        const { data: profiles } = await supabase
          .from('public_profiles')
          .select('id, display_name, state_code')
          .in('id', userIds)

        const { data: stats } = await supabase
          .from('season_leaderboard')
          .select('*').eq('season_year',season.year)
          .in('id', userIds)

        // Public contest charts use daily totals; raw activity rows are private
        // to their owner and are never sent to other contest participants.
        const { data: logs } = await supabase
          .from('public_user_daily_pushups')
          .select('user_id, daily_pushups, log_date').eq('season_year',season.year)
          .in('user_id', userIds)
          .gte('log_date', season.startsOn)
          .lte('log_date', season.endsOn)
          .order('log_date', { ascending: true })

        const memberData: ContestMember[] = participants.map((p) => {
          const profile = profiles?.find(pr => pr.id === p.user_id)
          const stat = stats?.find(s => s.id === p.user_id)
          return {
            user_id: p.user_id,
            display_name: profile?.display_name || null,
            state_code: stat ? stat.state_code : profile?.state_code || null,
            total_pushups: stat?.total_pushups || 0,
            current_streak: (Date.now()>=Date.parse(season.loggingClosesAt) ? stat?.longest_streak : stat?.current_streak) ?? 0,
            best_day: stat?.best_day || 0,
            joined_at: p.joined_at,
          }
        })

        memberData.sort((a, b) => b.total_pushups - a.total_pushups)
        setMembers(memberData)

        // Build chart data
        const dailyTotals: { [userId: string]: { [day: number]: number } } = {}
        
        // Initialize daily totals for each user
        userIds.forEach(uid => {
          dailyTotals[uid] = {}
          for (let d = 1; d <= 31; d++) {
            dailyTotals[uid][d] = 0
          }
        })

        // Populate the already-aggregated daily totals.
        logs?.forEach(log => {
          const day = Number(log.log_date.slice(-2))
          if (day >= 1 && day <= 31) {
            dailyTotals[log.user_id][day] = log.daily_pushups
          }
        })

        // Build cumulative chart data
        const chartDataPoints: DailyData[] = []
        const cumulatives: { [userId: string]: number } = {}
        userIds.forEach(uid => { cumulatives[uid] = 0 })

        for (let day = 1; day <= 31; day++) {
          const point: DailyData = {
            day,
            pace: Math.round(DAILY_PACE * day),
          }

          memberData.forEach((member, idx) => {
            cumulatives[member.user_id] += dailyTotals[member.user_id][day] || 0
            const name = member.display_name || `User ${idx + 1}`
            point[name] = cumulatives[member.user_id]
          })

          chartDataPoints.push(point)
        }

        setChartData(chartDataPoints)

        if (user) {
          setIsMember(memberData.some(m => m.user_id === user.id))
        }
      }

      setLoading(false)
    }

    loadContest()
  }, [contestId, router, supabase])

  const joinContest = async () => {
    if (!user) {
      router.push('/login')
      return
    }

    setJoining(true)
    const { error } = await supabase
      .from('contest_participants')
      .insert({
        contest_id: contestId,
        user_id: user.id,
      })

    if (!error) {
      setIsMember(true)
      window.location.reload()
    }
    setJoining(false)
  }

  const copyInvite = async (value: string, kind: 'code' | 'link') => {
    setCopyError(null)
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(current => current === kind ? null : current), 2000)
    } catch {
      setCopied(null)
      setCopyError('Could not copy. Touch and hold the invite code instead.')
    }
  }

  const copyInviteLink = () => {
    if (contest && typeof window !== 'undefined') {
      void copyInvite(`${window.location.origin}/join/${encodeURIComponent(contest.invite_code)}`, 'link')
    }
  }

  const sortedMembers = [...members].sort((a, b) => {
    if (filter === 'streak') return b.current_streak - a.current_streak
    if (filter === 'daily') return b.best_day - a.best_day
    return b.total_pushups - a.total_pushups
  })

  if (loading) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen pt-20 pb-12 px-4">
          <div className="max-w-4xl mx-auto text-center text-white/50 py-12">
            Loading contest...
          </div>
        </div>
      </>
    )
  }

  if (!contest) return null

  return (
    <SelectedSeason.Provider value={seasonByYear(contest.season_year) ?? null}>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-5xl mx-auto">
          <Link href={`/contests?year=${contest.season_year}`} className="inline-flex items-center gap-2 text-white/60 hover:text-white mb-6 transition-colors">
            ← Back to Contests
          </Link>

          {/* Contest Header */}
          <div className="card p-6 sm:p-8 mb-8">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
              <div>
                <div className="app-eyebrow mb-3">{contest.season_year} · Private rivalry</div>
                <h1 className="app-title text-5xl sm:text-7xl">
                  {contest.name}
                </h1>
                {contest.description && (
                  <p className="text-white/65 mt-3 max-w-2xl">{contest.description}</p>
                )}
              </div>
              <span className={`text-xs px-3 py-2 border font-extrabold uppercase tracking-[0.12em] ${
                contest.is_public ? 'bg-green-500/20 text-green-300 border-green-500/40' : 'bg-white/[0.04] text-white/60 border-white/15'
              }`}>
                {contest.is_public ? 'Public' : 'Private'}
              </span>
            </div>

            {canEnroll(seasonByYear(contest.season_year)!) ? <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 bg-white/[0.04] border border-white/15 px-4 py-3">
                <span className="text-sm text-white/50">Invite code:</span>
                <span className="font-mono text-liberty-gold font-bold">{contest.invite_code}</span>
                <button onClick={() => void copyInvite(contest.invite_code, 'code')} className="text-white/50 hover:text-white transition-colors">
                  {copied === 'code' ? 'Copied' : 'Copy code'}
                </button>
                <button onClick={copyInviteLink} className="text-white/50 hover:text-white transition-colors">
                  {copied === 'link' ? 'Copied' : 'Copy link'}
                </button>
              </div>
              {copyError && <p className="text-sm text-red-300" role="alert">{copyError}</p>}
              <div className="text-sm text-white/50">
                {members.length} {members.length === 1 ? 'lifter' : 'lifters'}
              </div>
              {!isMember && (
                user ? (
                  <button onClick={joinContest} disabled={joining} className="btn-gold text-sm py-2 ml-auto">
                    {joining ? 'Joining...' : 'Join contest'}
                  </button>
                ) : (
                  <Link href={`/join/${encodeURIComponent(contest.invite_code)}`} className="btn-gold text-sm py-2 ml-auto">
                    Join contest
                  </Link>
                )
              )}
            </div> : <p>Read only · Membership closed</p>}
          </div>

          {/* Progress Chart */}
          {members.length > 0 && (
            <div className="card p-6 mb-8">
              <h2 className="font-bebas text-3xl text-liberty-red mb-4">Progress to 1776</h2>
              <div className="h-[300px] sm:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis 
                      dataKey="day" 
                      stroke="#666"
                      tick={{ fill: '#999', fontSize: 12 }}
                      label={{ value: 'July', position: 'insideBottom', offset: -5, fill: '#666' }}
                    />
                    <YAxis 
                      stroke="#666"
                      tick={{ fill: '#999', fontSize: 12 }}
                      domain={[0, 1776]}
                      ticks={[0, 444, 888, 1332, 1776]}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1a1a1a', 
                        border: '1px solid #333',
                        borderRadius: '8px',
                      }}
                      labelStyle={{ color: '#999' }}
                    />
                    <Legend />
                    
                    {/* Pace line */}
                    <Line
                      type="monotone"
                      dataKey="pace"
                      name="58/day pace"
                      stroke="#666"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      dot={false}
                    />
                    
                    {/* User lines */}
                    {members.map((member, idx) => (
                      <Line
                        key={member.user_id}
                        type="monotone"
                        dataKey={member.display_name || `User ${idx + 1}`}
                        stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    ))}

                    {/* 1776 goal line */}
                    <ReferenceLine y={1776} stroke="#EBE7DC" strokeDasharray="3 3" label={{ value: '1776', fill: '#EBE7DC', fontSize: 12 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-center text-white/40 text-sm mt-2">
                Dashed line = 58 push-ups/day pace to reach 1776 by July 31.
              </p>
            </div>
          )}

          {/* Filter Tabs */}
          <div className="flex justify-center gap-2 mb-6">
            {[
              { key: 'all', label: 'Total Push-ups' },
              { key: 'streak', label: 'Best Streak' },
              { key: 'daily', label: 'Best Day' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key as 'all' | 'streak' | 'daily')}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  filter === tab.key
                    ? 'bg-liberty-red text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Contest Leaderboard */}
          {members.length === 0 ? (
            <div className="card p-12 text-center">
              <h2 className="font-bebas text-3xl text-liberty-red mb-2">No lifters yet.</h2>
              <p className="text-white/60">Be the first to join this contest.</p>
            </div>
          ) : (
            <div className="card overflow-hidden divide-y divide-white/10">
              {sortedMembers.map((member, index) => (
                <div
                  key={member.user_id}
                  className={`flex items-center gap-4 p-4 hover:bg-white/5 transition-colors ${
                    user && member.user_id === user.id ? 'bg-liberty-gold/10' : ''
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                    index === 0 ? 'bg-liberty-red text-white' :
                    index === 1 ? 'bg-white text-liberty-dark' :
                    index === 2 ? 'bg-white/70 text-liberty-dark' :
                    'bg-white/10 text-white/70'
                  }`}>
                    {String(index + 1).padStart(2, '0')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-white truncate flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: CHART_COLORS[members.findIndex(m => m.user_id === member.user_id) % CHART_COLORS.length] }}
                      />
                      <ClickableName
                        userId={member.user_id}
                        displayName={member.display_name}
                        stateCode={member.state_code}
                        className="min-w-0 truncate"
                      />
                      {user && member.user_id === user.id && (
                        <span className="text-xs text-liberty-gold shrink-0">(You)</span>
                      )}
                    </div>
                    <div className="text-sm text-white/50">
                      {member.state_code ? US_STATES[member.state_code] : 'No state'}
                      {member.current_streak > 0 && ` • ${member.current_streak} day streak`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bebas text-2xl text-white">
                      {filter === 'streak' ? member.current_streak :
                       filter === 'daily' ? member.best_day :
                       member.total_pushups.toLocaleString()}
                    </div>
                    <div className="text-xs text-white/50">
                      {filter === 'streak' ? 'days' : filter === 'daily' ? 'in one day' : 'push-ups'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SelectedSeason.Provider>
  )
}
