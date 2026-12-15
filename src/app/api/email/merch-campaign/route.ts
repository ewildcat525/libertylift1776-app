// Manual, protected campaign endpoint for the one-time 2026 merch sends.
// A request without the exact confirmation phrase is always a dry run.
//
// Audience is finishers only, always: the shirt is unlocked by logging all
// 1,776 push-ups, so the campaign never widens past people who did.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import {
  buildMerchCampaignEmail,
  scheduleEmailBatch,
  sendEmailBatch,
  type MerchCampaignVariant,
} from '@/lib/email'
import { CHALLENGE_TOTAL } from '@/lib/dates'
import { merchConfig, ordersOpen } from '@/lib/merch'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Each touch is its own campaign key so the ledger keeps them apart and a
// second send needs no migration — only a different `campaign` parameter.
const CAMPAIGNS: Record<
  string,
  { confirm: string; variant: MerchCampaignVariant; scheduledAt?: string }
> = {
  'merch-final-call-2026': { confirm: 'SEND_MERCH_FINAL_CALL_2026', variant: 'final-call' },
  'merch-last-hours-2026': { confirm: 'SEND_MERCH_LAST_HOURS_2026', variant: 'last-hours' },
  'merch-final-run-2026': {
    confirm: 'SEND_MERCH_FINAL_RUN_2026',
    variant: 'final-run',
    scheduledAt: '2026-08-11T13:30:00.000Z',
  },
}

// Vercel cron expressions are UTC. These resolve to Thursday, August 6 at
// 11:00 AM ET and Sunday, August 9 at 6:00 PM ET, respectively. Both jobs
// share this route; Vercel signs the request and includes the exact schedule
// in x-vercel-cron-schedule so the route can select the intended touch.
const SCHEDULED_CAMPAIGNS: Record<string, string> = {
  '0 15 6 8 *': 'merch-final-call-2026',
  '0 22 9 8 *': 'merch-last-hours-2026',
}
const DEFAULT_CAMPAIGN = 'merch-final-call-2026'
const MAX_RECIPIENTS = 2000

interface FinisherRow {
  id: string
  email: string | null
  display_name: string | null
  total_pushups: number | null
}

async function runCampaign(
  request: NextRequest,
  scheduledCampaignId?: string
) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const campaignId =
    scheduledCampaignId || request.nextUrl.searchParams.get('campaign') || DEFAULT_CAMPAIGN
  const campaign = CAMPAIGNS[campaignId]
  if (!campaign) {
    return NextResponse.json(
      { error: 'Unknown campaign', known: Object.keys(CAMPAIGNS) },
      { status: 400 }
    )
  }

  const supabase = createAdminClient()
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase admin client is not configured' }, { status: 503 })
  }

  // Finishers of the season on display. This used to embed user_stats through
  // the foreign key; user_stats is now a view over the season's stats, so the
  // threshold is applied there and the profiles come back by id.
  const { data: finisherStats, error: statsQueryError } = await supabase
    .from('season_user_stats')
    .select('user_id, total_pushups').eq('season_year',2026)
    .gte('total_pushups', CHALLENGE_TOTAL)
    .order('user_id')
    .limit(MAX_RECIPIENTS + 1)

  if (statsQueryError) {
    console.error('Merch campaign finisher query failed:', statsQueryError)
    return NextResponse.json({ error: 'Could not load campaign recipients' }, { status: 500 })
  }

  const finisherTotals = new Map<string, number>(
    (finisherStats || []).map((row) => [row.user_id as string, row.total_pushups as number])
  )

  const { data: finishers, error: finisherError } = finisherTotals.size
    ? await supabase
        .from('profiles')
        .select('id, email, display_name')
        .in('id', Array.from(finisherTotals.keys()))
        .eq('email_opt_out', false)
        .not('email', 'is', null)
        .order('id')
    : { data: [], error: null }

  if (finisherError) {
    console.error('Merch campaign finisher query failed:', finisherError)
    return NextResponse.json({ error: 'Could not load campaign recipients' }, { status: 500 })
  }

  const rows: FinisherRow[] = (finishers || []).map((row) => ({
    id: row.id as string,
    email: row.email as string | null,
    display_name: row.display_name as string | null,
    total_pushups: finisherTotals.get(row.id as string) ?? null,
  }))
  const truncated = finisherTotals.size > MAX_RECIPIENTS

  const { data: alreadySent, error: ledgerError } = await supabase
    .from('email_campaign_sends')
    .select('user_id')
    .eq('campaign', campaignId)

  if (ledgerError) {
    console.error('Merch campaign ledger query failed:', ledgerError)
    return NextResponse.json({ error: 'Could not load campaign recipients' }, { status: 500 })
  }

  const sentAlready = new Set((alreadySent || []).map((row) => row.user_id as string))
  const eligible = rows.slice(0, MAX_RECIPIENTS).filter((row) => !sentAlready.has(row.id))

  const body = scheduledCampaignId
    ? { confirm: campaign.confirm }
    : ((await request.json().catch(() => ({}))) as { confirm?: string })
  const open = ordersOpen()

  if (body.confirm !== campaign.confirm) {
    return NextResponse.json({
      ok: true,
      dryRun: true,
      campaign: campaignId,
      eligibleRecipients: eligible.length,
      alreadyEmailed: sentAlready.size,
      finishersFound: rows.slice(0, MAX_RECIPIENTS).length,
      truncated,
      ordersOpen: open,
      ordersCloseAt: merchConfig.finalCall.ordersCloseAt,
      confirmationRequired: campaign.confirm,
    })
  }

  // Never mail a deadline that has already passed — the copy promises a
  // window that the buy button no longer honours.
  if (!open) {
    return NextResponse.json(
      {
        error: 'Ordering has closed; refusing to send a campaign advertising a passed deadline',
        ordersCloseAt: merchConfig.finalCall.ordersCloseAt,
      },
      { status: 409 }
    )
  }

  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return NextResponse.json({ error: 'Email delivery is not configured' }, { status: 503 })
  }

  const messages = eligible.map((recipient) => ({
    key: recipient.id,
    to: recipient.email as string,
    tags: [{ name: 'campaign', value: campaignId }],
    ...buildMerchCampaignEmail({
      profileId: recipient.id,
      displayName: recipient.display_name,
      totalPushups: recipient.total_pushups,
      variant: campaign.variant,
    }),
  }))
  const { sentKeys, failedKeys, emailIds = [] } = campaign.scheduledAt
    ? await scheduleEmailBatch(messages, campaign.scheduledAt, {
        idempotencyKeyPrefix: campaignId,
      })
    : {
        ...(await sendEmailBatch(messages, { idempotencyKeyPrefix: campaignId })),
        emailIds: [] as string[],
      }

  if (sentKeys.length > 0) {
    const { error: ledgerWriteError } = await supabase
      .from('email_campaign_sends')
      .upsert(
        sentKeys.map((userId) => ({ campaign: campaignId, user_id: userId })),
        { onConflict: 'campaign,user_id', ignoreDuplicates: true }
      )

    if (ledgerWriteError) {
      console.error('Merch campaign ledger write failed:', ledgerWriteError)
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

  // Never report a successful campaign when Resend rejected any chunk. The
  // accepted recipients are already in the ledger, so the next invocation
  // targets only the failed recipients and derives a key from that exact
  // retry payload.
  if (failedKeys.length > 0) {
    return NextResponse.json(
      {
        error: 'Resend did not accept every campaign email',
        campaign: campaignId,
        eligibleRecipients: eligible.length,
        sent: sentKeys.length,
        failed: failedKeys.length,
        retrySafe: true,
      },
      { status: 502 }
    )
  }

  return NextResponse.json({
    ok: true,
    dryRun: false,
    campaign: campaignId,
    eligibleRecipients: eligible.length,
    sent: sentKeys.length,
    truncated,
    scheduledAt: campaign.scheduledAt || null,
    scheduledEmailIds: emailIds,
  })
}

// Manual operator path: a missing or incorrect confirmation phrase remains a
// dry run, preserving the existing fire-control behavior.
export async function POST(request: NextRequest) {
  return runCampaign(request)
}

// Scheduled path: only a Vercel-signed request with one of the two configured
// schedule expressions is allowed to select and confirm a campaign.
export async function GET(request: NextRequest) {
  const schedule = request.headers.get('x-vercel-cron-schedule')
  const campaignId = schedule ? SCHEDULED_CAMPAIGNS[schedule] : null

  if (!campaignId) {
    return NextResponse.json({ error: 'Unknown merch campaign schedule' }, { status: 400 })
  }

  return runCampaign(request, campaignId)
}
