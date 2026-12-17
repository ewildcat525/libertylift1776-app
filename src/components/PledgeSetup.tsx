'use client'

import { useState } from 'react'
import { createClient, Pledge } from '@/lib/supabase'

interface PledgeSetupProps {
  year: number
  suggestedRate?: number
  userId: string
  onComplete?: () => void
  existingPledge?: Pledge | null
}

// The challenge raises for a single cause with a single, easy-to-project
// pledge structure: donate a fixed rate for every push-up completed.
const CHARITY = 'wounded_warrior'
const PLEDGE_TYPE = 'per_completed'

const RATE_PRESETS = [
  { cents: 1, label: '$0.01' },
  { cents: 5, label: '$0.05' },
  { cents: 10, label: '$0.10' },
  { cents: 25, label: '$0.25' },
  { cents: 50, label: '$0.50' },
  { cents: 100, label: '$1.00' },
]

export default function PledgeSetup({ userId, onComplete, existingPledge, suggestedRate, year }: PledgeSetupProps) {
  const [rateCents, setRateCents] = useState<number>(existingPledge?.rate_cents || suggestedRate || 10)
  const [customRate, setCustomRate] = useState(RATE_PRESETS.some(p=>p.cents===rateCents) ? '' : (rateCents/100).toFixed(2))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const supabase = createClient()

  const valid = rateCents >= 1 && rateCents <= 10000 && (!customRate || Number(customRate) === rateCents / 100)
  const projected = (reps: number) => valid ? '$' + ((reps * rateCents) / 100).toFixed(2) : '—'

  const handleRateChange = (cents: number) => {
    setRateCents(cents)
    setCustomRate('')
  }

  const handleCustomRateChange = (value: string) => {
    setCustomRate(value)
    const dollars = parseFloat(value)
    setRateCents(Number.isFinite(dollars) ? Math.round(dollars * 100) : 0)
  }

  const savePledge = async () => {
    if (!valid) {
      setError('Choose a rate between $0.01 and $100 with at most two decimal places.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      if (existingPledge) {
        const { error } = await supabase
          .from('pledges')
          .update({
            charity: CHARITY,
            pledge_type: PLEDGE_TYPE,
            rate_cents: rateCents,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingPledge.id).eq('season_year',year).select('id').single()

        if (error) throw error
      } else {
        const { error } = await supabase
          .from('pledges')
          .insert({
            user_id: userId,
            season_year: year,
            charity: CHARITY,
            pledge_type: PLEDGE_TYPE,
            rate_cents: rateCents,
          })

        if (error) throw error
      }

      onComplete?.()
    } catch (err) {
      setError((err as { message?: string } | null)?.message || 'Failed to save pledge')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pledge-grid max-w-2xl mx-auto space-y-6">
      {/* Cause */}
      <div className="flex lg:hidden items-center gap-4 p-5 rounded-xl border border-white/10 bg-white/5">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center text-3xl">
          🎖️
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">Wounded Warrior Project</h3>
          <p className="text-white/60 text-sm">
            You&apos;ll donate a fixed amount for every push-up you complete in July.
          </p>
        </div>
      </div>

      <div className="pledge-rate">
        <div className="text-center mb-5">
          <h2 className="font-bebas text-4xl text-liberty-gold mb-2 board-title">Set Your Rate</h2>
          <p className="text-white/60">How much per push-up completed?</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {RATE_PRESETS.map((r) => (
            <button
              key={r.cents}
              aria-pressed={rateCents === r.cents && !customRate}
              onClick={() => handleRateChange(r.cents)}
              className={`py-4 rounded-xl font-bold text-lg transition-all ${
                rateCents === r.cents && !customRate
                  ? 'bg-liberty-gold text-liberty-dark scale-105'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="relative mt-3">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 text-lg">$</span>
          <input
            type="number"
            step="0.01"
            min="0.01"
            max="100"
            aria-label="Custom amount in dollars per push-up"
            placeholder="Custom amount"
            value={customRate}
            onChange={(e) => handleCustomRateChange(e.target.value)}
            className="w-full py-4 pl-8 pr-4 rounded-xl bg-white/10 border border-white/20 text-white text-lg focus:border-liberty-gold focus:outline-none"
          />
        </div>
      </div>

      <section className="standings-panel pledge-estimate hidden lg:block" aria-live="polite">
        <h2 className="font-bebas">Your estimated pledge</h2>
        <div className="font-bebas text-7xl my-4 text-liberty-gold">{projected(1776)}</div>
        <p className="text-white/70 mb-5">{valid ? `$${(rateCents / 100).toFixed(2)} × 1,776 official push-ups` : 'Enter $0.01 to $100 with up to two decimal places.'}</p>
        {[500, 1000, 2000].map(reps => <div key={reps} className="board-stat">
          <span>{reps.toLocaleString()} push-ups</span><span>{projected(reps)}</span>
        </div>)}
        <p className="text-white/70 text-sm mt-6">You’ll donate directly to Wounded Warrior Project based on your final July total.</p>
      </section>
      <div className="lg:hidden p-6 rounded-xl bg-gradient-to-br from-liberty-blue/20 to-liberty-red/20 border border-white/10 text-center">
        <div className="text-white/60 mb-1">If you complete all 1,776 push-ups</div>
        <div className="font-bebas text-6xl text-liberty-gold leading-none">{projected(1776)}</div>
        <div className="text-white/50 text-sm mt-2">
          {valid ? `$${(rateCents / 100).toFixed(2)} × 1,776 push-ups → Wounded Warrior Project` : 'Choose a valid rate to see your projection.'}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-500/20 border border-red-500/50 text-red-300 text-center">
          {error}
        </div>
      )}

      <button
        onClick={savePledge}
        disabled={saving || !valid}
        className="w-full btn-gold py-4 text-lg disabled:opacity-50"
      >
        {saving ? 'Saving...' : existingPledge ? 'Update Pledge' : `Confirm my ${year} pledge`}
      </button>

      <p className="text-center text-white/40 text-sm lg:hidden">
        This is an honor-system pledge. At the end of July, we&apos;ll show you your total and link to donate directly.
      </p>
    </div>
  )
}
