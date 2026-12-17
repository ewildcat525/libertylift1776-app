import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { boardSize, finalSize, finalStanding, rankRows, sortColumn, type Category, type Standing } from './standings'

async function loadBoard(year: number, filter: Category, ended: boolean, state?: string) {
  const db = createClient()
  if (filter === 'finalpush') {
    const { data, error } = await db.from('season_final_push_board')
      .select('*').eq('season_year', year)
      .order('final_push_rank').limit(finalSize)
    if (error) throw error
    return data.map(finalStanding)
  }

  const query = db.from('season_leaderboard').select('*').eq('season_year', year)
  if (state) query.eq('state_code', state)
  const { data, error } = await query
    .order(sortColumn(filter, ended), { ascending: false })
    .order('total_pushups', { ascending: false })
    .order('id')
    .limit(boardSize)
  if (error) throw error
  return rankRows(data, filter, ended, !!state)
}

// Only run when the signed-in participant didn't appear in the limited list.
async function loadStanding(year: number, filter: Category, ended: boolean, userId: string, state?: string) {
  const db = createClient()
  if (filter === 'finalpush') {
    const { data, error } = await db.from('season_final_push_board')
      .select('*').eq('season_year', year).eq('id', userId).maybeSingle()
    if (error) throw error
    return data && finalStanding(data)
  }

  const { data: entry, error } = await db.from('season_leaderboard')
    .select('*').eq('season_year', year).eq('id', userId).maybeSingle()
  if (error) throw error
  if (!entry || (state && entry.state_code !== state)) return null
  const column = sortColumn(filter, ended)
  if (filter === 'all' && !state) return { entry, rank: entry.global_rank, score: entry.total_pushups }

  // Count only strictly higher scores to preserve ties across the cutoff.
  const ahead = db.from('season_leaderboard')
    .select('id', { count: 'exact', head: true }).eq('season_year', year)
    .gt(column, entry[column])
  if (state) ahead.eq('state_code', state)
  const { count, error: countError } = await ahead
  if (countError || count === null) throw countError ?? new Error('Missing rank')
  return { entry, rank: count + 1, score: entry[column] }
}

export function useStandings(year: number, filter: Category, ended: boolean, userId: string | null, state?: string) {
  // A tab change must never pair the new headings (or a personal lookup)
  // with the previous category's rows, even before the effect runs.
  const [board, setBoard] = useState<{ filter: Category; rows: Standing[] }>()
  const rows = board?.filter === filter ? board.rows : null
  const [outside, setOutside] = useState<Standing | null>()
  const [error, setError] = useState(false)
  const [personalError, setPersonalError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setBoard(undefined)
    setError(false)
    loadBoard(year, filter, ended, state).then(
      data => { if (active) setBoard({ filter, rows: data }) },
      () => { if (active) setError(true) },
    )
    return () => { active = false }
  }, [year, state, filter, ended, attempt])

  const visible = rows?.find(row => row.entry.id === userId)
  useEffect(() => {
    setOutside(undefined)
    setPersonalError(false)
    if (!rows?.length || !userId || visible) return
    let active = true
    loadStanding(year, filter, ended, userId, state).then(
      data => { if (active) setOutside(data) },
      () => { if (active) setPersonalError(true) },
    )
    return () => { active = false }
  }, [year, state, filter, ended, userId, visible, rows])

  return { rows, visible, outside: rows ? outside : undefined, error, personalError, retry: () => setAttempt(n => n + 1) }
}
