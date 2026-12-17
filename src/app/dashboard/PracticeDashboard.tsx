'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { localDateString } from '@/lib/dates'
import { buildChartData } from '@/lib/progress'
import { july, practiceEnd, practiceMonth, practiceProgress, practiceStart, practiceToday } from '@/lib/practice'
import type { PracticeSnapshot } from '@/lib/preseason'
import LogCard from './LogCard'
import StatsCard from './StatsCard'
import SeasonCalendar from './SeasonCalendar'
import ProgressChart from './ProgressChart'

type Props = {
  displayName: string
  preview?: boolean
  sets: PracticeSnapshot['sets']
  busy: boolean
  save: (id: string, reps: number, day: string) => Promise<boolean>
  history: ReactNode
  invite?: ReactNode
}

export default function PracticeDashboard({ displayName, preview, sets, busy, save, history, invite }: Props) {
  const getToday = preview ? localDateString : practiceToday
  const [today, setToday] = useState(getToday)
  const firstDay = preview ? today.slice(0, 4) + '-01-01' : practiceStart
  const [day, setDay] = useState(today)
  const [count, setCount] = useState('')
  const [viewDay, setViewDay] = useState(today)
  const [last, setLast] = useState(0)
  const [message, setMessage] = useState('')
  const pending = useRef<string>()
  const progress = practiceProgress(sets, today)
  const month = practiceMonth(viewDay)
  const charts = buildChartData(progress.totals, month, new Date(today + 'T12:00:00'))
    .filter(point => month.startsOn.slice(0, 8) + String(point.day).padStart(2, '0') <= today)

  useEffect(() => {
    function syncDay() {
      const next = getToday()
      if (next > practiceEnd || next === today) return
      setToday(next)
      setViewDay(value => value === today ? next : value)
      setDay(value => value === today ? next : value)
    }
    const timer = window.setInterval(syncDay, 30000)
    window.addEventListener('focus', syncDay)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', syncDay)
    }
  }, [today, getToday])

  useEffect(() => {
    if (!last) return
    const timer = window.setTimeout(() => setLast(0), 5000)
    return () => clearTimeout(timer)
  }, [last])

  function resetFeedback() {
    pending.current = undefined
    setMessage('')
    setLast(0)
  }

  function selectDay(value: string) {
    resetFeedback()
    setDay(value)
    if (value >= firstDay && value <= today) setViewDay(value)
  }

  async function log() {
    const reps = Number(count)
    if (!Number.isInteger(reps) || reps < 1 || reps > july.perLogCap) return setMessage(`Enter 1 to ${july.perLogCap.toLocaleString()} whole push-ups.`)
    if (!day || day < firstDay || day > today) return setMessage('Choose a date from the start of practice through today.')
    const remaining = july.dailyCap - (progress.totals[day] || 0)
    if (remaining <= 0) return setMessage('Daily limit reached. Choose another date to record earlier sets.')
    if (reps > remaining) return setMessage(`You can log ${remaining} more push-ups for this date.`)
    pending.current ??= crypto.randomUUID()
    if (await save(pending.current, reps, day)) {
      resetFeedback()
      setCount('')
      setLast(reps)
    }
  }

  return (
    <>
      <header className="practice-hero web-dashboard-header mb-6">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <span className="bg-liberty-gold px-3 py-1 text-black font-bold text-xs uppercase tracking-widest">Practice mode</span>
          <span className="text-sm text-white/70">{preview ? 'Demo account' : `Through June 30, ${july.year}`}</span>
        </div>
        <h1 className="app-title text-5xl sm:text-7xl break-words"><span>Welcome back, </span><em>{displayName}</em></h1>
        <p className="text-white/70 mt-2">Your practice history stays private. Everyone starts at zero July 1.</p>
      </header>
      <div className="dashboard-top grid lg:grid-cols-2 lg:gap-x-6">
        <div>
          <LogCard
            practice
            season={{ ...july, startsOn: firstDay, endsOn: today }}
            profile={null} stats={null}
            pushupCount={count} onPushupCountChange={value => { resetFeedback(); setCount(value) }}
            logDate={day} onLogDateChange={selectDay}
            logging={busy} onLog={log} showSuccess={last > 0} lastLogged={last}
            error={message || null} fact={null} onDismissFact={() => {}}
          />
        </div>
        <StatsCard practice={progress} stats={null} season={july} />
        {!preview && history}
      </div>
      {invite}
      {preview && history}
      <div className="dashboard-bottom grid lg:grid-cols-2 lg:gap-x-6">
        <SeasonCalendar season={month} phase="live" dailyLogs={progress.totals} selectedDate={day} practiceToday={today} practiceStart={firstDay}
          onChangeMonth={setViewDay}
          onSelectDate={date => {
            selectDay(date)
            document.getElementById('log-pushups')?.scrollIntoView({ block: 'center' })
          }} />
        <ProgressChart practice season={month} chartData={charts} requiredPerDay={null} />
      </div>
    </>
  )
}
