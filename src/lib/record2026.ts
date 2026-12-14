// The sealed 2026 record: the one place its numbers live. Checked against
// production on 2026-12-12. Reps count for a state (counted_pushups_total in
// Postgres), so the four patriots who never picked one are not in the total.

// Final state standings. season_state_leaderboard counts athletes with at
// least one rep. Enlistment also includes those who never logged.
export const standings = [
  { name: 'Georgia', athletes: 44, reps: 91939 },
  { name: 'North Carolina', athletes: 42, reps: 79537 },
  { name: 'Maryland', athletes: 23, reps: 55482 },
  { name: 'South Dakota', athletes: 9, reps: 36877 },
  { name: 'Virginia', athletes: 11, reps: 25210 },
  { name: 'Minnesota', athletes: 10, reps: 13497 },
  { name: 'South Carolina', athletes: 3, reps: 12951 },
  { name: 'Ohio', athletes: 4, reps: 8181 },
  { name: 'West Virginia', athletes: 3, reps: 7294 },
  { name: 'Florida', athletes: 4, reps: 5614 },
  { name: 'Washington', athletes: 2, reps: 3552 },
  { name: 'New Jersey', athletes: 2, reps: 3085 },
  { name: 'Alabama', athletes: 2, reps: 2276 },
  { name: 'Colorado', athletes: 1, reps: 2067 },
  { name: 'California', athletes: 1, reps: 2026 },
  { name: 'Oklahoma', athletes: 2, reps: 1994 },
  { name: 'Illinois', athletes: 1, reps: 1912 },
  { name: 'New Mexico', athletes: 1, reps: 1785 },
  { name: 'New York', athletes: 1, reps: 1760 },
  { name: 'Arizona', athletes: 1, reps: 350 },
  { name: 'Nevada', athletes: 1, reps: 200 },
  { name: 'Wisconsin', athletes: 1, reps: 140 },
  { name: 'Texas', athletes: 1, reps: 130 },
  { name: 'Pennsylvania', athletes: 1, reps: 20 },
]

// public_user_daily_pushups for July 1–31, restricted to the same
// state-affiliated participants as get_community_progress.
export const daily = [
  8706, 9694, 8530, 10401, 8267, 13086, 13197, 11200, 13787, 15423,
  14934, 10637, 15162, 11134, 10573, 11646, 9462, 9344, 8324, 9857,
  11509, 10002, 10037, 10946, 13213, 8346, 12059, 10066, 9107, 9097, 30133,
]

export const RECORD_2026 = {
  enlisted: 219,
  pushups: standings.reduce((sum, state) => sum + state.reps, 0),
  states: standings.length,
  finishers: 95,
  wwpDollars: 1_318,
} as const

export const fmt = (n: number) => n.toLocaleString('en-US')

export const RECORD_2026_LINE =
  `${RECORD_2026.enlisted} patriots. ${fmt(RECORD_2026.pushups)} push-ups.`

export const RECORD_2026_AVERAGE = Math.round(RECORD_2026.pushups / RECORD_2026.enlisted)
