import { afterEach, expect, it, vi } from 'vitest'
import { captureReferralFromUrl, readReferral, signupInviteUrl } from '../referral'

afterEach(() => vi.unstubAllGlobals())

it('carries the public handle from an invite into signup and keeps the first referral', () => {
  const link = new URL(signupInviteUrl('Casey Morgan_27-A'))
  expect(link.pathname).toBe('/signup')
  expect(link.search).toBe('?ref=Casey%20Morgan_27-A')

  const storage = new Map<string, string>()
  vi.stubGlobal('window', {
    location: link,
    localStorage: { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) },
  })
  captureReferralFromUrl()
  expect(readReferral()).toBe('Casey Morgan_27-A')
  link.search = '?ref=Second'
  captureReferralFromUrl()
  expect(readReferral()).toBe('Casey Morgan_27-A')
})

it('never generates an uncredited signup URL for a missing or invalid handle', () => {
  for (const handle of ['', '  ', 'A', 'A'.repeat(41), 'Joe&ref=Other']) {
    expect(signupInviteUrl(handle)).toBe('')
  }
})
