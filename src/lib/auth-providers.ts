// Sign-in providers shared by /login and /signup.

export type OAuthProvider = 'google' | 'azure'

export const OAUTH_PROVIDER_LABEL: Record<OAuthProvider, string> = {
  google: 'Google',
  // Supabase calls Microsoft Entra ID / Microsoft 365 sign-in "azure".
  azure: 'Microsoft',
}

export function oauthOptions(provider: OAuthProvider, redirectTo: string | undefined, native: boolean) {
  return {
    redirectTo,
    skipBrowserRedirect: native,
    // Supabase Auth rejects Microsoft sign-ins that come back without an
    // email address, so the email scope must be requested explicitly.
    ...(provider === 'azure' ? { scopes: 'email' } : {}),
  }
}

// The sign-in email carries a one-time code next to the link. Codes survive
// corporate link scanners that "click" one-time links before a person does.
export function normalizeEmailCode(raw: string) {
  return raw.replace(/\D/g, '').slice(0, 10)
}

export function isPlausibleEmailCode(code: string) {
  return /^\d{6,10}$/.test(code)
}
