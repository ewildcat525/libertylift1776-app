// Everything the Hall of Honor shows about the season, in one read. Used by
// the server page (cached, so the Hall arrives rendered) and by the client
// as a fallback when the server could not reach the database.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { CommunityProgress, Database, LeaderboardEntry, Views } from '@/lib/supabase'

export type StateRow = Views<'state_leaderboard'>
export type FinalPushRow = Views<'final_push_board'>
export type FinisherRow = Pick<LeaderboardEntry, 'id' | 'display_name' | 'state_code' | 'total_pushups'>

export interface HallData {
  progress: CommunityProgress | null
  participants: number | null
  podium: LeaderboardEntry[]
  streakChamps: LeaderboardEntry[]
  dayChamps: LeaderboardEntry[]
  recruitChamps: LeaderboardEntry[]
  finalPushChamps: FinalPushRow[]
  states: StateRow[]
  finishers: FinisherRow[]
  finisherCount: number
  pledged: { total: number; pledgers: number } | null
}

// Everyone tied for the top value of `key`; nobody when the best is zero.
export function topTied<K extends keyof LeaderboardEntry>(rows: LeaderboardEntry[], key: K) {
  if (rows.length === 0) return []
  const best = rows[0][key] ?? 0
  if (!best) return []
  return rows.filter((r) => (r[key] ?? 0) === best)
}

// strict: throw if any read failed, for the server, which has a fallback.
// The client shows whatever sections did load, as it always has.
export async function loadHallData(
  supabase: SupabaseClient<Database>,
  goal: number,
  year: number,
  { strict = true }: { strict?: boolean } = {},
): Promise<HallData> {
  const topBy = (column: 'total_pushups' | 'longest_streak' | 'best_day' | 'recruits', limit: number) =>
    supabase.from('season_leaderboard').select('*').eq('season_year',year).order(column, { ascending: false }).limit(limit)

  const [
    progress,
    podium,
    streak,
    day,
    recruits,
    finalPush,
    states,
    finishers,
    pledges,
  ] = await Promise.all([
    supabase.rpc('season_summary', {p_year:year}),
    topBy('total_pushups', 3),
    topBy('longest_streak', 5),
    topBy('best_day', 5),
    topBy('recruits', 5),
    supabase.from('season_final_push_board').select('*').eq('season_year',year).order('final_push_rank', { ascending: true }).limit(5),
    supabase.from('season_state_leaderboard').select('*').eq('season_year',year).order('state_rank', { ascending: true }).limit(51),
    supabase
      .from('season_leaderboard')
      .select('id, display_name, state_code, total_pushups', { count: 'exact' }).eq('season_year',year)
      .gte('total_pushups', goal)
      .order('total_pushups', { ascending: false })
      .limit(100),
    supabase.from('season_pledge_leaderboard').select('pledged_amount').eq('season_year',year),
  ])

  const failed = [progress, podium, streak, day, recruits, finalPush, states, finishers, pledges]
    .find((result) => result.error)
  if (failed) {
    if (strict) throw failed.error
    console.error('Hall of Honor read failed:', failed.error)
  }

  return {
    progress: progress.data ?? null,
    participants: progress.data?.participants ?? null,
    podium: podium.data || [],
    streakChamps: topTied(streak.data || [], 'longest_streak'),
    dayChamps: topTied(day.data || [], 'best_day'),
    recruitChamps: topTied(recruits.data || [], 'recruits'),
    finalPushChamps: (finalPush.data || []).filter((r) => r.final_push_rank === 1),
    states: states.data || [],
    finishers: finishers.data || [],
    finisherCount: finishers.count ?? (finishers.data?.length || 0),
    pledged: pledges.data
      ? {
          total: pledges.data.reduce((sum, row) => sum + (row.pledged_amount || 0), 0),
          pledgers: pledges.data.length,
        }
      : null,
  }
}
