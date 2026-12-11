import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DELETE } from './route'

const mocks = vi.hoisted(() => {
  const getBearerUser = vi.fn()
  const getCookieUser = vi.fn()
  const deleteUser = vi.fn()
  const readCookies = vi.fn()
  return { getBearerUser, getCookieUser, deleteUser, readCookies }
})

vi.mock('@/lib/supabase-admin', () => ({
  createAdminClient: () => ({
    auth: { getUser: mocks.getBearerUser, admin: { deleteUser: mocks.deleteUser } },
  }),
}))

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: mocks.getCookieUser } }),
}))

vi.mock('next/headers', () => ({ cookies: mocks.readCookies }))

function request(authorization?: string) {
  return new Request('https://libertylift1776.com/api/account', {
    method: 'DELETE',
    headers: authorization ? { authorization } : undefined,
    body: JSON.stringify({ confirmation: 'DELETE', userID: 'ignored' }),
  })
}

describe('account deletion', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.test')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-key')
    mocks.deleteUser.mockResolvedValue({ error: null })
  })

  afterEach(() => vi.unstubAllEnvs())

  it('deletes the verified native account without reading browser cookies', async () => {
    mocks.getBearerUser.mockResolvedValue({ data: { user: { id: 'native-user' } }, error: null })

    const response = await DELETE(request('Bearer native-token'))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ deleted: true })
    expect(mocks.getBearerUser).toHaveBeenCalledWith('native-token')
    expect(mocks.deleteUser).toHaveBeenCalledWith('native-user')
    expect(mocks.readCookies).not.toHaveBeenCalled()
  })

  it('rejects an invalid native token without falling back to browser cookies', async () => {
    mocks.getBearerUser.mockResolvedValue({ data: { user: null }, error: new Error('Invalid token') })

    const response = await DELETE(request('Bearer invalid-token'))

    expect(response.status).toBe(401)
    expect(mocks.deleteUser).not.toHaveBeenCalled()
    expect(mocks.readCookies).not.toHaveBeenCalled()
  })

  it('rejects a malformed authorization header', async () => {
    const response = await DELETE(request('Basic invalid'))

    expect(response.status).toBe(401)
    expect(mocks.getBearerUser).not.toHaveBeenCalled()
    expect(mocks.deleteUser).not.toHaveBeenCalled()
    expect(mocks.readCookies).not.toHaveBeenCalled()
  })

  it('still deletes the cookie-backed account and expires its browser session', async () => {
    mocks.readCookies.mockResolvedValue({ getAll: () => [{ name: 'libertylift-auth', value: 'session' }] })
    mocks.getCookieUser.mockResolvedValue({ data: { user: { id: 'web-user' } }, error: null })

    const response = await DELETE(request())

    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toContain('libertylift-auth=')
    expect(mocks.deleteUser).toHaveBeenCalledWith('web-user')
    expect(mocks.getBearerUser).not.toHaveBeenCalled()
  })
})
