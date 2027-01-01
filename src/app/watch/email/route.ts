import { NextRequest } from 'next/server'
import { buildLaunch2027Email, HYPE_VIDEO_URL } from '@/lib/launch-2027-email'

// Preview only. No send endpoint, database access or real recipient data.
export function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV !== 'preview' && process.env.NODE_ENV !== 'development') {
    return new Response(null, { status: 404 })
  }
  const returning = request.nextUrl.searchParams.get('audience') === 'returning'
  const email = buildLaunch2027Email(returning
    ? { audience: 'returning', profileId: 'preview', displayName: 'Alex', totalPushups: 1776 }
    : { audience: 'interest', interestId: 'preview' })
  // Use the exact public images and trailer link the recipients will get.
  // Disable all other actions, including any generated unsubscribe URL.
  const html = email.html
    .replace(/href="([^"]*)"/g, (attr, url: string) => url === HYPE_VIDEO_URL ? attr : '')
    .replace('<table role="presentation"', `<nav style="padding:12px;text-align:center;font-size:13px;background:#10100f;color:#fff">
      Preview · ${returning ? 'Returning participants' : 'Interest list'} ·
      <a style="color:#f2cc4f" href="/watch/email?audience=${returning ? 'interest' : 'returning'}">View ${returning ? 'interest list' : 'returning participants'}</a>
      <div style="margin-top:5px">Only the trailer links are active.</div>
    </nav><table role="presentation"`)
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  } })
}
