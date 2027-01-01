import type { Metadata } from 'next'
import Link from 'next/link'
import Player from './Player'
import styles from './watch.module.css'

const title = '2027 Trailer | Liberty Lift 1776'
const description = 'Last July, 24 states logged 357,879 push-ups. Pick your state and join the July 2027 challenge.'
const images = [{ url: '/email/launch-2027-video.jpg', width: 1200, height: 712, alt: '2027 Trailer' }]
export const metadata: Metadata = {
  title, description,
  openGraph: { title, description, url: '/watch', images },
  twitter: { card: 'summary_large_image', title, description, images },
}

export default function WatchPage() {
  const preview = process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development'

  return (
    <main className={styles.watch}>
      <div className={styles.column}>
        <header className={styles.header}>
          <Link href="/" className={styles.brand}>Liberty Lift <span>/</span> 1776</Link>
          <span>Year Two · 0:36</span>
        </header>
        <Player src="/media/libertylift-2027-hype.mp4" />
        <p className={styles.goal}>1,776 push-ups · July 1–31, 2027</p>
        <div className={styles.actions}>
          <Link href="/signup">Join for free</Link>
          <Link href="/login">Sign in</Link>
        </div>
        {preview && <nav className={styles.preview} aria-label="Preview tools">
          <a href="/watch/email">Interest list email</a>
          <a href="/watch/email?audience=returning">Returning participant email</a>
        </nav>}
      </div>
    </main>
  )
}
