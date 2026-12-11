import { describe, expect, it } from 'vitest'
import { isPlausibleEmailCode, normalizeEmailCode, oauthOptions } from './auth-providers'

describe('oauthOptions', () => {
  it('requests the email scope from Microsoft only', () => {
    expect(oauthOptions('azure', 'https://x/cb', false)).toEqual({
      redirectTo: 'https://x/cb',
      skipBrowserRedirect: false,
      scopes: 'email',
    })
    expect(oauthOptions('google', 'https://x/cb', true)).toEqual({
      redirectTo: 'https://x/cb',
      skipBrowserRedirect: true,
    })
  })
})

describe('email codes', () => {
  it('keeps only digits, as pasted from an email', () => {
    expect(normalizeEmailCode(' 123 456 ')).toBe('123456')
    expect(normalizeEmailCode('12-34-56')).toBe('123456')
    expect(normalizeEmailCode('12345678901234')).toBe('1234567890')
  })

  it('accepts 6 to 10 digit codes', () => {
    expect(isPlausibleEmailCode('12345')).toBe(false)
    expect(isPlausibleEmailCode('123456')).toBe(true)
    expect(isPlausibleEmailCode('12345678')).toBe(true)
    expect(isPlausibleEmailCode('12a456')).toBe(false)
  })
})
