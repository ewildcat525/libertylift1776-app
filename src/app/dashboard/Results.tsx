'use client'
import { useEffect, useState } from 'react'
import { createClient, type LeaderboardEntry } from '@/lib/supabase'
import { useSelectedSeason } from '@/components/SeasonPage'
import { BoardHeader, Metrics } from '@/components/DesktopBoard'
import SeasonCalendar from './SeasonCalendar'

export default function Results() {
  const season = useSelectedSeason()
  const [result,setResult] = useState<{entry: LeaderboardEntry | null; days: Record<string,number>; sets: {logged_at:string; count:number}[]; registered:boolean} | null>(null)
  const [error,setError] = useState(false)
  const [practice,setPractice] = useState<{id:string;day:string;count:number}[]>([])
  const [day,setDay] = useState(season.startsOn)
  useEffect(() => {
    const client = createClient()
    async function load() {
      const {data:{user}} = await client.auth.getUser()
      if (!user) { location.replace('/login?next='+encodeURIComponent(location.pathname+location.search)); return }
      const year = season.year
      if (year >= 2027) {
        const history = await client.rpc('preseason',{p_year:year,p_action:'read'})
        if (history.data) setPractice(history.data.sets)
      }
      const [score,days,sets,registration] = await Promise.all([
        client.from('season_leaderboard').select('*').eq('season_year',year).eq('id',user.id).maybeSingle(),
        client.from('public_user_daily_pushups').select('*').eq('season_year',year).eq('user_id',user.id),
        client.from('pushup_logs').select('logged_at,count').eq('season_year',year).eq('user_id',user.id).order('logged_at'),
        client.from('season_registrations').select('season_year').eq('season_year',year).eq('user_id',user.id).maybeSingle()
      ])
      if (score.error || days.error || sets.error || registration.error) {setError(true);return}
      setResult({ entry:score.data,days:Object.fromEntries(days.data.map(d=>[d.log_date,d.daily_pushups])),sets:sets.data,registered:!!registration.data })
    }
    void load().catch(()=>setError(true))
  },[season])
  if (!result) return <p>{error?'Unable to load your results. Please refresh.':'Loading your results…'}</p>
  const row = result.entry
  const metrics = {
    'Official reps': row?.total_pushups ?? 0, 'National rank': row ? '#' + row.global_rank : '—',
    'Best day': row?.best_day ?? 0, 'Best streak': row?.longest_streak ?? 0,
  }
  return <>
    <BoardHeader title="My results" tag="Read only" year={season.year}>Your official July totals and set history.</BoardHeader>
    <div className="app-eyebrow lg:hidden">July {season.year} · Read only</div>
    <h1 className="app-title text-5xl my-4 lg:hidden">My results</h1>
    <div className="standings-layout">
      <aside className="board-stack">
        {!result.registered ? <p className="standings-panel">You didn’t participate in {season.year}.</p> : <>
          <section className="standings-panel hidden lg:block">
            <h2 className="mb-4">Season summary</h2>
            <Metrics items={metrics} />
          </section>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 lg:hidden">
            {Object.entries(metrics).map(([name, value]) =>
              <div className="card p-4" key={name}><strong className="font-bebas text-4xl">{value.toLocaleString()}</strong><p>{name}</p></div>)}
          </div>
        </>}
        <div className="standings-panel archive-links flex gap-5 flex-wrap my-6 text-liberty-gold">
          <h2 className="hidden lg:block">{season.year} results</h2>
          <a href={'/leaderboard?year=' + season.year}>Standings</a>
          <a href={'/pledge?year=' + season.year}>My pledge</a>
          <a href={'/finale?year=' + season.year}>Hall of Honor</a>
        </div>
      </aside>
      <div className="board-stack">
        {result.registered && <>
          <SeasonCalendar season={season} dailyLogs={result.days} selectedDate={day} onSelectDate={setDay} phase="ended" />
          <details className="card p-5"><summary className="cursor-pointer">All {result.sets.length} official sets</summary>
            {result.sets.map((s,i) => <p key={i} className="py-2 border-b border-white/10">{new Date(s.logged_at).toLocaleDateString('en-US',{timeZone:season.timeZone})} · {s.count} reps</p>)}
          </details>
        </>}
        {practice.length > 0 && <details className="card p-5 mt-4"><summary className="cursor-pointer">Private practice history · {practice.length} sets</summary>
          {practice.map(s => <p key={s.id}>{s.day} · {s.count} reps</p>)}
        </details>}
      </div>
    </div>
  </>
}
