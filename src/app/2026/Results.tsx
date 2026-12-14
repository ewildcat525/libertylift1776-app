'use client'

import { useState } from 'react'
import { daily, standings } from '@/lib/record2026'
import styles from './review.module.css'
// Simplified Albers outlines from us-atlas states-albers-10m (2017 Census).
import outlines from './assets/states.json'

const pageSize = 6

export function StateBattle() {
  const [selected, setSelected] = useState(0)
  const start = Math.floor(selected / pageSize) * pageSize
  const current = standings[selected]
  return (
    <section className={styles.battle} id="states" aria-labelledby="state-title">
      <div className={styles.wrap}>
        <div>
          <p className={styles.kicker}>July 2026 standings</p>
          <h2 id="state-title">State battle</h2>
          <p>Georgia took first place, beating North Carolina by 12,402 push-ups.</p>
          <svg viewBox="0 0 975 610" aria-hidden="true" className={styles.map}>
            {Object.entries(outlines).map(([name, d]) => {
              const index = standings.findIndex(state => state.name === name)
              if (index < 0) return <path key={name} d={d} />
              return (
                <path key={name} d={d} data-active={index === selected} onClick={() => setSelected(index)}>
                  <title>{`${name} · ${standings[index].reps.toLocaleString('en-US')} push-ups`}</title>
                </path>
              )
            })}
          </svg>
          <p className={styles.selection} aria-live="polite">
            <b>#{selected + 1} {current.name}</b> {current.reps.toLocaleString('en-US')} push-ups
          </p>
        </div>
        <div className={styles.board}>
          <div className={styles.columns}><span>Rank</span><span>State</span><span>Active</span><span>Push-ups</span></div>
          {standings.slice(start, start + pageSize).map((state, index) => (
            <button type="button" key={state.name} aria-pressed={selected === start + index}
              aria-label={`Rank ${start + index + 1}, ${state.name}, ${state.athletes} active, ${state.reps} push-ups`}
              onClick={() => setSelected(start + index)}>
              <span>{String(start + index + 1).padStart(2, '0')}</span>
              <strong>{state.name}</strong>
              <span>{state.athletes}</span>
              <strong>{state.reps.toLocaleString('en-US')}</strong>
            </button>
          ))}
          <div className={styles.pager}>
            <span>{start + 1}–{start + pageSize} of {standings.length} states</span>
            <button type="button" aria-label="Previous states" disabled={start === 0} onClick={() => setSelected(start - pageSize)}>←</button>
            <button type="button" aria-label="Next states" disabled={start + pageSize >= standings.length} onClick={() => setSelected(start + pageSize)}>→</button>
          </div>
        </div>
      </div>
    </section>
  )
}

const peak = Math.max(...daily)

export function DailyChart() {
  const [day, setDay] = useState(daily.length - 1)
  const count = daily[day].toLocaleString('en-US')
  const cumulative = daily.slice(0, day + 1).reduce((sum, value) => sum + value, 0).toLocaleString('en-US')
  return (
    <section id="daily" className={styles.daily} aria-labelledby="daily-heading">
      <div className={styles.wrap}>
        <div>
          <p className={styles.kicker}>Day by day</p>
          <h2 id="daily-heading">The final push</h2>
          <p>July 31 was the biggest day of the challenge. Together, we logged {peak.toLocaleString('en-US')} push-ups in a single day.</p>
          <span className={styles.hint}>Select a bar to see that day’s results.</span>
        </div>
        <div className={styles.chart}>
          <div className={styles.readout}>
            <strong>July {day + 1}</strong>
            <span>{count} push-ups</span>
            <span>{cumulative} total</span>
          </div>
          <div className={styles.bars}>
            {daily.map((value, i) => (
              <span key={i} data-selected={day === i} style={{ height: `${value / peak * 100}%` }} />
            ))}
            <input aria-label="Explore daily push-ups" type="range" min="1" max={daily.length} value={day + 1}
              onChange={e => setDay(e.target.valueAsNumber - 1)}
              aria-valuetext={`July ${day + 1}, ${count} push-ups, ${cumulative} total`} />
          </div>
          <div className={styles.axis}><span>Jul 1</span><span>Jul 11</span><span>Jul 21</span><span>Jul 31</span></div>
        </div>
      </div>
    </section>
  )
}
