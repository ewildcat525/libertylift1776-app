import type { Metadata } from 'next'
import localFont from 'next/font/local'
import Image from 'next/image'
import Link from 'next/link'
import { CHARITY_DONATE_URLS } from '@/lib/charities'
import { siteUrl } from '@/lib/site'
import { RECORD_2026 as R, daily, fmt } from '@/lib/record2026'
import { DailyChart, StateBattle } from './Results'
import Notify2027 from './Notify2027'
import ShareRecap from './ShareRecap'
import styles from './review.module.css'

const total = fmt(R.pushups)
const donation = `$${fmt(R.wwpDollars)}`

const anton = localFont({ src: './assets/anton.woff2', variable: '--anton' })
const title = 'Liberty Lift 1776 | 2026 Year in Review'
const description = `${R.enlisted} patriots. ${R.states} states. ${total} push-ups in July. Together we raised ${donation} for Wounded Warrior Project.`
const url = `${siteUrl}/2026`
const image = { url: '/2026-year-in-review.jpg', width: 1200, height: 630, alt: `Liberty Lift 1776 — 2026 Year in Review. ${total} push-ups.` }
const share = { title, text: description, url }

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, siteName: 'Liberty Lift 1776', type: 'website', images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

function Brand() {
  return (
    <Link href="/" className={styles.brand} aria-label="Liberty Lift 1776 home">
      <svg width="43" height="30" viewBox="0 0 43 30" fill="currentColor" aria-hidden="true">
        <path d="M10 0l2.5 6.2 6.7.4-5.2 4.3 1.7 6.5L10 13.8l-5.7 3.6L6 10.9.8 6.6l6.7-.4z"/>
        <path fill="var(--red)" d="M22 3h21l-2 5H20zm-3 9h20l-2 5H17zM3 21h32l-2 5H1z"/>
      </svg>
      <span>Liberty Lift <b>1776</b></span>
    </Link>
  )
}

const stats = [
  { value: R.enlisted, label: 'Patriots enlisted', icon: <><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 3a4 4 0 0 1 0 8m2 3a5 5 0 0 1 4 5v2"/></> },
  { value: R.states, label: 'States represented', icon: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.75"/></> },
  { value: R.finishers, label: 'Finished all 1,776', icon: <path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H2q0 7 6 7m9-7h5q0 7-6 7m-4 2v5m-5 2h10m-8 0 3-3 3 3"/> },
  { value: donation, label: 'For Wounded Warrior Project', icon: <path d="M12 21 3.6 12.6A5.7 5.7 0 0 1 12 5a5.7 5.7 0 0 1 8.4 7.6Z"/> },
]

const awards = [
  { title: 'The Crown', detail: 'MDLifterCannon7 of Maryland led the nation.', result: '17,315', unit: 'push-ups' },
  { title: 'Final Push', detail: 'MDLifterCannon7 also set the pace on July 31.', result: '4,265', unit: 'in one day' },
  { title: 'Iron Streak', detail: 'Logged push-ups on all 31 days of July.', result: '27', unit: 'patriots' },
  { title: 'Rally Cry', detail: 'Zenglert of Georgia brought in the most recruits.', result: '11', unit: 'recruits' },
]

export default function Record2026Page() {
  return (
    <main className={`${styles.review} ${anton.variable}`} id="top">
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Brand />
          <nav aria-label="Year in review">
            <a href="#states">State battle</a>
            <a href="#awards">Awards</a>
            <a href="#impact">Impact</a>
          </nav>
          <ShareRecap {...share} />
        </div>
      </header>

      <section className={styles.hero} aria-labelledby="review-title">
        <Image src="/2026-pushup.webp" alt="" fill unoptimized priority className={styles.photo} />
        <div className={styles.wrap}>
          <h1 id="review-title">
            <span className={styles.kicker}><span aria-hidden="true">★ ★ ★</span> 2026 Year in Review</span>
            <span className={styles.display}>{total} <span>Push-ups</span></span>
          </h1>
          <p>In July, {R.enlisted} patriots joined our first public challenge. <strong>1,776 push-ups in {daily.length} days.</strong></p>
          <div className={styles.actions}>
            <a href="#states" className={styles.cta}>Explore results <span aria-hidden="true">↓</span></a>
            <a href="#next-year" className={styles.textLink}>Join us in 2027 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </section>

      <section className={styles.stats} aria-label="July 2026 results">
        <ul className={styles.wrap}>
          {stats.map(stat => (
            <li key={stat.label}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{stat.icon}</svg>
              <div><strong>{stat.value}</strong><span>{stat.label}</span></div>
            </li>
          ))}
        </ul>
      </section>

      <StateBattle />
      <DailyChart />

      <section className={styles.awards} id="awards" aria-labelledby="awards-heading">
        <div className={styles.wrap}>
          <div>
            <p className={styles.kicker}>2026 Awards</p>
            <h2 id="awards-heading">Hall of Honor</h2>
            <ul>
              {awards.map(award => (
                <li key={award.title}>
                  <div><h3>{award.title}</h3><p>{award.detail}</p></div>
                  <div><strong>{award.result}</strong><span>{award.unit}</span></div>
                </li>
              ))}
            </ul>
            <Link className={styles.textLink} href="/finale">Enter the Hall of Honor <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <section className={styles.impact} id="impact" aria-labelledby="impact-heading">
        <div className={styles.wrap}>
          <div>
            <p className={styles.kicker}>Community impact</p>
            <strong>{donation}</strong>
          </div>
          <div>
            <h2 id="impact-heading">For Wounded Warrior Project</h2>
            <p>Thank you to everyone who donated through our campaign. Every donation went directly to Wounded Warrior Project.</p>
            <a className={styles.textLink} href={CHARITY_DONATE_URLS.wounded_warrior} target="_blank" rel="noopener noreferrer">
              See the official campaign <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>

      <section className={styles.next} id="next-year" aria-labelledby="next-heading">
        <div className={styles.wrap}>
          <p className={styles.kicker}>July 1–31, 2027</p>
          <h2 id="next-heading">Your turn in 2027.</h2>
          <Notify2027 />
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <Brand />
          <a href="#top" className={styles.textLink}>Back to top <span aria-hidden="true">↑</span></a>
          <ShareRecap {...share} />
        </div>
      </footer>
    </main>
  )
}
