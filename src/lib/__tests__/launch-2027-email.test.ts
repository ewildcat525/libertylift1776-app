import { describe, expect, it } from 'vitest'
import { buildLaunch2027Email, inviteUrlFor, shareLinksFor } from '@/lib/launch-2027-email'

describe('launch 2027 emails', () => {
  it('explains registration to returning people and gives them their invite link', () => {
    const email = buildLaunch2027Email({
      audience: 'returning',
      profileId: '00000000-0000-0000-0000-000000000000',
      displayName: 'Jo <b>',
      totalPushups: 1800,
    })
    expect(email.subject).toBe("LibertyLift is back for 2027")
    expect(email.text).toContain("Register for July 2027")
    expect(email.text).toContain('You finished. Come defend it.')
    expect(email.text).toContain('$1,318')
    expect(email.text).toContain('/p/Jo%20%3Cb%3E')
    expect(email.html).not.toContain('<b>,')
    expect(email.html).toContain('https://x.com/libertylift1776')
    expect(email.html).toContain('https://www.instagram.com/libertylift1776/')
  })

  it('sends the interest list to signup with its own unsubscribe scope', () => {
    const email = buildLaunch2027Email({ audience: 'interest', interestId: 'abc' })
    expect(email.text).toContain('/signup')
    expect(email.listUnsubscribeUrl).toMatch(/scope=interest|^https?:\/\/[^/]+\/?$/)
  })

  it('builds share links around the invite url', () => {
    const links = shareLinksFor(inviteUrlFor('Kevin'))
    expect(decodeURIComponent(links.x)).toContain('/p/Kevin')
    expect(links).not.toHaveProperty("sms")
    expect(links.email.startsWith('mailto:?subject=')).toBe(true)
  })
})

describe('2027 trailer in launch emails', () => {
  it.each([
    { audience: 'returning', profileId: 'sample' },
    { audience: 'interest', interestId: 'sample' },
  ] as const)('links the $audience poster and both text fallbacks to the public player', (args) => {
    const { html, text } = buildLaunch2027Email(args)
    const url = 'https://libertylift1776.com/media/libertylift-2027-hype.mp4'
    expect(html).toContain('src="https://libertylift1776.com/email/launch-2027-video.jpg"')
    expect(html.split(`href="${url}"`)).toHaveLength(3)
    expect(html).toContain('alt="Watch the 2027 trailer (36 seconds)"')
    expect(text).toContain(`Watch the 2027 trailer (36 seconds): ${url}`)
    expect(html).toContain('>Watch the 2027 trailer (36 seconds)</a>')
    expect(html + text).not.toMatch(/<video|<iframe|16 sec|imagine-all-50|_vercel_share/)
  })
})
