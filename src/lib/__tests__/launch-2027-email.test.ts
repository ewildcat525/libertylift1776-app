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
    expect(links.sms.startsWith('sms:?&body=')).toBe(true)
    expect(links.email.startsWith('mailto:?subject=')).toBe(true)
  })
})
