// Company spaces (/co/<slug>): shapes returned by the company RPCs in
// supabase/migrations/20261211120000_company_spaces.sql, plus the pure
// helpers the company pages use.

export interface OrgDepartment {
  id: string
  name: string
}

export type OrgRole = 'member' | 'admin' | 'owner'

export interface OrgOverview {
  slug: string
  name: string
  tagline: string | null
  logo_url: string | null
  accent_color: string | null
  goal_per_member: number
  season_year: number
  my_role: OrgRole | null
  my_department_id: string | null
  member_count: number
  active_count: number
  total_pushups: number
  departments: OrgDepartment[]
}

export interface OrgEngagementReport {
  season_year: number
  season_goal: number
  members: number
  members_logged: number
  finishers: number
  active_last_7_days: number
  total_pushups: number
  avg_per_active_member: number
  avg_days_logged: number
  joined_by_week: { week: string; joined: number }[]
  daily: { day: string; active_members: number; pushups: number }[]
  departments: { name: string; members: number; members_logged: number; total_pushups: number }[]
}

export interface OrgLeaderboardRow {
  user_id: string
  display_name: string | null
  state_code: string | null
  department: string | null
  total_pushups: number
  current_streak: number
  best_day: number
  days_logged: number
  company_rank: number
}

export interface OrgDepartmentRow {
  department_id: string
  department: string
  members: number
  active_members: number
  total_pushups: number
  avg_per_member: number
}

export function isOrgAdmin(role: OrgRole | null | undefined) {
  return role === 'admin' || role === 'owner'
}

// The company goal grows with the team: every member brings their own 1,776.
export function companyGoal(memberCount: number, goalPerMember: number) {
  return Math.max(0, memberCount) * Math.max(0, goalPerMember)
}

export function percentOf(part: number, whole: number) {
  if (whole <= 0) return 0
  return Math.min(100, Math.round((part / whole) * 1000) / 10)
}

// Only a plain #RRGGBB from the database is ever put into a style attribute.
export function safeAccentColor(color: string | null | undefined, fallback = '#C9232D') {
  return color && /^#[0-9A-Fa-f]{6}$/.test(color) ? color : fallback
}

function csvCell(value: string | number) {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function csvRows(rows: (string | number)[][]) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\n')
}

// The employer export: aggregates only, never a row per person.
export function engagementReportCsv(companyName: string, report: OrgEngagementReport) {
  const summary = csvRows([
    ['Company', companyName],
    ['Season', report.season_year],
    ['Members', report.members],
    ['Members who logged', report.members_logged],
    ['Participation %', percentOf(report.members_logged, report.members)],
    ['Active in last 7 days', report.active_last_7_days],
    ['Finishers', report.finishers],
    ['Total push-ups', report.total_pushups],
    ['Average push-ups per active member', report.avg_per_active_member],
    ['Average days logged per active member', report.avg_days_logged],
  ])
  const departments = csvRows([
    ['Department', 'Members', 'Members who logged', 'Total push-ups'],
    ...report.departments.map((d) => [d.name, d.members, d.members_logged, d.total_pushups]),
  ])
  const daily = csvRows([
    ['Day', 'Active members', 'Push-ups'],
    ...report.daily.map((d) => [d.day, d.active_members, d.pushups]),
  ])
  return `${summary}\n\n${departments}\n\n${daily}\n`
}
