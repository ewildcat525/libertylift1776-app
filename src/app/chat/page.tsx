'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { canUseChat, canBroadcastEveryone } from '@/lib/flags'
import GlobalChat from '@/components/GlobalChat'
import Navigation from '@/components/Navigation'

export default function ChatPage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [canBroadcast, setCanBroadcast] = useState(false)
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!canUseChat(user?.email)) {
        router.replace('/login')
        return
      }
      setUserId(user?.id ?? null)
      setCanBroadcast(canBroadcastEveryone(user?.email))
      setAllowed(true)
    })
  }, [router])

  if (!allowed) return null

  return (
    <>
      <Navigation />
      {/* App-style chat screen: the page never scrolls, only the message list
          does. 100dvh tracks the mobile browser's collapsing toolbars; the
          inline style falls back to h-screen where dvh is unsupported. */}
      <div className="app-surface flex flex-col h-screen" style={{ height: '100dvh' }}>
        <div className="flex-1 min-h-0 flex flex-col w-full max-w-3xl mx-auto standings-board chat-board px-4 pt-20 sm:pt-24 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex chat-head items-baseline justify-between gap-4 mb-3 sm:mb-5">
            <div className="flex items-center gap-3">
              <h1 className="app-title text-4xl sm:text-6xl">Chat</h1>
              <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.12em] px-2 py-1 bg-liberty-gold/15 text-liberty-gold border border-liberty-gold/40">
                Beta
              </span>
            </div>
            <span className="app-eyebrow">National feed</span>
          </div>
          <p className="hidden sm:block text-white/60 mb-5">
            One feed, all fifty states. Use @ to mention someone — they&apos;ll get a notification.
          </p>

          <GlobalChat userId={userId} canBroadcast={canBroadcast} />
        </div>
      </div>
    </>
  )
}
