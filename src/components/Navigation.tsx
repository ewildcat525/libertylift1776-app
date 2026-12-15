'use client'

import { useContext } from 'react'
import { SelectedSeason } from '@/lib/seasonContext'
import { availableYears } from '@/lib/years'
import { useRegistration } from '@/lib/useRegistration'

import Brand from '@/components/Brand'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useId, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { canUseChat } from '@/lib/flags'
import { finalPushPhase, FinalPushPhase } from '@/lib/dates'
import { useHallOpen } from '@/lib/useHallOpen'
import NotificationBell from '@/components/NotificationBell'
import type { User } from '@supabase/supabase-js'

export default function Navigation() {
  const pathname = usePathname()
  const selected = useContext(SelectedSeason)
  const destination = (href: string) => {
    if (!selected || !['/states','/leaderboard','/pledge/leaderboard','/finale'].includes(href)) return href
    const years = availableYears(href === '/finale' ? 'hall' : 'results')
    return selected.year < years[0]?.year ? href + '?year=' + selected.year : href
  }
  const isCampaignHome = pathname === '/'
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  // Resolved after mount so the prerendered HTML matches the first render.
  const hallOpen = useHallOpen()
  const registration = useRegistration()
  const [finalPush, setFinalPush] = useState<FinalPushPhase | null>(null)
  const [supabase] = useState(() => createClient())

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    setFinalPush(finalPushPhase())
  }, [])

  const postContest = hallOpen === true && registration !== 'practice'

  const handleSignOut = async () => {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('libertylift.practice-preview.')) sessionStorage.removeItem(key)
    }
    await supabase.auth.signOut()
    setUser(null)
    router.push('/')
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [supabase.auth])

  // Different nav links for logged in vs logged out
  const showChat = canUseChat(user?.email)

  const navLinks = isCampaignHome
    ? [
        { href: '/leaderboard', label: 'Leaderboard' },
        { href: '/pledge/leaderboard', label: 'Pledges' },
        { href: '/states', label: 'States' },
        { href: '/contests', label: 'Contests' },
        { href: '/merch', label: 'Merch' },
      ]
    : user
    ? [
        { href: '/dashboard', label: 'Dashboard' },
        { href: '/leaderboard', label: 'Leaderboard' },
        { href: '/pledge/leaderboard', label: 'Pledges' },
        { href: '/states', label: 'States' },
        { href: '/contests', label: 'Contests' },
        { href: '/merch', label: 'Merch' },
      ]
    : [
        { href: '/', label: 'Home' },
        { href: '/leaderboard', label: 'Leaderboard' },
        { href: '/pledge/leaderboard', label: 'Pledges' },
        { href: '/states', label: 'States' },
        { href: '/contests', label: 'Contests' },
        { href: '/merch', label: 'Merch' },
      ]

  if (user && !isCampaignHome) {
    navLinks.push({ href: '/pledge', label: 'My pledge' })
  }
  if (showChat) {
    navLinks.push({ href: '/chat', label: 'Chat' })
  }

  // On the last day the war room leads the nav; on the grace day it stays up
  // one more day for the results, behind the Hall of Honor.
  if (finalPush === 'live' || finalPush === 'results') {
    navLinks.unshift({ href: '/final-push', label: '🔥 Final Push' })
  }

  // Once the contest wraps, the Hall of Honor leads the nav.
  if (postContest || (selected && Date.now() >= Date.parse(selected.loggingClosesAt))) {
    navLinks.unshift({ href: '/finale', label: 'Finale' })
  }

  const isActive = (href: string) => pathname === href

  return (
    <nav aria-label="Primary navigation" className={`fixed top-0 left-0 right-0 z-50 ${
      isCampaignHome ? 'campaign-nav' : 'campaign-nav app-nav'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Brand />

          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center gap-4 xl:gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={destination(link.href)}
                className={`text-sm font-medium transition-colors inline-flex items-center gap-1.5 ${
                  isActive(link.href)
                    ? 'text-liberty-red'
                    : 'text-white/62 hover:text-white'
                }`}
                aria-current={isActive(link.href) ? 'page' : undefined}
              >
                {link.label}
                {link.href === '/chat' && (
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.1em] px-1.5 py-0.5 bg-liberty-gold/15 text-liberty-gold border border-liberty-gold/40 leading-none">
                    Beta
                  </span>
                )}
              </Link>
            ))}
          </div>

          {/* Right side: bell (single instance for all breakpoints) + auth + mobile menu */}
          <div className="flex items-center gap-2">
          {user && showChat && <NotificationBell userId={user.id} />}

          {/* Auth Buttons */}
          <div className="hidden lg:flex items-center gap-4">
            {user ? (
              <button
                onClick={handleSignOut}
                className="text-xs font-bold uppercase tracking-[0.12em] text-white/62 hover:text-white transition-colors"
              >
                Sign Out
              </button>
            ) : (
              <>
                <Link href="/login" className="text-xs font-bold uppercase tracking-[0.12em] text-white/62 hover:text-white transition-colors">
                  Sign In
                </Link>
                <Link href={postContest ? '/finale' : '/signup'} className="campaign-nav-cta">
                  {postContest ? 'See the finale' : 'Accept the challenge'}
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="mobile-menu-button inline-flex lg:hidden text-white"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div id={menuId} className="mobile-nav-panel lg:hidden">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={destination(link.href)}
                onClick={() => setMenuOpen(false)}
                className={`mobile-nav-link flex items-center gap-1.5 text-sm font-medium ${
                  isActive(link.href) ? 'text-liberty-red' : 'text-white/70'
                }`}
                aria-current={isActive(link.href) ? 'page' : undefined}
              >
                {link.label}
                {link.href === '/chat' && (
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.1em] px-1.5 py-0.5 bg-liberty-gold/15 text-liberty-gold border border-liberty-gold/40 leading-none">
                    Beta
                  </span>
                )}
              </Link>
            ))}
            <div className="mobile-nav-auth border-t border-white/10 flex flex-col gap-2">
              {user ? (
                <button
                  onClick={() => { handleSignOut(); setMenuOpen(false); }}
                  className="mobile-nav-link text-sm font-bold uppercase tracking-[0.12em] text-white/70 text-left"
                >
                  Sign Out
                </button>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="mobile-nav-link text-sm text-white/70">
                    Sign In
                  </Link>
                  <Link onClick={() => setMenuOpen(false)} href={postContest ? '/finale' : '/signup'} className="campaign-nav-cta text-center">
                    {postContest ? 'See the finale' : 'Accept the challenge'}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
