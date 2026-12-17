'use client'

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase'

const query = '(min-width: 1024px)'
function subscribe(update: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}

export function useDesktop() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

export function useViewer(enabled: boolean) {
  const [id, setId] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    createClient().auth.getUser().then(({ data }) => {
      if (active) setId(data.user?.id ?? null)
    })
    return () => { active = false }
  }, [enabled])
  return enabled ? id : null
}

export function BoardHeader({ title, tag, year, children }: {
  title: string; tag: string; year: number; children?: ReactNode
}) {
  return (
    <header className="standings-hero hidden lg:flex">
      <h1 className="app-title">{title}</h1>
      <div>
        <div className="flex flex-wrap items-center gap-3"><strong>{tag}</strong> July 1–31, {year}</div>
        {children && <p>{children}</p>}
      </div>
    </header>
  )
}

export function Metrics({ items }: { items: Record<string, string | number> }) {
  return <div className="standing-metrics">
    {Object.entries(items).map(([label, value]) =>
      <div key={label} className="text-center"><span className="font-bebas">{value.toLocaleString()}</span>{label}</div>
    )}
  </div>
}

export function Place({ rank }: { rank: number }) {
  return <span className="standings-place" data-rank={rank}>{String(rank).padStart(2, '0')}</span>
}

export function Identity({ value, name, children }: { value: string; name: string; children: ReactNode }) {
  return <div className="standing-identity" aria-live="polite">
    <span className="font-bebas">{value}</span>
    <div className="min-w-0"><strong className="block truncate">{name}</strong>{children}</div>
  </div>
}
