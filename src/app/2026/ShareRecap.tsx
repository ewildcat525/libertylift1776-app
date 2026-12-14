'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './review.module.css'

export default function ShareRecap({ title, url, text }: Required<Pick<ShareData, 'title' | 'url' | 'text'>>) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (status === 'manual') field.current?.select()
    if (status !== 'copied') return
    const timer = setTimeout(() => setStatus('idle'), 2500)
    return () => clearTimeout(timer)
  }, [status])

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url })
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      setStatus('manual')
      field.current?.select()
    }
  }

  return (
    <div className={styles.share}>
      <button type="button" onClick={share}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2" />
        </svg>
        <span aria-live="polite">{status === 'copied' ? 'Link copied' : 'Share recap'}</span>
      </button>
      {status === 'manual' && (
        <input ref={field} aria-label="Copy this link" readOnly value={url} onFocus={e => e.target.select()}
          onBlur={() => setStatus('idle')} onKeyDown={e => { if (e.key === 'Escape') setStatus('idle') }} />
      )}
    </div>
  )
}
