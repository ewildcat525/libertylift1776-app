'use client'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import type { User } from '@supabase/supabase-js'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient, Contest } from '@/lib/supabase'
import { BoardHeader } from '@/components/DesktopBoard'
import CrewSuggestions from '@/components/CrewSuggestions'
import { type CrewHistory } from '@/components/CrewHistory'
import { canEnroll } from '@/lib/years'
import Navigation from '@/components/Navigation'
import { canUsePublicContests } from '@/lib/flags'

const publicContestsEnabled = canUsePublicContests()

export default function ContestsPage() {
  return <SeasonPage purpose="crews"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const [user, setUser] = useState<User | null>(null)
  const [contests, setContests] = useState<Contest[]>([])
  const [myContests, setMyContests] = useState<Contest[]>([])
  const [loading, setLoading] = useState(true)
  const [history, setHistory] = useState<CrewHistory[]>([])
  const [pending, setPending] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)
  
  // Create form
  const [contestName, setContestName] = useState('')
  const [contestDesc, setContestDesc] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [creating, setCreating] = useState(false)
  const createCrewButtonRef = useRef<HTMLButtonElement>(null)
  
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const loadData = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)

      if (publicContestsEnabled) {
        const { data: publicContests } = await supabase
          .from('contests')
          .select('*')
          .eq('season_year',season.year).eq('is_public', true)
          .order('created_at', { ascending: false })

        setContests(publicContests || [])
      }

      // Load my contests if logged in
      if (user) {
        if (canEnroll(season)) {
          const { data, error } = await supabase.rpc('crew_history', { p_year: season.year })
          if (error) setJoinError('Could not load your previous crews. Refresh to try again.')
          setHistory(data ?? [])
        }
        const { data: participating } = await supabase
          .from('contest_participants')
          .select('contest_id')
          .eq('user_id', user.id)
        
        if (participating && participating.length > 0) {
          const contestIds = participating.map(p => p.contest_id)
          const { data: myContestData } = await supabase
            .from('contests')
            .select('*')
            .eq('season_year',season.year).in('id', contestIds)
          
          setMyContests(myContestData || [])
        }
      }

      setLoading(false)
    }

    loadData()
  }, [supabase,season])

  useEffect(() => {
    if (!showCreate) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowCreate(false)
        return
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    const focusTimer = window.setTimeout(() => document.getElementById('crew-name')?.focus(), 50)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      previouslyFocused?.focus()
    }
  }, [showCreate])

  const createContest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      router.push('/login?next=/crews')
      return
    }

    setCreating(true)
    setCreateError(null)
    const { data: contest, error } = await supabase.rpc('enter_crew', {
      p_year: season.year, p_name: contestName.trim(), p_description: contestDesc.trim(),
      p_public: publicContestsEnabled && isPublic,
    })
    if (!error && contest) {
      setMyContests([contest, ...myContests])
      setShowCreate(false)
      setContestName('')
      setContestDesc('')
    } else if (error) {
      setCreateError('Failed to create crew. Please try again.')
    }

    setCreating(false)
  }

  const joinContest = async (directCode?: string) => {
    if (!user) {
      router.push('/login?next=/crews')
      return
    }

    const codeToUse = directCode ?? joinCode
    const normalizedCode = codeToUse.trim().toUpperCase()
    setJoinError(null)
    if (!normalizedCode) {
      setJoinError('Enter an invite code')
      return
    }

    if (pending) return
    setPending(normalizedCode)
    const { data: contest, error } = await supabase.rpc('enter_crew', {
      p_year: season.year, p_code: normalizedCode,
    })

    setPending('')
    if (error) {
      setJoinError(error.message.includes('Invalid invite code') ? 'Invalid invite code' : 'Failed to join crew')
      return
    }

    if (!contest) {
      setJoinError('Invalid invite code')
      return
    }

    setMyContests(prev => prev.some(c => c.id === contest.id) ? prev : [contest, ...prev])
    setHistory(prev => prev.filter(c => c.code !== contest.invite_code))
    setJoinCode('')
    router.push(`/crews/${contest.id}`)
  }

  return (
    <>
      <Navigation />
      <div className="native-crews-screen min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="standings-board max-w-4xl mx-auto">
          <YearMenu purpose="crews" />
          <BoardHeader title="Crews" tag="July challenge" year={season.year}>
            {canEnroll(season) ? 'Choose your crews for July. Practice stays private.' : 'Final standings and rosters. Membership is closed.'}
          </BoardHeader>
          <div className="mb-8 lg:hidden">
            <div className="app-eyebrow mb-3">July challenge</div>
            <h1 className="app-title text-6xl sm:text-7xl">Crews</h1>
            <p className="text-white/60 mt-3">{canEnroll(season) ? 'Same crew, same invite link. Choose who to join this year. Only July reps count.' : 'Final standings and rosters for ' + season.year + '.'}</p>
          </div>

          {joinError && (
            <div className="mb-4 p-3 bg-liberty-red/20 border border-liberty-red/50 text-sm text-red-300">
              {joinError}
            </div>
          )}

          <div className="standings-layout crew-directory">
            <aside className="board-stack">
              {canEnroll(season) ? (
                <div className="native-crew-actions flex flex-col sm:flex-row gap-4 mb-8">
                  <div className="standings-panel crew-start contents lg:block">
                    <h2 className="hidden lg:block mb-3">Start a crew</h2>
                    <p className="hidden lg:block mb-4 text-sm text-white/70">Invite friends to take on July together.</p>
                    <button
                      ref={createCrewButtonRef}
                      onClick={() => user ? setShowCreate(true) : router.push('/login?next=/crews')}
                      className="btn-gold flex-1 lg:w-full"
                    >
                      Create crew
                    </button>
                  </div>
                  <div className="standings-panel crew-join contents lg:block">
                    <h2 className="hidden lg:block mb-3">Join a crew</h2>
                    <p className="hidden lg:block mb-4 text-sm text-white/70">Enter the permanent code from your invite.</p>
                    <div className="flex-1 min-w-0 flex gap-2">
                      <input
                        aria-label="Crew invite code"
                        type="text"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value)}
                        placeholder="Invite code"
                        className="input min-w-0 flex-1"
                      />
                      <button disabled={!!pending} onClick={() => joinContest()} className="btn-secondary px-4">
                        Join
                      </button>
                    </div>
                  </div>
                </div>
              ) : <p className="standings-panel mb-5">Archived crews · Read only</p>}
              {/* Create Contest Modal */}
              {showCreate && (
                <div className="card p-6 mb-8" aria-labelledby="create-crew-title">
                  <h2 id="create-crew-title" className="font-bebas text-3xl text-liberty-red mb-4">Create a crew</h2>
                  <form onSubmit={createContest} className="space-y-4">
                    <div>
                      <label htmlFor="crew-name" className="block text-sm text-white/70 mb-2">Crew name *</label>
                      <input
                        id="crew-name"
                        type="text"
                        maxLength={100} value={contestName}
                        onChange={(e) => setContestName(e.target.value)}
                        className="input"
                        placeholder="e.g., Family Challenge"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="crew-description" className="block text-sm text-white/70 mb-2">Description</label>
                      <textarea
                        id="crew-description"
                        maxLength={1000} value={contestDesc}
                        onChange={(e) => setContestDesc(e.target.value)}
                        className="input"
                        placeholder="Optional description..."
                        rows={2}
                      />
                    </div>
                    {publicContestsEnabled && <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="isPublic"
                        checked={isPublic}
                        onChange={(e) => setIsPublic(e.target.checked)}
                        className="w-4 h-4"
                      />
                      <label htmlFor="isPublic" className="text-sm text-white/70">
                        Make this crew public (anyone can find and join)
                      </label>
                    </div>}
                    {createError && (
                      <div className="p-3 bg-liberty-red/20 border border-liberty-red/50 text-sm text-red-300">
                        {createError}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button type="submit" disabled={creating} className="btn-gold flex-1">
                        {creating ? 'Creating…' : 'Create crew'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowCreate(false); setCreateError(null) }}
                        className="btn-secondary"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </aside>
            <div className="board-stack">
              {loading ? <p role="status" className="mb-5">Loading crews…</p> : !user ? (
                <Link className="standings-panel block mb-6 text-liberty-gold underline" href="/login?next=/crews">Sign in to see your crews</Link>
              ) : !myContests.length && (
                <section className="standings-panel mb-8 lg:mb-0">
                  <h2 className="font-bebas text-3xl text-liberty-red">My crews</h2>
                  <p className="mt-3 text-white/70">You haven’t joined a crew for {season.year}.</p>
                </section>
              )}
              {/* My Contests */}
              {user && myContests.length > 0 && (
                <div className="crew-list mb-8">
                  <h2 className="font-bebas text-3xl text-liberty-red mb-4">My crews</h2>
                  <div className="space-y-4">
                    {myContests.map((contest) => (
                      <Link key={contest.id} href={`/crews/${contest.id}`} className="block">
                        <div className="card p-4 card-hover cursor-pointer">
                          <div className="flex items-center justify-between gap-2 break-words">
                            <div className="min-w-0">
                              <h3 className="font-semibold text-white">{contest.name}</h3>
                              {contest.description && (
                                <p className="text-sm text-white/60">{contest.description}</p>
                              )}
                              <div className="text-xs text-white/40 mt-1">
                                Invite code: <span className="text-liberty-gold font-mono">{contest.invite_code}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className={`text-xs px-2 py-1 rounded ${
                                contest.is_public ? 'bg-green-500/20 text-green-300' : 'bg-white/10 text-white/50'
                              }`}>
                                {contest.is_public ? 'Public' : 'Private'}
                              </span>
                              <span className="text-white/30">→</span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {!loading && user && canEnroll(season) && <CrewSuggestions key={user.id} userId={user.id} year={season.year}
                crews={history} pending={pending} join={code => void joinContest(code)} />}

              {/* Public discovery stays fail-closed until moderation is ready. */}
              {publicContestsEnabled && <div className="crew-list">
                <h2 className="font-bebas text-3xl text-liberty-red mb-4">Public crews</h2>
                {loading ? (
                  <div className="text-center text-white/50 py-12" role="status">Loading crews…</div>
                ) : contests.length === 0 ? (
                  <div className="card p-12 text-center">
                    <h3 className="font-bebas text-xl text-white mb-2">No public crews yet</h3>
                    <p className="text-white/60">Create the first public crew.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {contests.map((contest) => (
                      <div key={contest.id} className="card p-4 card-hover">
                        <div className="flex items-center justify-between gap-2 break-words">
                          <div>
                            <h3 className="font-semibold text-white">{contest.name}</h3>
                            {contest.description && (
                              <p className="text-sm text-white/60">{contest.description}</p>
                            )}
                          </div>
                          {canEnroll(season) && <button
                            onClick={() => joinContest(contest.invite_code)}
                            className="btn-secondary text-sm py-2"
                          >
                            Join
                          </button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
