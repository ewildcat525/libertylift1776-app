import { Capacitor } from '@capacitor/core'

export const isNativeApp = () => Capacitor.isNativePlatform()
  || (typeof window !== 'undefined' && Boolean((window as typeof window & { __LIBERTY_LIFT_NATIVE__?: boolean }).__LIBERTY_LIFT_NATIVE__))
  || (typeof navigator !== 'undefined' && navigator.userAgent.includes('LibertyLiftNative/'))

export function nativeAuthRedirect(webRedirect: string | undefined) {
  if (!webRedirect || !isNativeApp()) return webRedirect

  const webUrl = new URL(webRedirect)
  // Supabase redirects OAuth providers to an HTTPS URL more reliably than it
  // redirects them straight to a custom scheme. Mark the existing, allowlisted
  // web callback as a native handoff. It sends the untouched PKCE code to the
  // app, where the verifier was originally stored in WKWebView.
  webUrl.searchParams.set('native', '1')
  return webUrl.toString()
}

export async function openNativeOAuth(url: string) {
  const { Browser } = await import('@capacitor/browser')
  await Browser.open({
    url,
    presentationStyle: 'popover',
    toolbarColor: '#10100F',
  })
}

export async function nativeRepLoggedFeedback() {
  if (!isNativeApp()) return
  const { Haptics, NotificationType } = await import('@capacitor/haptics')
  await Haptics.notification({ type: NotificationType.Success })
}

// A heavy thump for the beat a celebration lands on (the title slam, the
// flag locking upright). Web gets a short vibration where the browser has
// one; reduced-motion users get neither, since the haptic is part of the show.
export async function celebrationHit(strength: 'heavy' | 'medium' = 'heavy') {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (isNativeApp()) {
    try {
      const { Haptics, ImpactStyle } = await import('@capacitor/haptics')
      await Haptics.impact({ style: strength === 'heavy' ? ImpactStyle.Heavy : ImpactStyle.Medium })
    } catch {
      // Haptics plugin unavailable; the show goes on silently.
    }
    return
  }
  // Browsers refuse vibration before the user has interacted with the page.
  const activated = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true
  if (activated && typeof navigator.vibrate === 'function') navigator.vibrate(strength === 'heavy' ? 40 : 20)
}
