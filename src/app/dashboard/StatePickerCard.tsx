'use client'

// Reps only count for a state, so a patriot without one (a Google sign-up
// whose saved signup was lost) picks it here before the log card appears.
import { useState } from 'react'
import { US_STATES, isValidStateCode, type createClient, type Profile } from '@/lib/supabase'

const STATE_OPTIONS = Object.entries(US_STATES).sort((a, b) => a[1].localeCompare(b[1]))

interface StatePickerCardProps {
  supabase: ReturnType<typeof createClient>
  userId: string
  onProfileChange: (profile: Profile) => void
}

export default function StatePickerCard({ supabase, userId, onProfileChange }: StatePickerCardProps) {
  const [stateCode, setStateCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValidStateCode(stateCode)) return
    setSaving(true)
    setError(null)
    const { data, error: updateError } = await supabase
      .from('profiles')
      .update({ state_code: stateCode })
      .eq('id', userId)
      .select()
      .single()
    setSaving(false)
    if (updateError || !data) {
      setError('Could not save your state. Please try again.')
      return
    }
    onProfileChange(data)
  }

  return (
    <form onSubmit={save} className="card p-8 mb-8 text-center" aria-labelledby="pick-state-title">
      <h2 id="pick-state-title" className="font-bebas text-3xl text-liberty-red mb-2">PICK YOUR STATE</h2>
      <p className="text-sm text-white/70 mb-5">Every rep counts for a state. Pick yours to start logging.</p>
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-center max-w-xl mx-auto">
        <label htmlFor="pick-state" className="sr-only">State</label>
        <select
          id="pick-state"
          value={stateCode}
          onChange={(e) => setStateCode(e.target.value)}
          className="input flex-1 w-full"
          required
        >
          <option value="" disabled>Choose a state</option>
          {STATE_OPTIONS.map(([code, name]) => (
            <option key={code} value={code}>{name}</option>
          ))}
        </select>
        <button type="submit" disabled={saving || !stateCode} className="btn-gold px-8 py-3 disabled:opacity-50 w-full sm:w-auto">
          {saving ? 'Saving…' : 'Save state'}
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-red-300" role="alert">{error}</p>}
    </form>
  )
}
