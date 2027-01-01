// Protected one-recipient delivery check for the Resend production configuration.
import { NextRequest, NextResponse } from 'next/server'
import { authorizeEmail } from '@/lib/email-authorization'
import {
  buildFinaleEmail,
  buildFinalPushEmail,
  buildMerchCampaignEmail,
  sendEmailBatch,
  type OutboundEmail,
} from '@/lib/email'
import { buildLaunch2027Email } from '@/lib/launch-2027-email'

export const dynamic = 'force-dynamic'

// Deliberately strict: this endpoint can put a real send in front of a real
// inbox, so an override has to look like a single ordinary address.
const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/

export async function POST(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type')
  const launch = type === 'launch-2027-returning' || type === 'launch-2027-interest'
  if (!authorizeEmail(request, launch ? 'launch-2027' : 'cron-only')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // `to` lets an operator preview a template somewhere other than the
  // configured test inbox; EMAIL_TEST_RECIPIENT stays the default.
  const override = request.nextUrl.searchParams.get('to')
  if (override && !EMAIL_PATTERN.test(override)) {
    return NextResponse.json({ error: 'Invalid `to` address' }, { status: 400 })
  }

  const recipient = override || process.env.EMAIL_TEST_RECIPIENT
  if (!recipient || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return NextResponse.json({ error: 'Email test is not configured' }, { status: 503 })
  }

  const testProfileId = '00000000-0000-0000-0000-000000000000'
  let message: Omit<OutboundEmail, 'key' | 'to'>

  switch (type) {
    case 'merch-final-call':
    case 'merch-last-hours':
    case 'merch-final-run':
      message = buildMerchCampaignEmail({
        profileId: testProfileId,
        displayName: 'Kevin',
        totalPushups: 1842,
        variant:
          type === 'merch-last-hours'
            ? 'last-hours'
            : type === 'merch-final-run'
              ? 'final-run'
              : 'final-call',
      })
      break
    case 'launch-2027-returning':
      message = buildLaunch2027Email({
        audience: 'returning',
        profileId: testProfileId,
        displayName: 'Kevin',
        totalPushups: 1842,
      })
      break
    case 'launch-2027-interest':
      message = buildLaunch2027Email({ audience: 'interest', interestId: testProfileId })
      break
    case 'final-push':
      message = buildFinalPushEmail({
        profileId: testProfileId,
        displayName: 'Kevin',
        totalPushups: 1100,
        dayOfJuly: 30,
      })
      break
    case 'finale':
      message = buildFinaleEmail({
        profileId: testProfileId,
        displayName: 'Kevin',
        totalPushups: 1776,
        bestDay: 140,
        longestStreak: 21,
        hasPledge: true,
        communityTotal: 252757,
      })
      break
    default:
      message = {
        subject: 'Liberty Lift 1776 email delivery test',
        html: '<p>Your Liberty Lift 1776 email delivery test succeeded.</p>',
      }
  }

  const { sentKeys } = await sendEmailBatch([
    {
      key: 'delivery-test',
      to: recipient,
      ...message,
    },
  ])

  if (sentKeys.length !== 1) {
    return NextResponse.json({ error: 'Resend did not accept the test email' }, { status: 502 })
  }

  return NextResponse.json({ ok: true, recipient, type: type || 'delivery-test' })
}
