import { timingSafeEqual } from 'node:crypto'

function matches(header: string, secret: string | undefined) {
  if (!secret) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const supplied = Buffer.from(header)
  return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}

// Only the 2027 launch and its two test templates accept the operator key.
// Keep cron authentication and unsubscribe signing independent of that key.
export function authorizeEmail(request: Request, scope: 'launch-2027' | 'cron-only') {
  const header = request.headers.get('authorization')
  if (!header) return false
  if (matches(header, process.env.CRON_SECRET)) return true
  if (scope !== 'launch-2027') return false
  const key = process.env.LAUNCH_2027_SECRET
  return !!key && key.length >= 32 && matches(header, key)
}
