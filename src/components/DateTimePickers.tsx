'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight, Clock, Lock } from 'lucide-react'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function formatReadableDate(value: string): string {
  if (!value) return ''
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return value
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`
}

function formatReadableTime(value: string): string {
  if (!value) return ''
  const [hStr, mStr] = value.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return value
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`
}

interface CustomDatePickerProps {
  value: string
  onChange: (nextDate: string) => void
  unavailableDates?: string[]
  id?: string
}

export function CustomDatePicker({
  value,
  onChange,
  unavailableDates = [],
  id = 'preferred-date',
}: CustomDatePickerProps) {
  const today = useMemo(() => new Date(), [])
  const todayKey = useMemo(
    () => toDateKey(today.getFullYear(), today.getMonth(), today.getDate()),
    [today]
  )
  const unavailableSet = useMemo(
    () => new Set(unavailableDates),
    [unavailableDates]
  )

  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => {
    if (value) {
      const [y, m] = value.split('-').map(Number)
      if (y && m) return { year: y, month: m - 1 }
    }
    return { year: today.getFullYear(), month: today.getMonth() }
  })

  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const firstDay = new Date(view.year, view.month, 1).getDay()
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()

  const goPrevMonth = () =>
    setView((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    )
  const goNextMonth = () =>
    setView((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    )

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-all cursor-pointer ${
          open
            ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/25'
            : 'border-white/10 hover:border-[#D4AF37]/60'
        } bg-[#141417] text-white`}
      >
        <span className={value ? 'text-white font-medium' : 'text-zinc-500'}>
          {value ? formatReadableDate(value) : 'Select a date'}
        </span>
        <Calendar className="h-4 w-4 text-[#D4AF37] shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose preferred date"
          className="absolute left-0 top-full z-40 mt-2 w-full min-w-[280px] sm:w-[310px] rounded-2xl border border-white/10 bg-[#1B1B1F] p-4 shadow-2xl shadow-black/50"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#141417] text-neutral-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="font-display text-sm font-semibold text-white">
              {MONTHS[view.month]} {view.year}
            </p>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#141417] text-neutral-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center font-mono text-[10px] uppercase text-zinc-500">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDay }).map((_, idx) => (
              <span key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1
              const key = toDateKey(view.year, view.month, day)
              const isPast = key < todayKey
              const isBooked = unavailableSet.has(key)
              const isSelected = key === value
              const isToday = key === todayKey
              const disabled = isPast || isBooked

              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(key)
                    setOpen(false)
                  }}
                  title={
                    isBooked
                      ? 'Unavailable / already booked'
                      : isPast
                        ? 'Past date'
                        : undefined
                  }
                  className={`relative flex h-9 w-full items-center justify-center rounded-lg text-xs tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[#D4AF37] font-bold text-[#141416] cursor-pointer'
                      : isBooked
                        ? 'bg-red-500/10 text-red-300/60 line-through cursor-not-allowed'
                        : isPast
                          ? 'text-zinc-600 cursor-not-allowed'
                          : isToday
                            ? 'border border-[#D4AF37]/60 text-white hover:bg-[#D4AF37]/20 cursor-pointer'
                            : 'text-neutral-200 hover:bg-white/10 cursor-pointer'
                  }`}
                >
                  {day}
                  {isBooked && (
                    <Lock className="absolute right-0.5 top-0.5 h-2.5 w-2.5 text-red-400/70" />
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-[10px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
              Selected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-500/60" />
              Booked
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

interface CustomTimePickerProps {
  value: string
  onChange: (nextTime: string) => void
  id?: string
}

const TIME_SLOTS: string[] = []
for (let h = 6; h <= 23; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`)
  if (h < 23) {
    TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`)
  }
}

export function CustomTimePicker({
  value,
  onChange,
  id = 'preferred-time',
}: CustomTimePickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-all cursor-pointer ${
          open
            ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/25'
            : 'border-white/10 hover:border-[#D4AF37]/60'
        } bg-[#141417] text-white`}
      >
        <span className={value ? 'text-white font-medium' : 'text-zinc-500'}>
          {value ? formatReadableTime(value) : 'Select a start time'}
        </span>
        <Clock className="h-4 w-4 text-[#D4AF37] shrink-0" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose preferred start time"
          className="absolute right-0 top-full z-40 mt-2 w-full min-w-[260px] rounded-2xl border border-white/10 bg-[#1B1B1F] p-3 shadow-2xl shadow-black/50"
        >
          <p className="mb-2 px-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#D4AF37]">
            Asia/Colombo (IST +05:30)
          </p>
          <div className="grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
            {TIME_SLOTS.map((slot) => {
              const active = slot === value
              return (
                <button
                  key={slot}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(slot)
                    setOpen(false)
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#141416] font-bold'
                      : 'border-white/10 bg-[#141417] text-neutral-200 hover:border-[#D4AF37]/60 hover:text-[#D4AF37]'
                  }`}
                >
                  {formatReadableTime(slot)}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
