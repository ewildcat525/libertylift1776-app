// Manual, protected send for the one-time Jan 1, 2027 "signups are open"
// emails. A request without the exact confirmation phrase is always a dry run
// that reports counts and configuration status.
//
//   POST /api/email/launch-2027?audience=returning   (2026 participants)
//   POST /api/email/launch-2027?audience=interest    (2027 interest list, not in 2026)
//   body: {"confirm": "SEND_LAUNCH_2027_RETURNING" | "SEND_LAUNCH_2027_INTEREST"}
//
// Returning recipients are recorded in email_campaign_sends, so a re-run only
// mails people who have not been mailed yet (Resend's free plan stops at 100 a
// day; run it again the next day and it picks up where it stopped). Interest
// rows have no profile to key that ledger on, so that audience relies on the
// idempotency key: an identical re-run within 24 hours is a no-op at Resend,
// but it should be sent once and not again.
import { NextRequest, NextResponse } from 'next/server'
import { authorizeEmail } from '@/lib/email-authorization'
import { createAdminClient } from '@/lib/supabase-admin'
import { sendEmailBatch } from '@/lib/email'
import { buildLaunch2027Email, type Launch2027Audience } from '@/lib/launch-2027-email'
import { SIGNUP_START } from '@/lib/preseason'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Public signup opened early. The announcement remains manual and January-only at the earliest.
const SEND_AFTER = Math.max(SIGNUP_START, Date.parse('2027-01-01T05:00:00Z'))
const CAMPAIGN = 'signup-open-2027'
const PREVIOUS_SEASON = 2026
const NEXT_SEASON = 2027
const MAX_RECIPIENTS = 2000

const CONFIRM: Record<Launch2027Audience, string> = {
  returning: 'SEND_LAUNCH_2027_RETURNING',
  interest: 'SEND_LAUNCH_2027_INTEREST',
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>

interface ReturningRecipient {
  id: string
  email: string
  display_name: string | null
  total_pushups: number
}

async function loadReturning(supabase: Admin) {
  const { data: stats, error: statsError } = await supabase
    .from('season_user_stats')
    .select('user_id, total_pushups')
    .eq('season_year', PREVIOUS_SEASON)
    .gt('total_pushups', 0)
    .order('user_id')
    .limit(MAX_RECIPIENTS)
  if (statsError) throw statsError

  const totals = new Map<string, number>(
    (stats || []).map((row) => [row.user_id as string, row.total_pushups as number])
  )
  if (totals.size === 0) return []

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, display_name')
    .in('id', Array.from(totals.keys()))
    .eq('email_opt_out', false)
    .not('email', 'is', null)
    .order('id')
  if (profileError) throw profileError

  return (profiles || []).map(
    (row): ReturningRecipient => ({
      id: row.id as string,
      email: row.email as string,
      display_name: row.display_name as string | null,
      total_pushups: totals.get(row.id as string) ?? 0,
    })
  )
}

async function loadInterest(supabase: Admin, returningEmails: Set<string>) {
  const { data, error } = await supabase
    .from('season_interests')
    .select('id, email')
    .eq('season_year', NEXT_SEASON)
    .order('created_at')
    .limit(MAX_RECIPIENTS)
  if (error) throw error

  // Anyone who was in 2026 gets the returning email instead.
  return (data || [])
    .map((row) => ({ id: row.id as string, email: (row.email as string).toLowerCase() }))
    .filter((row) => !returningEmails.has(row.email))
}

export async function POST(request: NextRequest) {
  if (!authorizeEmail(request, 'launch-2027')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const audience = request.nextUrl.searchParams.get('audience')
  if (audience !== 'returning' && audience !== 'interest') {
    return NextResponse.json(
      { error: 'Pass ?audience=returning or ?audience=interest' },
      { status: 400 }
    )
  }

  const supabase = createAdminClient()
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase admin client is not configured' }, { status: 503 })
  }

  let returning: ReturningRecipient[]
  let interest: { id: string; email: string }[]
  let sentAlready: Set<string>
  try {
    returning = await loadReturning(supabase)
    interest = await loadInterest(
      supabase,
      new Set(returning.map((row) => row.email.toLowerCase()))
    )
    const { data: ledger, error: ledgerError } = await supabase
      .from('email_campaign_sends')
      .select('user_id')
      .eq('campaign', CAMPAIGN)
    if (ledgerError) throw ledgerError
    sentAlready = new Set((ledger || []).map((row) => row.user_id as string))
  } catch (error) {
    console.error('Launch 2027 recipient query failed:', error)
    return NextResponse.json({ error: 'Could not load campaign recipients' }, { status: 500 })
  }

  const eligibleReturning = returning.filter((row) => !sentAlready.has(row.id))
  const eligibleCount = audience === 'returning' ? eligibleReturning.length : interest.length

  const deliveryConfigured = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
  const unsubscribeConfigured = Boolean(process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET)
  const body = (await request.json().catch(() => ({}))) as { confirm?: string }
  if (body.confirm !== CONFIRM[audience]) {
    return NextResponse.json({
      ok: true,
      dryRun: true,
      deliveryConfigured,
      unsubscribeConfigured,
      audience,
      eligibleRecipients: eligibleCount,
      returningTotal: returning.length,
      returningAlreadyEmailed: sentAlready.size,
      interestNotIn2026: interest.length,
      signupsOpenAt: new Date(SIGNUP_START).toISOString(),
      earliestSendAt: new Date(SEND_AFTER).toISOString(),
      confirmationRequired: CONFIRM[audience],
    })
  }

  // The email says signups are open. Never send it before they are.
  if (Date.now() < SEND_AFTER) {
    return NextResponse.json(
      {
        error: 'The January announcement window has not opened.',
        earliestSendAt: new Date(SEND_AFTER).toISOString(),
        signupsOpenAt: new Date(SIGNUP_START).toISOString(),
      },
      { status: 409 }
    )
  }

  if (!deliveryConfigured || !unsubscribeConfigured) {
    return NextResponse.json({ error: 'Email delivery is not configured' }, { status: 503 })
  }

  const tags = [{ name: 'campaign', value: `${CAMPAIGN}-${audience}` }]
  const messages =
    audience === 'returning'
      ? eligibleReturning.map((row) => ({
          key: row.id,
          to: row.email,
          tags,
          ...buildLaunch2027Email({
            audience: 'returning',
            profileId: row.id,
            displayName: row.display_name,
            totalPushups: row.total_pushups,
          }),
        }))
      : interest.map((row) => ({
          key: row.id,
          to: row.email,
          tags,
          ...buildLaunch2027Email({ audience: 'interest', interestId: row.id }),
        }))

  const { sentKeys, failedKeys } = await sendEmailBatch(messages, {
    idempotencyKeyPrefix: `${CAMPAIGN}-${audience}`,
  })

  if (audience === 'returning' && sentKeys.length > 0) {
    const { error: ledgerWriteError } = await supabase
      .from('email_campaign_sends')
      .upsert(
        sentKeys.map((userId) => ({ campaign: CAMPAIGN, user_id: userId })),
        { onConflict: 'campaign,user_id', ignoreDuplicates: true }
      )
    if (ledgerWriteError) {
      console.error('Launch 2027 ledger write failed:', ledgerWriteError)
      return NextResponse.json(
        {
          error: 'Emails were accepted but delivery markers could not be saved',
          sent: sentKeys.length,
          retrySafeWithin24HoursIfPayloadIsUnchanged: true,
        },
        { status: 500 }
      )
    }
  }

  if (failedKeys.length > 0) {
    return NextResponse.json(
      {
        error: 'Resend did not accept every email',
        audience,
        eligibleRecipients: eligibleCount,
        sent: sentKeys.length,
        failed: failedKeys.length,
        retrySafe: audience === 'returning',
      },
      { status: 502 }
    )
  }

  return NextResponse.json({
    ok: true,
    dryRun: false,
    audience,
    eligibleRecipients: eligibleCount,
    sent: sentKeys.length,
  })
}
