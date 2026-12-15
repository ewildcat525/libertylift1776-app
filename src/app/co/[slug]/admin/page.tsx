'use client'
import { seasonForLogging } from '@/lib/seasons'
import SeasonPage, { useSelectedSeason, YearMenu } from '@/components/SeasonPage'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import Navigation from '@/components/Navigation'
import { createClient } from '@/lib/supabase'
import { canUseCompanySpaces } from '@/lib/flags'
import {
  engagementReportCsv,
  isOrgAdmin,
  percentOf,
  type OrgEngagementReport,
  type OrgOverview,
} from '@/lib/companies'

// The employer's view: engagement in aggregate, plus the department list.
// It never shows or exports a row per person.
export default function CompanyAdminPage() {
  return <SeasonPage purpose="personal"><Content /></SeasonPage>
}

function Content() {
  const season = useSelectedSeason()
  const params = useParams()
  const router = useRouter()
  const slug = String(params.slug ?? '').toLowerCase()
  const supabase = useMemo(() => createClient(), [])

  const [overview, setOverview] = useState<OrgOverview | null>(null)
  const [report, setReport] = useState<OrgEngagementReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [newDepartment, setNewDepartment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [overviewResult, reportResult] = await Promise.all([
      supabase.rpc('get_org_overview', { p_slug: slug, p_season_year: season.year }),
      supabase.rpc('get_org_engagement_report', { p_slug: slug, p_season_year: season.year }),
    ])

    if (overviewResult.error || !overviewResult.data || !isOrgAdmin(overviewResult.data.my_role) || reportResult.error) {
      setDenied(true)
      return
    }

    setOverview(overviewResult.data)
    setReport(reportResult.data)
  }, [slug, supabase, season])

  useEffect(() => {
    if (!canUseCompanySpaces()) {
      setLoading(false)
      return
    }

    const start = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent(`/co/${slug}/admin`)}`)
        return
      }
      await load()
      setLoading(false)
    }

    void start()
  }, [load, router, slug, supabase])

  const addDepartment = async (event: React.FormEvent) => {
    event.preventDefault()
    const name = newDepartment.trim()
    if (!name) return
    setBusy(true)
    setError(null)
    const { error: addError } = await supabase.rpc('add_org_department', { p_slug: slug, p_name: name })
    if (addError) {
      setError(addError.message.includes('duplicate') ? 'That department already exists.' : 'Could not add that department.')
    } else {
      setNewDepartment('')
      await load()
    }
    setBusy(false)
  }

  const removeDepartment = async (departmentId: string) => {
    setBusy(true)
    setError(null)
    const { error: removeError } = await supabase.rpc('remove_org_department', {
      p_slug: slug,
      p_department_id: departmentId,
    })
    if (removeError) {
      setError('Could not remove that department.')
    } else {
      await load()
    }
    setBusy(false)
  }

  const downloadCsv = () => {
    if (!overview || !report) return
    const blob = new Blob([engagementReportCsv(overview.name, report)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${overview.slug}-liberty-lift-${report.season_year}-engagement.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (!canUseCompanySpaces()) {
    return <Shell><p className="text-white/60">Company boards are not open yet.</p></Shell>
  }

  if (loading) {
    return <Shell><p className="text-white/50 text-center py-12">Loading the company report...</p></Shell>
  }

  if (denied || !overview || !report) {
    return (
      <Shell>
        <div className="card p-8 text-center">
          <h1 className="app-title text-4xl mb-3">Company admins only</h1>
          <p className="text-white/60">This report is for the people running the challenge at your company.</p>
          <Link href={`/co/${slug}`} className="btn-gold inline-block mt-6 text-sm py-2">
            Back to the company board
          </Link>
        </div>
      </Shell>
    )
  }

  const participation = percentOf(report.members_logged, report.members)
  const recentDays = report.daily.slice(-14).reverse()

  return (
    <Shell>
      <Link href={`/co/${overview.slug}?year=${season.year}`} className="inline-flex items-center gap-2 text-white/60 hover:text-white mb-6">
        ← {overview.name} board
      </Link>

      <div className="card p-6 sm:p-8 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="app-eyebrow mb-2">Company report · {report.season_year}</div>
            <h1 className="app-title text-5xl">{overview.name} engagement</h1>
            <p className="text-white/55 mt-2 max-w-2xl">
              Selected season totals for the current roster. Liberty Lift never shares who logged what, when, or anyone&apos;s email address.
            </p>
          </div>
          <button type="button" onClick={downloadCsv} className="btn-gold text-sm py-2">
            Download CSV
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 text-center">
          <Stat label="Members" value={report.members.toLocaleString()} />
          <Stat label="Participation" value={`${participation}%`} hint={`${report.members_logged} logged reps`} />
          <Stat label="Active last 7 days" value={report.active_last_7_days.toLocaleString()} />
          <Stat label="Finishers" value={report.finishers.toLocaleString()} hint={`reached ${report.season_goal.toLocaleString()}`} />
          <Stat label="Push-ups" value={Number(report.total_pushups).toLocaleString()} />
          <Stat label="Avg per active member" value={Number(report.avg_per_active_member).toLocaleString()} />
          <Stat label="Avg days logged" value={Number(report.avg_days_logged).toLocaleString()} />
          <Stat label="Departments" value={overview.departments.length.toLocaleString()} />
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-2 mb-8">
        <div className="card overflow-x-auto">
          <h2 className="font-bebas text-2xl text-liberty-red p-4 pb-0">By department</h2>
          <table className="w-full text-sm">
            <thead className="text-white/50 text-left">
              <tr>
                <th className="p-3">Department</th>
                <th className="p-3 text-right">Members</th>
                <th className="p-3 text-right">Logging</th>
                <th className="p-3 text-right">Push-ups</th>
              </tr>
            </thead>
            <tbody>
              {report.departments.map((row) => (
                <tr key={row.name} className="border-t border-white/10">
                  <td className="p-3">{row.name}</td>
                  <td className="p-3 text-right">{row.members}</td>
                  <td className="p-3 text-right">{row.members_logged}</td>
                  <td className="p-3 text-right">{Number(row.total_pushups).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card overflow-x-auto">
          <h2 className="font-bebas text-2xl text-liberty-red p-4 pb-0">Last 14 days</h2>
          {recentDays.length === 0 ? (
            <p className="p-4 text-white/50 text-sm">No reps logged yet this season.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-white/50 text-left">
                <tr>
                  <th className="p-3">Day</th>
                  <th className="p-3 text-right">Active members</th>
                  <th className="p-3 text-right">Push-ups</th>
                </tr>
              </thead>
              <tbody>
                {recentDays.map((row) => (
                  <tr key={row.day} className="border-t border-white/10">
                    <td className="p-3">{row.day}</td>
                    <td className="p-3 text-right">{row.active_members}</td>
                    <td className="p-3 text-right">{Number(row.pushups).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {season.year === seasonForLogging().year && <div className="card p-6">
        <h2 className="font-bebas text-2xl text-liberty-red mb-2">Departments</h2>
        <p className="text-white/55 text-sm mb-4">
          Optional. Members pick their own department on the company board, which powers the department battle.
        </p>
        <ul className="flex flex-wrap gap-2 mb-4">
          {overview.departments.map((department) => (
            <li key={department.id} className="flex items-center gap-2 bg-white/[0.04] border border-white/15 px-3 py-1 text-sm">
              {department.name}
              <button
                type="button"
                disabled={busy}
                onClick={() => void removeDepartment(department.id)}
                className="text-white/40 hover:text-white"
                aria-label={`Remove ${department.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <form onSubmit={addDepartment} className="flex flex-wrap gap-3">
          <label htmlFor="new-department" className="sr-only">New department</label>
          <input
            id="new-department"
            className="input max-w-xs"
            value={newDepartment}
            maxLength={60}
            onChange={(event) => setNewDepartment(event.target.value)}
            placeholder="e.g. Engineering"
          />
          <button type="submit" disabled={busy || !newDepartment.trim()} className="btn-gold text-sm py-2 disabled:opacity-50">
            Add department
          </button>
        </form>
        {error && <p className="text-sm text-red-300 mt-3" role="alert">{error}</p>}
      </div>}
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

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-white/[0.04] border border-white/10 p-3">
      <div className="text-2xl font-extrabold">{value}</div>
      <div className="text-xs uppercase tracking-[0.12em] text-white/50">{label}</div>
      {hint && <div className="text-xs text-white/40 mt-1">{hint}</div>}
    </div>
  )
}
