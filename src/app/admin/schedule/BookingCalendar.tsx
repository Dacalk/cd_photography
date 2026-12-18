'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'

export interface CalendarBookingItem {
  id: string
  client_name: string
  service_name: string
  event_title: string | null
  requested_start: string
  requested_end: string | null
  location: string
  status: string
}

export interface CalendarBlockItem {
  id: string
  starts_at: string
  ends_at: string
  reason: string | null
}

interface BookingCalendarProps {
  bookings: CalendarBookingItem[]
  blocks: CalendarBlockItem[]
}

type StatusFilter = 'all' | 'confirmed' | 'pending' | 'completed'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function getColomboDateKey(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function getTodayColomboKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function formatColomboTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Time TBD'
  return new Intl.DateTimeFormat('en-LK', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function formatTimeRange(startIso: string, endIso: string | null): string {
  const start = formatColomboTime(startIso)
  if (!endIso) return start
  const end = formatColomboTime(endIso)
  return `${start}–${end}`
}

function formatDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return dateKey
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('en-LK', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function getPillClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
    case 'pending':
    case 'quoted':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
    case 'completed':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
    case 'cancelled':
    case 'rejected':
      return 'bg-stone-200/70 dark:bg-neutral-800/70 text-stone-500 dark:text-neutral-500 border-stone-300 dark:border-neutral-700 line-through opacity-70'
    default:
      return 'bg-stone-100 dark:bg-neutral-800 text-stone-700 dark:text-neutral-300 border-stone-300 dark:border-neutral-700'
  }
}

export default function BookingCalendar({
  bookings,
  blocks,
}: BookingCalendarProps) {
  const todayKey = getTodayColomboKey()
  const [todayYear, todayMonth] = todayKey.split('-').map(Number)

  const [viewYear, setViewYear] = useState(todayYear || 2026)
  const [viewMonth, setViewMonth] = useState((todayMonth || 1) - 1) // 0-indexed
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [showCancelled, setShowCancelled] = useState(false)

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const s = b.status.toLowerCase()
      if (!showCancelled && (s === 'cancelled' || s === 'rejected')) {
        return false
      }
      if (statusFilter === 'all') return true
      return s === statusFilter
    })
  }, [bookings, statusFilter, showCancelled])

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, CalendarBookingItem[]>()
    for (const b of filteredBookings) {
      const key = getColomboDateKey(b.requested_start)
      if (!key) continue
      const list = map.get(key) ?? []
      list.push(b)
      map.set(key, list)
    }
    for (const [key, list] of map.entries()) {
      list.sort(
        (a, b) =>
          new Date(a.requested_start).getTime() -
          new Date(b.requested_start).getTime()
      )
      map.set(key, list)
    }
    return map
  }, [filteredBookings])

  const blocksByDate = useMemo(() => {
    const map = new Map<string, CalendarBlockItem[]>()
    for (const block of blocks) {
      const key = getColomboDateKey(block.starts_at)
      if (!key) continue
      const list = map.get(key) ?? []
      list.push(block)
      map.set(key, list)
    }
    return map
  }, [blocks])

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(viewYear, viewMonth, 1))

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1)
      setViewMonth(11)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1)
      setViewMonth(0)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  function goToday() {
    const [y, m] = getTodayColomboKey().split('-').map(Number)
    if (y && m) {
      setViewYear(y)
      setViewMonth(m - 1)
      setSelectedDateKey(getTodayColomboKey())
    }
  }

  const selectedBookings = bookingsByDate.get(selectedDateKey) ?? []
  const selectedBlocks = blocksByDate.get(selectedDateKey) ?? []

  return (
    <section className="space-y-5">
      {/* Toolbar: Month Controls + Status Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-4 sm:p-5">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="rounded-lg border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-sm text-stone-700 dark:text-neutral-200 hover:border-amber-500/50 cursor-pointer"
            >
              &larr;
            </button>
            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-neutral-200 hover:border-amber-500/50 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="rounded-lg border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-sm text-stone-700 dark:text-neutral-200 hover:border-amber-500/50 cursor-pointer"
            >
              &rarr;
            </button>
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-neutral-100">
            {monthLabel}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'confirmed', 'pending', 'completed'] as const).map(
            (filter) => {
              const active = statusFilter === filter
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setStatusFilter(filter)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-500/50 bg-amber-400/15 text-amber-800 dark:text-amber-300'
                      : 'border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-100'
                  }`}
                >
                  {filter}
                </button>
              )
            }
          )}
          <label className="ml-1 inline-flex items-center gap-1.5 text-xs text-stone-600 dark:text-neutral-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="accent-amber-400"
            />
            Show cancelled
          </label>
        </div>
      </div>

      {/* Calendar Grid + Selected-Date Detail Panel */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-stone-200 dark:border-neutral-800 bg-stone-100/80 dark:bg-neutral-950/60">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-neutral-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="min-h-[84px] sm:min-h-[104px] border-b border-r border-stone-200/70 dark:border-neutral-800/70 bg-stone-50/60 dark:bg-neutral-950/30"
              />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1
              const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(
                2,
                '0'
              )}-${String(dayNum).padStart(2, '0')}`
              const dayBookings = bookingsByDate.get(dateKey) ?? []
              const dayBlocks = blocksByDate.get(dateKey) ?? []
              const isToday = dateKey === todayKey
              const isSelected = dateKey === selectedDateKey

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(dateKey)}
                  className={`min-h-[84px] sm:min-h-[104px] p-1.5 sm:p-2 border-b border-r border-stone-200/70 dark:border-neutral-800/70 text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400/10 dark:bg-amber-400/10'
                      : 'hover:bg-stone-100/70 dark:hover:bg-neutral-800/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday
                          ? 'ring-2 ring-amber-400 bg-amber-400 text-neutral-950'
                          : isSelected
                          ? 'bg-stone-900 dark:bg-neutral-100 text-white dark:text-neutral-950'
                          : 'text-stone-700 dark:text-neutral-300'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayBlocks.length > 0 && (
                      <span
                        title="Blocked window"
                        className="h-2 w-2 rounded-full bg-red-400"
                      />
                    )}
                  </div>

                  {/* Desktop compact pills */}
                  <div className="hidden sm:flex flex-col gap-1 w-full">
                    {dayBookings.slice(0, 2).map((b) => (
                      <span
                        key={b.id}
                        className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${getPillClass(
                          b.status
                        )}`}
                      >
                        {formatTimeRange(b.requested_start, b.requested_end)}{' '}
                        {b.client_name.split(' ')[0]}
                      </span>
                    ))}
                    {dayBookings.length > 2 && (
                      <span className="text-[10px] font-medium text-stone-500 dark:text-neutral-400 pl-1">
                        +{dayBookings.length - 2} more
                      </span>
                    )}
                  </div>

                  {/* Mobile dot indicators */}
                  {dayBookings.length > 0 && (
                    <div className="flex sm:hidden items-center gap-1 mt-auto">
                      {dayBookings.slice(0, 3).map((b) => (
                        <span
                          key={b.id}
                          className={`h-1.5 w-1.5 rounded-full ${
                            b.status.toLowerCase() === 'confirmed'
                              ? 'bg-emerald-500'
                              : b.status.toLowerCase() === 'pending'
                              ? 'bg-amber-400'
                              : 'bg-sky-400'
                          }`}
                        />
                      ))}
                      {dayBookings.length > 3 && (
                        <span className="text-[9px] text-stone-500 dark:text-neutral-400">
                          +{dayBookings.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Selected-Date Time-Period Detail Panel */}
        <aside className="lg:col-span-4 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 sm:p-6 space-y-4">
          <div className="border-b border-stone-200 dark:border-neutral-800 pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-600 dark:text-amber-400">
              Selected Date
            </p>
            <h3 className="mt-1 text-base font-semibold text-stone-900 dark:text-neutral-100">
              {formatDateHeading(selectedDateKey)}
            </h3>
          </div>

          {selectedBlocks.length > 0 && (
            <div className="space-y-2">
              {selectedBlocks.map((block) => (
                <div
                  key={block.id}
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs"
                >
                  <p className="font-semibold text-red-600 dark:text-red-300">
                    Blocked: {formatTimeRange(block.starts_at, block.ends_at)}
                  </p>
                  {block.reason && (
                    <p className="mt-0.5 text-red-500/90 dark:text-red-200/80">
                      {block.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {selectedBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/50 p-6 text-center">
              <p className="text-sm font-medium text-stone-700 dark:text-neutral-300">
                Open / Available all day
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-neutral-500">
                No bookings scheduled for this date.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {selectedBookings.map((booking) => (
                <li
                  key={booking.id}
                  className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/60 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {formatTimeRange(
                        booking.requested_start,
                        booking.requested_end
                      )}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${getPillClass(
                        booking.status
                      )}`}
                    >
                      {booking.status}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                      {booking.client_name}
                    </p>
                    <p className="text-xs text-stone-600 dark:text-neutral-400">
                      {booking.service_name}
                      {booking.event_title ? ` • ${booking.event_title}` : ''}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-neutral-500 mt-0.5">
                      {booking.location}
                    </p>
                  </div>
                  <div className="pt-1">
                    <Link
                      href={`/admin/bookings/${booking.id}`}
                      className="inline-flex items-center text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
                    >
                      View Booking &rarr;
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  )
}
