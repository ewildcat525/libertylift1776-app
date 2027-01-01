import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminClient } from '@/lib/supabase-admin'
import { sendEmailBatch } from '@/lib/email'
import { POST as launch } from './route'
import { POST as testEmail } from '../test/route'

vi.mock('@/lib/supabase-admin', () => ({
  createAdminClient: vi.fn(() => ({
    from() {
      return {
        select() { return this },
        eq() { return this },
        gt() { return this },
        order() { return this },
        limit() { return { data: [] } },
        data: [],
      }
    },
  })),
}))

vi.mock('@/lib/email', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/email')>(),
  sendEmailBatch: vi.fn(async () => ({ sentKeys: ['delivery-test'], failedKeys: [] })),
}))

const operator = 'a'.repeat(64)
function request(query: string, token?: string, body = {}) {
  return new NextRequest(`https://example.org/api/email/${query}`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  })
}

describe('2027 email authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('LAUNCH_2027_SECRET', operator)
    vi.stubEnv('CRON_SECRET', 'cron')
    vi.stubEnv('UNSUBSCRIBE_SECRET', '')
    vi.stubEnv('EMAIL_FROM', 'sender@example.org')
    vi.stubEnv('RESEND_API_KEY', 'test-only')
    vi.stubEnv('EMAIL_TEST_RECIPIENT', 'test@example.org')
  })
  afterEach(() => vi.unstubAllEnvs())

  it.each([undefined, 'b'.repeat(64), operator + 'x', 'undefined'])('rejects missing or wrong authorization without database access (%#)', async token => {
    expect((await launch(request('launch-2027?audience=interest', token))).status).toBe(401)
    expect((await testEmail(request('test?type=launch-2027-interest', token))).status).toBe(401)
    expect(createAdminClient).not.toHaveBeenCalled()
    expect(sendEmailBatch).not.toHaveBeenCalled()
  })

  it.each(['', 'short', undefined])('fails closed for an unset or weak key (%#)', async key => {
    vi.stubEnv('LAUNCH_2027_SECRET', key)
    vi.stubEnv('CRON_SECRET', undefined)
    expect((await launch(request('launch-2027?audience=interest', String(key)))).status).toBe(401)
    expect(createAdminClient).not.toHaveBeenCalled()
  })

  it.each(['returning', 'interest'])('keeps %s in dry run without confirmation', async audience => {
    for (const token of [operator, 'cron']) {
      const result = await launch(request('launch-2027?audience=' + audience, token))
      expect(await result.json()).toMatchObject({
        ok: true, dryRun: true, audience, deliveryConfigured: true, unsubscribeConfigured: true,
      })
    }
    expect(sendEmailBatch).not.toHaveBeenCalled()
  })

  it('reports a missing signing key and refuses a confirmed campaign without it', async () => {
    vi.stubEnv('CRON_SECRET', '')
    vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
    try {
      const url = 'launch-2027?audience=interest'
      expect(await (await launch(request(url, operator))).json()).toMatchObject({ unsubscribeConfigured: false })
      const response = await launch(request(url, operator, { confirm: 'SEND_LAUNCH_2027_INTEREST' }))
      expect(response.status).toBe(503)
      expect(sendEmailBatch).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it.each(['returning', 'interest'])('allows only a single recipient for the %s test', async audience => {
    const url = 'test?type=launch-2027-' + audience
    expect((await testEmail(request(url + '&to=a@example.org,b@example.org', operator))).status).toBe(400)
    expect((await testEmail(request(url, operator))).status).toBe(200)
    expect(sendEmailBatch).toHaveBeenCalledTimes(1)
    expect(sendEmailBatch).toHaveBeenCalledWith([expect.objectContaining({ to: 'test@example.org' })])
  })

  it.each(['test', 'test?type=finale', 'test?type=launch-2027-future'])('keeps %s cron-only', async url => {
    expect((await testEmail(request(url, operator))).status).toBe(401)
    expect(sendEmailBatch).not.toHaveBeenCalled()
    expect((await testEmail(request(url, 'cron'))).status).toBe(200)
  })
})
