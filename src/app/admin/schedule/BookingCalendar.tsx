'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { addAvailabilityBlock, deleteAvailabilityBlock } from './actions'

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
type ModalTab = 'shoots' | 'block'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

const HATCH_STYLE = {
  backgroundImage:
    'repeating-linear-gradient(-45deg, rgba(251,113,133,0.12), rgba(251,113,133,0.12) 6px, transparent 6px, transparent 14px)',
} as const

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
  return `${start}–${formatColomboTime(endIso)}`
}

function formatDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return dateKey
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return dateKey
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function getPillClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'bg-[#34D399]/15 text-[#34D399] border-[#34D399]/30'
    case 'pending':
    case 'quoted':
      return 'bg-[#FBBF24]/15 text-[#FBBF24] border-[#FBBF24]/30'
    case 'completed':
      return 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30'
    case 'cancelled':
    case 'rejected':
      return 'bg-[#141416] text-[#9E9EA8] border-[#2A2A32] line-through opacity-70'
    default:
      return 'bg-[#141416] text-[#9E9EA8] border-[#2A2A32]'
  }
}

function getDotClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'bg-[#34D399]'
    case 'pending':
    case 'quoted':
      return 'bg-[#FBBF24]'
    case 'completed':
      return 'bg-[#38BDF8]'
    default:
      return 'bg-[#9E9EA8]'
  }
}

export default function BookingCalendar({
  bookings,
  blocks,
}: BookingCalendarProps) {
  const router = useRouter()
  const todayKey = getTodayColomboKey()
  const [todayYear, todayMonth] = todayKey.split('-').map(Number)

  const [viewYear, setViewYear] = useState(todayYear || 2026)
  const [viewMonth, setViewMonth] = useState((todayMonth || 1) - 1)
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey)
  const [hoveredDateKey, setHoveredDateKey] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<ModalTab>('shoots')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [showCancelled, setShowCancelled] = useState(false)

  // Modal block form state
  const [blockTitle, setBlockTitle] = useState('')
  const [blockFullDay, setBlockFullDay] = useState(true)
  const [blockStart, setBlockStart] = useState('09:00')
  const [blockEnd, setBlockEnd] = useState('17:00')
  const [blockReason, setBlockReason] = useState('')
  const [modalFeedback, setModalFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isSavingBlock, setIsSavingBlock] = useState(false)
  const [deletingBlockId, setDeletingBlockId] = useState<string | null>(null)

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return bookings.filter((b) => {
      const s = b.status.toLowerCase()
      if (!showCancelled && (s === 'cancelled' || s === 'rejected')) {
        return false
      }
      if (statusFilter !== 'all' && s !== statusFilter) return false
      if (q) {
        const hay = `${b.client_name} ${b.service_name} ${b.event_title ?? ''} ${b.location}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [bookings, searchQuery, statusFilter, showCancelled])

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
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate()
  const totalCells = Math.ceil((firstDayOfMonth + daysInMonth) / 7) * 7
  const trailingCount = totalCells - (firstDayOfMonth + daysInMonth)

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
    const key = getTodayColomboKey()
    const [y, m] = key.split('-').map(Number)
    if (y && m) {
      setViewYear(y)
      setViewMonth(m - 1)
      setSelectedDateKey(key)
    }
  }

  function openDateModal(dateKey: string) {
    setSelectedDateKey(dateKey)
    setModalFeedback(null)
    setModalTab('shoots')
    setModalOpen(true)
  }

  async function handleModalAddBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setModalFeedback(null)
    setIsSavingBlock(true)
    try {
      const startTime = blockFullDay
        ? `${selectedDateKey}T00:00`
        : `${selectedDateKey}T${blockStart}`
      const endTime = blockFullDay
        ? `${selectedDateKey}T23:59`
        : `${selectedDateKey}T${blockEnd}`
      const result = await addAvailabilityBlock({
        title: blockTitle,
        start_time: startTime,
        end_time: endTime,
        reason: blockReason,
      })
      if (!result.success) {
        setModalFeedback({ type: 'error', text: result.error })
        return
      }
      setBlockTitle('')
      setBlockReason('')
      setModalFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setModalFeedback({ type: 'error', text: 'Failed to save block.' })
    } finally {
      setIsSavingBlock(false)
    }
  }

  async function handleModalDeleteBlock(id: string) {
    setModalFeedback(null)
    setDeletingBlockId(id)
    try {
      const result = await deleteAvailabilityBlock(id)
      if (!result.success) {
        setModalFeedback({ type: 'error', text: result.error })
        return
      }
      setModalFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setModalFeedback({ type: 'error', text: 'Failed to delete block.' })
    } finally {
      setDeletingBlockId(null)
    }
  }

  const selectedBookings = bookingsByDate.get(selectedDateKey) ?? []
  const selectedBlocks = blocksByDate.get(selectedDateKey) ?? []

  return (
    <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-4 sm:p-6 space-y-5">
      {/* Search + Month Controls + Status Filters + Legend */}
      <div className="space-y-4">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E9EA8]"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter shoots by client, category, or venue..."
            className="w-full rounded-full border border-[#2A2A32] bg-[#141416] py-2 pl-9 pr-4 text-xs text-[#EAE6DF] placeholder:text-[#9E9EA8]/70 focus:border-[#D4AF37]/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-[#2A2A32] bg-[#141416]">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="p-1.5 text-[#9E9EA8] hover:text-[#EAE6DF] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="border-l border-[#2A2A32] p-1.5 text-[#9E9EA8] hover:text-[#EAE6DF] transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <button
                type="button"
                onClick={goToday}
                className="rounded-lg border border-[#2A2A32] bg-[#141416] px-3 py-1.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 transition-colors cursor-pointer"
              >
                Today
              </button>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-[#EAE6DF]">
              {monthLabel}
            </h2>
          </div>

          <div className="space-y-2.5 lg:text-right">
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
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
                          ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#E5B94C]'
                          : 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8] hover:text-[#EAE6DF]'
                      }`}
                    >
                      {filter}
                    </button>
                  )
                }
              )}
              <label className="ml-1 inline-flex items-center gap-2 rounded-lg border border-[#2A2A32] bg-[#141416] px-3 py-1.5 text-xs text-[#9E9EA8] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showCancelled}
                  onChange={(e) => setShowCancelled(e.target.checked)}
                  className="accent-[#D4AF37]"
                />
                Show cancelled
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#9E9EA8] lg:justify-end">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                Confirmed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
                Pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#FB7185]" />
                Unavailable
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Calendar Grid Wrapper */}
      <div className="overflow-x-auto md:overflow-visible pb-1">
        <div className="min-w-[680px] space-y-2">
          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-2 pt-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[11px] font-semibold uppercase tracking-wider text-[#9E9EA8]"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Rounded Dark Tile Grid */}
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div
                key={`prev-${idx}`}
                className="min-h-[96px] sm:min-h-[112px] lg:min-h-[124px] rounded-xl border border-[#2A2A32]/60 bg-[#141416]/50 p-2 text-xs font-mono text-[#9E9EA8]/40"
              >
                {prevMonthDays - firstDayOfMonth + idx + 1}
              </div>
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
          const isBlocked = dayBlocks.length > 0
          const isHovered =
            hoveredDateKey === dateKey &&
            (dayBlocks.length > 0 || dayBookings.length > 0)
          const colIdx = (firstDayOfMonth + idx) % 7
          const rowIdx = Math.floor((firstDayOfMonth + idx) / 7)
          const alignPreviewRight = colIdx >= 4
          const showPreviewAbove = rowIdx >= 3

          return (
            <div
              key={dateKey}
              className={`relative ${isHovered ? 'z-40' : 'z-0'}`}
              onMouseEnter={() => setHoveredDateKey(dateKey)}
              onMouseLeave={() => setHoveredDateKey(null)}
            >
              <button
                type="button"
                onClick={() => openDateModal(dateKey)}
                onFocus={() => setHoveredDateKey(dateKey)}
                onBlur={() => setHoveredDateKey(null)}
                style={isBlocked ? HATCH_STYLE : undefined}
                className={`flex h-full min-h-[96px] sm:min-h-[112px] lg:min-h-[124px] w-full flex-col justify-between rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                  isBlocked
                    ? 'border-[#FB7185]/40 bg-[#141416]'
                    : isSelected
                    ? 'border-[#D4AF37]/70 bg-[#D4AF37]/[0.06]'
                    : 'border-[#2A2A32] bg-[#141416] hover:border-[#D4AF37]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums ${
                      isToday || isSelected
                        ? 'bg-[#D4AF37] text-[#141416]'
                        : isBlocked
                        ? 'text-[#FB7185]'
                        : 'text-[#EAE6DF]'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {isBlocked && (
                    <span className="hidden sm:inline-flex rounded border border-[#FB7185]/30 bg-[#141416]/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#FB7185]">
                      Unavailable
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-1 w-full">
                  {dayBlocks.slice(0, 1).map((block) => (
                    <div
                      key={block.id}
                      className="truncate rounded-md border border-[#FB7185]/30 bg-[#141416]/90 px-1.5 py-0.5 text-[10px] font-medium text-[#EAE6DF]"
                    >
                      {block.reason || 'Unavailable'}
                    </div>
                  ))}
                  {dayBookings.slice(0, isBlocked ? 1 : 2).map((b) => (
                    <div
                      key={b.id}
                      className={`flex items-center gap-1 truncate rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums ${getPillClass(
                        b.status
                      )}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${getDotClass(
                          b.status
                        )}`}
                      />
                      <span className="truncate">
                        {formatColomboTime(b.requested_start)}{' '}
                        {b.client_name.split(' ')[0]}
                      </span>
                    </div>
                  ))}
                  {dayBookings.length > (isBlocked ? 1 : 2) && (
                    <p className="pl-1 font-mono text-[10px] tabular-nums text-[#9E9EA8]">
                      +{dayBookings.length - (isBlocked ? 1 : 2)} more
                    </p>
                  )}
                </div>
              </button>

              {/* Hover / Focus Preview Card */}
              {isHovered && (
                <div
                  className={`pointer-events-none absolute z-50 hidden w-64 rounded-xl border border-[#2A2A32] bg-[#1C1C21] p-3.5 shadow-2xl sm:block ${
                    showPreviewAbove ? 'bottom-full mb-2' : 'top-full mt-2'
                  } ${alignPreviewRight ? 'right-0' : 'left-0'}`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#2A2A32] pb-2">
                    <span className="text-xs font-semibold text-[#EAE6DF]">
                      {formatShortDate(dateKey)}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        isBlocked
                          ? 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
                          : 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                      }`}
                    >
                      {isBlocked ? 'Unavailable' : `${dayBookings.length} Shoot(s)`}
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2 text-[11px]">
                    {dayBlocks.map((block) => (
                      <div
                        key={block.id}
                        className="rounded-lg border border-[#FB7185]/20 bg-[#141416] p-2"
                      >
                        <p className="font-semibold text-[#FB7185]">
                          {block.reason || 'Blocked window'}
                        </p>
                        <p className="mt-0.5 font-mono tabular-nums text-[#9E9EA8]">
                          {formatTimeRange(block.starts_at, block.ends_at)}
                        </p>
                      </div>
                    ))}
                    {dayBookings.slice(0, 3).map((b) => (
                      <div
                        key={b.id}
                        className="rounded-lg border border-[#2A2A32] bg-[#141416] p-2"
                      >
                        <p className="font-semibold text-[#EAE6DF]">
                          {b.client_name}
                        </p>
                        <p className="mt-0.5 font-mono tabular-nums text-[#D4AF37]">
                          {formatTimeRange(b.requested_start, b.requested_end)}
                        </p>
                        <p className="text-[#9E9EA8]">{b.location}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}

            {Array.from({ length: trailingCount }).map((_, idx) => (
              <div
                key={`next-${idx}`}
                className="min-h-[96px] sm:min-h-[112px] lg:min-h-[124px] rounded-xl border border-[#2A2A32]/60 bg-[#141416]/50 p-2 text-xs font-mono text-[#9E9EA8]/40"
              >
                {idx + 1}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Centered Manage Date Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-date-title"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#2A2A32] bg-[#1C1C21] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#2A2A32] px-6 py-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Manage Date
                </p>
                <h3
                  id="manage-date-title"
                  className="mt-0.5 text-lg font-semibold text-[#EAE6DF]"
                >
                  {formatDateHeading(selectedDateKey)}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-[#2A2A32] bg-[#141416] p-1.5 text-[#9E9EA8] hover:text-[#EAE6DF] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex border-b border-[#2A2A32] px-6">
              <button
                type="button"
                onClick={() => setModalTab('shoots')}
                className={`border-b-2 px-1 py-3 mr-6 text-xs font-semibold transition-colors cursor-pointer ${
                  modalTab === 'shoots'
                    ? 'border-[#D4AF37] text-[#E5B94C]'
                    : 'border-transparent text-[#9E9EA8] hover:text-[#EAE6DF]'
                }`}
              >
                Scheduled Shoots
              </button>
              <button
                type="button"
                onClick={() => setModalTab('block')}
                className={`border-b-2 px-1 py-3 text-xs font-semibold transition-colors cursor-pointer ${
                  modalTab === 'block'
                    ? 'border-[#D4AF37] text-[#E5B94C]'
                    : 'border-transparent text-[#9E9EA8] hover:text-[#EAE6DF]'
                }`}
              >
                Block / Unavailable
              </button>
            </div>

            <div className="p-6 space-y-4">
              {modalFeedback && (
                <div
                  role="alert"
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    modalFeedback.type === 'success'
                      ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                      : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
                  }`}
                >
                  {modalFeedback.text}
                </div>
              )}

              {modalTab === 'shoots' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-[#9E9EA8]">
                      Sessions booked for this date.
                    </p>
                    <Link
                      href="/admin/bookings"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-semibold text-[#E5B94C] hover:bg-[#D4AF37]/20 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                      Add Manual Shoot
                    </Link>
                  </div>

                  {selectedBookings.length === 0 ? (
                    <div className="rounded-xl border border-[#2A2A32] bg-[#141416] px-4 py-8 text-center text-xs text-[#9E9EA8]">
                      No shoots scheduled on {formatShortDate(selectedDateKey)}.
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {selectedBookings.map((booking) => (
                        <li
                          key={booking.id}
                          className="rounded-xl border border-[#2A2A32] bg-[#141416] p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#D4AF37]">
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
                          <p className="text-sm font-semibold text-[#EAE6DF]">
                            {booking.client_name}
                          </p>
                          <p className="text-xs text-[#9E9EA8]">
                            {booking.service_name}
                            {booking.event_title
                              ? ` · ${booking.event_title}`
                              : ''}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs text-[#9E9EA8]/80">
                              {booking.location}
                            </span>
                            <Link
                              href={`/admin/bookings/${booking.id}`}
                              className="text-xs font-medium text-[#D4AF37] hover:text-[#E5B94C]"
                            >
                              View &rarr;
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedBlocks.length > 0 && (
                    <ul className="space-y-2">
                      {selectedBlocks.map((block) => (
                        <li
                          key={block.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#FB7185]">
                              {block.reason || 'Unavailable'}
                            </p>
                            <p className="font-mono tabular-nums text-[#EAE6DF]/80">
                              {formatTimeRange(block.starts_at, block.ends_at)}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={deletingBlockId === block.id}
                            onClick={() => handleModalDeleteBlock(block.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FB7185]/40 bg-[#141416] px-2.5 py-1 text-[11px] font-medium text-[#FB7185] hover:bg-[#FB7185]/20 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={handleModalAddBlock} className="space-y-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                        Title <span className="text-[#D4AF37]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={blockTitle}
                        onChange={(e) => setBlockTitle(e.target.value)}
                        placeholder="e.g. Personal Leave / Studio Break"
                        className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 text-xs text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#EAE6DF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blockFullDay}
                        onChange={(e) => setBlockFullDay(e.target.checked)}
                        className="accent-[#D4AF37]"
                      />
                      Full day (00:00 – 23:59)
                    </label>
                    {!blockFullDay && (
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="time"
                          value={blockStart}
                          onChange={(e) => setBlockStart(e.target.value)}
                          className="rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 font-mono text-xs text-[#EAE6DF] [color-scheme:dark]"
                        />
                        <input
                          type="time"
                          value={blockEnd}
                          onChange={(e) => setBlockEnd(e.target.value)}
                          className="rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 font-mono text-xs text-[#EAE6DF] [color-scheme:dark]"
                        />
                      </div>
                    )}
                    <input
                      type="text"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="Optional note..."
                      className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 text-xs text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSavingBlock}
                      className="w-full rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isSavingBlock ? 'Blocking...' : 'Block This Date'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
