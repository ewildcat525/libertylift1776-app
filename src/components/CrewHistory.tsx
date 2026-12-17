import Link from 'next/link'

export type CrewHistory = {
  name: string
  code: string
  year: number | null
  current: string | null
  previous: string | null
  total: number | null
  roster: { name: string; reps: number; me: boolean; back: boolean }[] | null
  leaders: { member: string; reps: number; day: number; month: number; streak: number }[] | null
  ranking: { total_rank: number; average_rank: number; teams: number } | null
}

export function ReturningCrew({ crew, year, join, pending, dismiss }: {
  crew: CrewHistory
  year: number
  join?: () => void
  pending?: string
  dismiss?: () => void
}) {
  if (!crew.previous || !crew.roster) return null
  const back = crew.roster.filter(person => person.back).length
  const defending = crew.year === year - 1 && crew.roster.some(person =>
    person.me && person.reps > 0 && person.reps === crew.roster?.[0].reps)
  return (
    <section className="card p-5 mb-5">
      {defending && <p className="app-eyebrow mb-2">Defend your {crew.year} title</p>}
      <h3 className="text-xl font-bold break-words">{crew.name}</h3>
      <p className="text-sm text-white/65 mt-1">{crew.year} · {crew.total?.toLocaleString()} push-ups · {crew.roster.length} {crew.roster.length === 1 ? 'member' : 'members'}</p>
      <details className="my-4">
        <summary className="cursor-pointer text-liberty-gold font-semibold">{back} of {crew.roster.length} back for {year}</summary>
        <ul className="mt-2">
          {crew.roster.map((person, i) => <li key={i} className="flex justify-between gap-2 py-2 border-t border-white/10 text-sm">
            <span className="break-all">{person.name}{person.me && ' (you)'}</span>
            <span className={person.back ? 'text-liberty-gold' : 'text-white/60'}>{person.back ? 'Back' : 'Not yet'}</span>
          </li>)}
        </ul>
      </details>
      <div className="flex flex-wrap gap-4 items-center">
        {join && <button className="btn-gold" disabled={!!pending} onClick={join}>
          {pending === crew.code ? 'Joining…' : 'I’m in for ' + year}
        </button>}
        {dismiss && <button type="button" disabled={!!pending} onClick={dismiss}
          title={`Hide this suggestion on this device for ${year}`}
          className="min-h-11 text-sm text-white/75 hover:underline">No thanks</button>}
        <Link className="text-sm font-bold underline underline-offset-4" href={'/crews/' + crew.previous}>View {crew.year} results →</Link>
      </div>
    </section>
  )
}

export function CrewRecords({ crew, year, total }: { crew: CrewHistory; year: number; total: number }) {
  const { leaders, ranking, roster } = crew
  const prior = crew.year === year - 1 && crew.total
  return <>
    <section className="card p-5 mb-5">
      <h2 className="app-eyebrow mb-2">{year} crew total</h2>
      <p className="text-2xl font-bold">{total.toLocaleString()} push-ups</p>
      {!!prior && <p className="mt-2 text-liberty-gold">{total > prior ? (total - prior).toLocaleString() + ' ahead of last year' : (prior + 1 - total).toLocaleString() + ' to beat last year'}</p>}
      {ranking && <p className="text-sm mt-3">National rank among {ranking.teams} scoring crews · #{ranking.total_rank} by total · #{ranking.average_rank} per active member</p>}
      {!!roster?.[0]?.reps && <p className="mt-3 text-white/70">{crew.year} crew champion · {roster.filter(p => p.reps === roster[0].reps).map(p => p.name).join(', ')} · {roster[0].reps.toLocaleString()} reps</p>}
    </section>
    <ReturningCrew crew={crew} year={year} />
    {leaders && <details className="card p-5 mb-5">
      <summary className="cursor-pointer font-bold text-liberty-gold">All-time standings &amp; crew records</summary>
      <p className="text-white/60 text-sm my-3">Official results from seasons you shared with this crew through {year}.</p>
      <p className="text-sm mb-4">Best day · {Math.max(...leaders.map(l => l.day)).toLocaleString()} reps<br />
        Best July · {Math.max(...leaders.map(l => l.month)).toLocaleString()} reps<br />
        Longest streak · {Math.max(...leaders.map(l => l.streak))} days</p>
      <ol>{leaders.map((l,i) => <li key={i} className="flex justify-between gap-3 border-t border-white/10 py-2">
        <span className="break-all">{i + 1}. {l.member}</span><strong>{l.reps.toLocaleString()}</strong>
      </li>)}</ol>
    </details>}
  </>
}
