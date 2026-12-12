// The sealed 2026 record: the one place its numbers live. Checked against
// production on 2026-12-12. Reps count for a state (counted_pushups_total in
// Postgres), so the four patriots who never picked one are not in the total.
export const RECORD_2026 = {
  enlisted: 219,
  pushups: 357_879,
  states: 24,
  finishers: 95,
  wwpDollars: 1_104,
  topStates: [
    { name: 'Georgia', loggers: 44, reps: 91_939 },
    { name: 'North Carolina', loggers: 42, reps: 79_537 },
    { name: 'Maryland', loggers: 23, reps: 55_482 },
  ],
} as const

export const fmt = (n: number) => n.toLocaleString('en-US')

export const RECORD_2026_LINE =
  `${RECORD_2026.enlisted} patriots. ${fmt(RECORD_2026.pushups)} push-ups.`

export const RECORD_2026_AVERAGE = Math.round(RECORD_2026.pushups / RECORD_2026.enlisted)
