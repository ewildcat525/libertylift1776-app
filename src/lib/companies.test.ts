import { describe, expect, it } from 'vitest'
import {
  companyGoal,
  engagementReportCsv,
  isOrgAdmin,
  percentOf,
  safeAccentColor,
  type OrgEngagementReport,
} from './companies'

const report: OrgEngagementReport = {
  season_year: 2027,
  season_goal: 1776,
  members: 4,
  members_logged: 3,
  finishers: 1,
  active_last_7_days: 2,
  total_pushups: 2500,
  avg_per_active_member: 833.3,
  avg_days_logged: 9.5,
  joined_by_week: [{ week: '2027-06-07', joined: 4 }],
  daily: [{ day: '2027-07-01', active_members: 3, pushups: 210 }],
  departments: [
    { name: 'Sales, East', members: 2, members_logged: 2, total_pushups: 2000 },
    { name: 'No department', members: 2, members_logged: 1, total_pushups: 500 },
  ],
}

describe('company helpers', () => {
  it('scales the company goal with members', () => {
    expect(companyGoal(750, 1776)).toBe(1_332_000)
    expect(companyGoal(-1, 1776)).toBe(0)
  })

  it('caps and rounds percentages', () => {
    expect(percentOf(1, 3)).toBe(33.3)
    expect(percentOf(5, 4)).toBe(100)
    expect(percentOf(1, 0)).toBe(0)
  })

  it('only lets a plain hex color into styles', () => {
    expect(safeAccentColor('#0055AA')).toBe('#0055AA')
    expect(safeAccentColor('red; background:url(x)')).toBe('#C9232D')
    expect(safeAccentColor(null, '#000000')).toBe('#000000')
  })

  it('treats owners and admins as admins', () => {
    expect(isOrgAdmin('owner')).toBe(true)
    expect(isOrgAdmin('admin')).toBe(true)
    expect(isOrgAdmin('member')).toBe(false)
    expect(isOrgAdmin(null)).toBe(false)
  })
})

describe('engagementReportCsv', () => {
  const csv = engagementReportCsv('Acme', report)

  it('exports aggregates with participation', () => {
    expect(csv).toContain('Members who logged,3')
    expect(csv).toContain('Participation %,75')
    expect(csv).toContain('2027-07-01,3,210')
  })

  it('quotes cells that contain commas', () => {
    expect(csv).toContain('"Sales, East",2,2,2000')
  })

  it('never includes a per-person column', () => {
    expect(csv).not.toMatch(/handle|display_name|email/i)
  })
})
