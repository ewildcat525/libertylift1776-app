// The Jan 1, 2027 "signups are open" emails. Two audiences:
//
// - returning: everyone who logged reps in 2026. They are enrolled in 2027
//   automatically, so the email never asks them to sign up; it asks them to
//   sign in, log practice reps, and bring people with their invite link.
// - interest: people on the 2027 interest list who were not in 2026. They
//   were promised exactly one email when signups opened; this is it.
//
// Server-only. Sent by /api/email/launch-2027 and previewed by /api/email/test.
import { siteUrl } from '@/lib/site'
import { CHALLENGE_TOTAL } from '@/lib/dates'
import { unsubscribeUrl } from '@/lib/email'

export type Launch2027Audience = 'returning' | 'interest'

// The published 2026 record. Kept here rather than computed so the email says
// exactly what the posts and the site say.
const RECORD = {
  people: 219,
  states: 24,
  pushups: '357,879',
  finishers: 95,
  donated: '$1,318',
}

const X_URL = 'https://x.com/libertylift1776'
const INSTAGRAM_URL = 'https://www.instagram.com/libertylift1776/'
const FROM = 'Kevin <kevin@libertylift1776.com>'
// Inbox images must come from the production origin, never a preview deploy.
const ASSET_ORIGIN = 'https://libertylift1776.com'
// Email clients don't play video, so the trailer is a thumbnail that opens
// the mp4 hosted on the site.
export const HYPE_VIDEO_URL = `${ASSET_ORIGIN}/media/libertylift-2027-hype.mp4`
const HYPE_THUMB_URL = `${ASSET_ORIGIN}/email/launch-2027-video.jpg`
// The header is one image with its dark band baked in: Gmail's dark mode
// inverts background colors (a dark band turned light and hid the logo), but
// never touches images.
const HEADER_URL = `${ASSET_ORIGIN}/email/launch-2027-header.png`

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function inviteUrlFor(handle: string | null | undefined) {
  return handle ? `${siteUrl}/p/${encodeURIComponent(handle)}` : siteUrl
}

export function shareLinksFor(inviteUrl: string) {
  const text = `I'm doing ${CHALLENGE_TOTAL.toLocaleString()} push-ups in July for LibertyLift. 2027 signups are open and you can start practice reps now. Get in:`
  const withUrl = `${text} ${inviteUrl}`
  return {
    text: withUrl,
    x: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(inviteUrl)}`,
    email: `mailto:?subject=${encodeURIComponent(`Do ${CHALLENGE_TOTAL.toLocaleString()} push-ups with me in July`)}&body=${encodeURIComponent(withUrl)}`,
  }
}

interface ReturningArgs {
  audience: 'returning'
  profileId: string
  displayName?: string | null
  totalPushups?: number | null
}

interface InterestArgs {
  audience: 'interest'
  interestId: string
}

export type Launch2027EmailArgs = ReturningArgs | InterestArgs

// Light body on purpose: Gmail on iOS dark mode inverts colors, and a dark
// design with light text comes out gray on black. A light design inverts
// cleanly. The header is an image so it is never inverted.
const P = 'margin:0 0 16px;'
const LINK = 'color:#244A86;'

function shell(preheader: string, title: string, bodyRows: string, unsubscribe: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#EDEAE1;color:#1B2333;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#EDEAE1;">
    <tr><td align="center" style="padding:28px 14px 60px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background:#FFFFFF;border:1px solid #D9D4C7;">
        <tr><td style="padding:0;line-height:0;font-size:0;"><img src="${HEADER_URL}" alt="Liberty Lift 1776" width="620" style="display:block;width:100%;max-width:620px;height:auto;border:0;" /></td></tr>
        ${bodyRows}
        <tr><td align="center" style="padding:22px 32px;background:#F5F2E8;border-top:1px solid #D9D4C7;">
          <div style="color:#5B6270;font-size:11px;"><a href="${unsubscribe}" style="color:#5B6270;">Unsubscribe from these emails</a></div>
        </td></tr>
        <tr><td style="height:6px;background:#244A86;"></td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function videoRow() {
  return `<tr><td align="center" style="padding:6px 38px 22px;">
          <a href="${HYPE_VIDEO_URL}" style="text-decoration:none;"><img src="${HYPE_THUMB_URL}" alt="Watch the 2027 trailer (36 seconds)" width="544" style="display:block;width:100%;max-width:544px;height:auto;border:0;" /></a>
          <div style="margin-top:8px;font-size:13px;"><a href="${HYPE_VIDEO_URL}" style="${LINK}font-weight:bold;">Watch the 2027 trailer (36 sec)</a></div>
        </td></tr>`
}

function followRow() {
  const outline = 'display:inline-block;border:2px solid #3E6BB5;color:#244A86;text-decoration:none;font-size:14px;font-weight:bold;padding:10px 18px;border-radius:3px;margin:4px;'
  return `<tr><td align="center" style="padding:0 38px 22px;">
          <div style="color:#1B2333;font-size:15px;margin-bottom:8px;">Follow along for 2027:</div>
          <a href="${X_URL}" style="${outline}">Follow on X</a><a href="${INSTAGRAM_URL}" style="${outline}">Follow on Instagram</a>
        </td></tr>`
}

function button(href: string, label: string) {
  return `<a href="${href}" style="display:inline-block;background:#F2CC4F;border:2px solid #C9A227;color:#141A26;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 28px;border-radius:3px;">${label}</a>`
}

function buildReturning({ profileId, displayName, totalPushups }: ReturningArgs) {
  const goal = CHALLENGE_TOTAL.toLocaleString()
  const subject = "You're already in for 2027"
  const preheader = 'No signup needed. Practice reps start today.'
  const unsubscribe = unsubscribeUrl('profile', profileId)
  const firstName = displayName?.trim() || 'Patriot'
  const name = escapeHtml(firstName)
  const invite = inviteUrlFor(displayName)
  const share = shareLinksFor(invite)

  const total = typeof totalPushups === 'number' && totalPushups > 0 ? totalPushups : null
  const personal = total
    ? `You logged ${total.toLocaleString()} of those. ${
        total >= CHALLENGE_TOTAL ? 'You finished. Come defend it.' : `Not all ${goal}? July's a fresh start.`
      }`
    : null

  const paragraphs = [
    `Happy New Year. You did LibertyLift last July, so you're already signed up for 2027. Nothing to fill out.`,
    `Quick look back at what you were part of: ${RECORD.people} people in ${RECORD.states} states did ${RECORD.pushups} push-ups. ${RECORD.finishers} of you went the full ${goal}. Together we sent ${RECORD.donated} to Wounded Warrior Project.`,
    ...(personal ? [personal] : []),
    `Same deal in 2027: ${goal} push-ups, July 1 to 31. That's 58 a day.`,
    `Starting today the app is in preseason. Sign in and log practice reps whenever you want. They stay on your profile, but everybody starts at zero on July 1 when the real count begins.`,
  ]

  const closing = `Last year was ${RECORD.people} people. I want to blow past that, and the fastest way there is you dragging a friend, a coworker, or your entire group chat in with you. They do have to sign up.`

  const html = shell(
    preheader,
    subject,
    `<tr><td style="padding:18px 38px 4px;color:#1B2333;font-size:16px;line-height:1.65;">
          <p style="${P}">Hi ${name},</p>
          <p style="${P}">${escapeHtml(paragraphs[0])}</p>
        </td></tr>
        ${videoRow()}
        <tr><td style="padding:0 38px 4px;color:#1B2333;font-size:16px;line-height:1.65;">
          ${paragraphs.slice(1).map((p) => `<p style="${P}">${escapeHtml(p)}</p>`).join('\n          ')}
        </td></tr>
        <tr><td align="center" style="padding:6px 38px 22px;">${button(`${siteUrl}/login`, 'SIGN IN AND LOG PRACTICE REPS →')}</td></tr>
        <tr><td style="padding:0 38px 18px;color:#1B2333;font-size:16px;line-height:1.65;">
          <p style="margin:0;">${escapeHtml(closing)}</p>
        </td></tr>
        <tr><td style="padding:0 38px 18px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #D9D4C7;background:#F5F2E8;">
            <tr><td style="padding:18px 22px;color:#1B2333;font-size:15px;line-height:1.7;">
              <div style="color:#B22234;font-size:11px;letter-spacing:2px;font-weight:bold;margin-bottom:6px;">YOUR INVITE LINK</div>
              <div><a href="${invite}" style="${LINK}word-break:break-all;">${escapeHtml(invite.replace(/^https?:\/\//, ''))}</a></div>
              <div style="margin-top:12px;"><a href="${share.x}" style="${LINK}font-weight:bold;">Post it on X</a> &nbsp;·&nbsp; <a href="${share.email}" style="${LINK}font-weight:bold;">Email a friend</a></div>
              <div style="margin-top:12px;color:#5B6270;font-size:13px;">Or copy and paste this: "${escapeHtml(share.text)}"</div>
            </td></tr>
          </table>
        </td></tr>
        ${followRow()}
        <tr><td style="padding:4px 38px 28px;color:#1B2333;font-size:16px;line-height:1.65;">
          <p style="margin:0;">See you in July.</p>
          <p style="margin:18px 0 0;color:#1B2333;font-weight:bold;">Kevin<br/>LibertyLift1776</p>
        </td></tr>`,
    unsubscribe
  )

  const text = [
    `Hi ${firstName},`,
    '',
    paragraphs[0],
    '',
    `Watch the 2027 trailer: ${HYPE_VIDEO_URL}`,
    '',
    ...paragraphs.slice(1).flatMap((p) => [p, '']),
    `Sign in: ${siteUrl}/login`,
    '',
    closing,
    '',
    `Your invite link: ${invite}`,
    `Or copy and paste this: "${share.text}"`,
    '',
    'See you in July.',
    '',
    'Kevin',
    'LibertyLift1776',
    '',
    `Follow on X: ${X_URL}`,
    `Follow on Instagram: ${INSTAGRAM_URL}`,
    `Unsubscribe: ${unsubscribe}`,
  ].join('\n')

  return { from: FROM, subject, html, text, listUnsubscribeUrl: unsubscribe }
}

function buildInterest({ interestId }: InterestArgs) {
  const goal = CHALLENGE_TOTAL.toLocaleString()
  const subject = 'You asked us to tell you. Signups are open.'
  const preheader = `LibertyLift 2027: ${goal} push-ups in July.`
  const unsubscribe = unsubscribeUrl('interest', interestId)

  const paragraphs = [
    'You asked for one email when 2027 signups opened. This is it.',
    `LibertyLift is simple: ${goal} push-ups between July 1 and July 31. That's 58 a day. Last July ${RECORD.people} people in ${RECORD.states} states did ${RECORD.pushups} of them, and we donated ${RECORD.donated} to Wounded Warrior Project.`,
    `Sign up now and you can start logging practice reps today. Everyone starts at zero for the real thing on July 1, so you've got six months to get ready.`,
  ]
  const after = `Bring a friend. It's more fun when someone's talking sh*t. Forward them this email or send them ${siteUrl.replace(/^https?:\/\//, '')}.`
  const footer = "This is the only email you'll get unless you sign up."

  const html = shell(
    preheader,
    subject,
    `<tr><td style="padding:18px 38px 4px;color:#1B2333;font-size:16px;line-height:1.65;">
          <p style="${P}">Hey,</p>
          <p style="${P}">${escapeHtml(paragraphs[0])}</p>
        </td></tr>
        ${videoRow()}
        <tr><td style="padding:0 38px 4px;color:#1B2333;font-size:16px;line-height:1.65;">
          ${paragraphs.slice(1).map((p) => `<p style="${P}">${escapeHtml(p)}</p>`).join('\n          ')}
        </td></tr>
        <tr><td align="center" style="padding:6px 38px 22px;">${button(`${siteUrl}/signup`, 'SIGN UP FOR 2027 →')}</td></tr>
        <tr><td style="padding:0 38px 18px;color:#1B2333;font-size:16px;line-height:1.65;">
          <p style="margin:0;">${escapeHtml(after)}</p>
        </td></tr>
        ${followRow()}
        <tr><td style="padding:4px 38px 28px;color:#1B2333;font-size:16px;line-height:1.65;">
          <p style="margin:0;color:#1B2333;font-weight:bold;">Kevin<br/>LibertyLift1776</p>
          <p style="margin:22px 0 0;color:#5B6270;font-size:13px;">${escapeHtml(footer)}</p>
        </td></tr>`,
    unsubscribe
  )

  const text = [
    'Hey,',
    '',
    paragraphs[0],
    '',
    `Watch the 2027 trailer: ${HYPE_VIDEO_URL}`,
    '',
    ...paragraphs.slice(1).flatMap((p) => [p, '']),
    `Sign up: ${siteUrl}/signup`,
    '',
    after,
    '',
    'Kevin',
    'LibertyLift1776',
    '',
    `Follow on X: ${X_URL}`,
    `Follow on Instagram: ${INSTAGRAM_URL}`,
    footer,
    `Unsubscribe: ${unsubscribe}`,
  ].join('\n')

  return { from: FROM, subject, html, text, listUnsubscribeUrl: unsubscribe }
}

export function buildLaunch2027Email(args: Launch2027EmailArgs) {
  return args.audience === 'returning' ? buildReturning(args) : buildInterest(args)
}
