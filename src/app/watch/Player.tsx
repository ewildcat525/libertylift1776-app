'use client'

import { useRef, useState } from 'react'
import styles from './watch.module.css'

export default function Player({ src }: { src: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <div className={styles.player}>
      <video ref={video} src={src} poster="/media/libertylift-2027-poster.jpg" playsInline
        controls preload="metadata" aria-label="Liberty Lift 1776 trailer for 2027"
        onPlay={() => setStarted(true)} onError={() => setFailed(true)} />
      {!started && !failed && (
        <button aria-label="Play the 2027 trailer" onClick={() => {
          video.current?.play().catch(() => setFailed(true))
        }}>
          <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
            <path d="M2 1 25 15 2 29Z" fill="currentColor" />
          </svg>
        </button>
      )}
      {failed && <a href={src}>Open the MP4</a>}
    </div>
  )
}
