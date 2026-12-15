'use client'
import { seasonForLogging } from '@/lib/seasons'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import Navigation from '@/components/Navigation'
import { createClient, US_STATES } from '@/lib/supabase'
import { canUseCompanySpaces } from '@/lib/flags'
import {
  companyGoal,
  isOrgAdmin,
  percentOf,
  safeAccentColor,
  type OrgDepartmentRow,
  type OrgLeaderboardRow,
  type OrgOverview,
} from '@/lib/companies'

type Tab = 'people' | 'departments'

// A company's members-only board. Members appear by public handle only, the
// same handle they use on the national and state boards.
export default function CompanyPage() {
  return <SeasonPage purpose="personal"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const params = useParams()
  const router = useRouter()
  const slug = String(params.slug ?? '').toLowerCase()
  const supabase = useMemo(() => createClient(), [])

  const [userId, setUserId] = useState<string | null>(null)
  const [overview, setOverview] = useState<OrgOverview | null>(null)
  const [people, setPeople] = useState<OrgLeaderboardRow[]>([])
  const [departments, setDepartments] = useState<OrgDepartmentRow[]>([])
  const [tab, setTab] = useState<Tab>('people')
  const [loading, setLoading] = useState(true)
  const [notMember, setNotMember] = useState(false)
  const [savingDepartment, setSavingDepartment] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [overviewResult, peopleResult, departmentResult] = await Promise.all([
      supabase.rpc('get_org_overview', { p_slug: slug, p_season_year: season.year }),
      supabase.rpc('get_org_leaderboard', { p_slug: slug, p_season_year: season.year }),
      supabase.rpc('get_org_department_board', { p_slug: slug, p_season_year: season.year }),
    ])

    if (overviewResult.error || !overviewResult.data) {
      setNotMember(true)
      return
    }

    setOverview(overviewResult.data)
    setPeople(peopleResult.data ?? [])
    setDepartments(departmentResult.data ?? [])
  }, [slug, supabase, season])

  useEffect(() => {
    if (!canUseCompanySpaces()) {
      setLoading(false)
      return
    }

    const start = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent(`/co/${slug}`)}`)
        return
      }
      setUserId(user.id)

      // First visit after signing in with a work account: join by domain.
      await supabase.rpc('claim_org_memberships')
      await load()
      setLoading(false)
    }

    void start()
  }, [load, router, slug, supabase])

  const chooseDepartment = async (departmentId: string) => {
    setSavingDepartment(true)
    setError(null)
    const { error: saveError } = await supabase.rpc('set_my_org_department', {
      p_slug: slug,
      p_department_id: departmentId || null,
    })
    if (saveError) {
      setError('Could not save your department. Please try again.')
    } else {
      await load()
    }
    setSavingDepartment(false)
  }

  if (!canUseCompanySpaces()) {
    return (
      <Shell>
        <p className="text-white/60">Company boards are not open yet.</p>
      </Shell>
    )
  }

  if (loading) {
    return (
      <Shell>
        <p className="text-white/50 text-center py-12">Loading your company board...</p>
      </Shell>
    )
  }

  if (notMember || !overview) {
    return (
      <Shell>
        <div className="card p-8 text-center">
          <div className="app-eyebrow justify-center mb-3">Members only</div>
          <h1 className="app-title text-4xl mb-3">This company board is private</h1>
          <p className="text-white/60 max-w-xl mx-auto">
            Company boards are open to people who sign in with their work account or work email.
            If you joined with a personal email, sign out and sign back in with your work one.
          </p>
          <Link href="/dashboard" className="btn-gold inline-block mt-6 text-sm py-2">
            Back to my dashboard
          </Link>
        </div>
      </Shell>
    )
  }

  const accent = safeAccentColor(overview.accent_color)
  const goal = companyGoal(overview.member_count, overview.goal_per_member)
  const goalPercent = percentOf(overview.total_pushups, goal)
  const hasDepartments = overview.departments.length > 0

  return (
    <Shell>
      <div className="card p-6 sm:p-8 mb-8" style={{ borderTop: `4px solid ${accent}` }}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {overview.logo_url && (
            // Company logos come from an admin-set https URL; next/image would
            // need every company's host allowlisted up front.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={overview.logo_url}
              alt={`${overview.name} logo`}
              className="h-14 w-auto max-w-[180px] object-contain"
            />
          )}
          <div className="flex-1">
            <div className="app-eyebrow mb-2">{overview.name} × Liberty Lift 1776</div>
            <h1 className="app-title text-5xl sm:text-6xl">{overview.name} board</h1>
            {overview.tagline && <p className="text-white/65 mt-2">{overview.tagline}</p>}
          </div>
          {isOrgAdmin(overview.my_role) && (
            <Link href={`/co/${overview.slug}/admin?year=${season.year}`} className="btn-gold text-sm py-2 self-start">
              Company report
            </Link>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 mt-6 text-center">
          <Stat label="Current members" value={overview.member_count} />
          <Stat label="Logging reps" value={overview.active_count} />
          <Stat label="Push-ups" value={overview.total_pushups} />
        </div>

        <div className="mt-6">
          <div className="flex justify-between text-sm text-white/60 mb-2">
            <span>Company goal: {goal.toLocaleString()} ({overview.goal_per_member.toLocaleString()} per member)</span>
            <span>{goalPercent}%</span>
          </div>
          <div
            className="h-3 bg-white/10 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={goalPercent}
            aria-label="Company goal progress"
          >
            <div className="h-full" style={{ width: `${goalPercent}%`, background: accent }} />
          </div>
        </div>

        {season.year === seasonForLogging().year && hasDepartments && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <label htmlFor="my-department" className="text-sm text-white/60">
              My department
            </label>
            <select
              id="my-department"
              className="input max-w-xs"
              value={overview.my_department_id ?? ''}
              disabled={savingDepartment}
              onChange={(event) => void chooseDepartment(event.target.value)}
            >
              <option value="">Not set</option>
              {overview.departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
            {error && <span className="text-sm text-red-300" role="alert">{error}</span>}
          </div>
        )}
      </div>

      {hasDepartments && (
        <div className="flex gap-2 mb-4" role="tablist">
          <TabButton active={tab === 'people'} onClick={() => setTab('people')}>
            Leaderboard
          </TabButton>
          <TabButton active={tab === 'departments'} onClick={() => setTab('departments')}>
            Department battle
          </TabButton>
        </div>
      )}

      {tab === 'people' || !hasDepartments ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-white/50 text-left">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Handle</th>
                <th className="p-3 hidden sm:table-cell">State</th>
                {hasDepartments && <th className="p-3 hidden sm:table-cell">Department</th>}
                <th className="p-3 text-right">Push-ups</th>
                <th className="p-3 text-right hidden sm:table-cell">Streak</th>
              </tr>
            </thead>
            <tbody>
              {people.map((row) => (
                <tr
                  key={row.user_id}
                  className={`border-t border-white/10 ${row.user_id === userId ? 'bg-white/[0.06]' : ''}`}
                >
                  <td className="p-3 text-white/50">{row.company_rank}</td>
                  <td className="p-3 font-bold">
                    {row.display_name ? (
                      <Link href={`/p/${encodeURIComponent(row.display_name)}?year=${season.year}`} className="hover:underline">
                        {row.display_name}
                      </Link>
                    ) : (
                      'New lifter'
                    )}
                  </td>
                  <td className="p-3 hidden sm:table-cell text-white/60">
                    {row.state_code ? US_STATES[row.state_code] ?? row.state_code : ''}
                  </td>
                  {hasDepartments && (
                    <td className="p-3 hidden sm:table-cell text-white/60">{row.department ?? ''}</td>
                  )}
                  <td className="p-3 text-right font-bold">{row.total_pushups.toLocaleString()}</td>
                  <td className="p-3 text-right hidden sm:table-cell text-white/60">{row.current_streak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-white/50 text-left">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Department</th>
                <th className="p-3 text-right">Per member</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-right hidden sm:table-cell">Logging</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((row, index) => (
                <tr key={row.department_id} className="border-t border-white/10">
                  <td className="p-3 text-white/50">{index + 1}</td>
                  <td className="p-3 font-bold">{row.department}</td>
                  <td className="p-3 text-right font-bold">{Number(row.avg_per_member).toLocaleString()}</td>
                  <td className="p-3 text-right">{Number(row.total_pushups).toLocaleString()}</td>
                  <td className="p-3 text-right hidden sm:table-cell text-white/60">
                    {row.active_members} of {row.members}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="p-3 text-xs text-white/40">
            Ranked by push-ups per member, so small teams can beat big ones.
          </p>
        </div>
      )}

      <p className="text-xs text-white/40 mt-6">
        Only members of this company can see this page. Everyone still counts on the national and state boards under their public handle.
      </p>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navigation />
      <div className="min-h-screen pt-24 pb-12 px-4 app-surface">
        <div className="max-w-5xl mx-auto"><YearMenu purpose="personal" />{children}</div>
      </div>
    </>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white/[0.04] border border-white/10 p-3">
      <div className="text-2xl font-extrabold">{value.toLocaleString()}</div>
      <div className="text-xs uppercase tracking-[0.12em] text-white/50">{label}</div>
    </div>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`px-4 py-2 text-sm font-bold border ${
        active ? 'border-white/40 bg-white/10 text-white' : 'border-white/10 text-white/60 hover:text-white'
      }`}
    >
      {children}
    </button>
  )
}
