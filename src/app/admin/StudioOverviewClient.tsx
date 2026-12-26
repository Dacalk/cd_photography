'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { SocialMetricRow } from './SocialAnalyticsSection'
import { syncMetaSocialMetrics } from './social-actions'
import { toggleTestimonialFeatured } from './feedbacks/actions'

export interface OverviewBookingRow {
  id: string
  client_name: string
  category: string
  event_title: string | null
  venue: string
  requested_start: string
  requested_end?: string | null
  status: string
  created_at: string
}

export interface OverviewPaymentRow {
  id: string
  booking_id: string
  amount: number
  payment_method: string
  reference_no: string | null
  paid_at: string
  client_name: string
  event_title: string | null
}

export interface OverviewExpenseRow {
  id: string
  amount: number
  expense_date: string
  category: string
  description: string
}

export interface OverviewBlockRow {
  id: string
  starts_at: string
  ends_at: string
  reason: string | null
}

export interface OverviewTestimonialRow {
  id: string
  client_name: string
  shoot_type: string
  rating: number
  feedback: string
  event_location: string | null
  is_featured: boolean
  created_at: string
}

export interface StudioOverviewProps {
  userEmail: string
  signOutAction: () => Promise<void>
  bookings: OverviewBookingRow[]
  payments: OverviewPaymentRow[]
  expenses: OverviewExpenseRow[]
  quotationsCount: number
  standaloneQuotationsCount: number
  convertedBookingsCount: number
  averageMarginPct: number
  availabilityBlocks: OverviewBlockRow[]
  testimonials: OverviewTestimonialRow[]
  galleryPhotosCount: number
  galleryActiveCategoriesCount: number
  socialMetrics: SocialMetricRow[]
}

type TimeframeKey = 'This Month' | '7D' | '30D' | '90D' | 'All'
type FeedbackFilter = 'All' | 'Pending' | 'Published'

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount))}`
}

function formatNum(n: number): string {
  return new Intl.NumberFormat('en-LK').format(Math.round(n))
}

function formatColomboDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function getColomboDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Colombo',
  }).formatToParts(date)
  const y = parts.find((p) => p.type === 'year')?.value ?? ''
  const m = parts.find((p) => p.type === 'month')?.value ?? ''
  const d = parts.find((p) => p.type === 'day')?.value ?? ''
  return `${y}-${m}-${d}`
}

function getColomboYearMonth(value: Date): { year: number; month: number; day: number } {
  const key = getColomboDateKey(value)
  const [y, m, d] = key.split('-').map(Number)
  return { year: y, month: m - 1, day: d }
}

function getStatusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    case 'pending':
      return 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]'
    case 'quoted':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-300'
    case 'completed':
      return 'border-white/15 bg-white/5 text-neutral-200'
    case 'cancelled':
    case 'rejected':
      return 'border-red-500/30 bg-red-500/10 text-red-300'
    default:
      return 'border-white/15 bg-white/5 text-neutral-300'
  }
}

function getCutoffDate(timeframe: TimeframeKey): Date | null {
  const now = new Date()
  if (timeframe === 'All') return null
  if (timeframe === 'This Month') {
    return new Date(now.getFullYear(), now.getMonth(), 1)
  }
  const days = timeframe === '7D' ? 7 : timeframe === '30D' ? 30 : 90
  return new Date(now.getTime() - days * 86400000)
}

function getCategoryBucket(raw: string): 'Graduation' | 'Events' | 'Birthdays' | 'Portraits' {
  const lower = raw.toLowerCase()
  if (lower.includes('grad')) return 'Graduation'
  if (lower.includes('birth') || lower.includes('party')) return 'Birthdays'
  if (lower.includes('portrait') || lower.includes('couple') || lower.includes('shoot')) {
    return 'Portraits'
  }
  return 'Events'
}

export default function StudioOverviewClient({
  bookings,
  payments,
  expenses,
  quotationsCount,
  standaloneQuotationsCount,
  convertedBookingsCount,
  averageMarginPct,
  availabilityBlocks,
  testimonials,
  galleryPhotosCount,
  galleryActiveCategoriesCount,
  socialMetrics,
}: StudioOverviewProps) {
  const router = useRouter()
  const [timeframe, setTimeframe] = useState<TimeframeKey>('This Month')
  const [feedbackFilter, setFeedbackFilter] = useState<FeedbackFilter>('All')
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [busyFeedbackId, setBusyFeedbackId] = useState<string | null>(null)
  const [nowMs] = useState(() => Date.now())
  const [mounted, setMounted] = useState(false)
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null)
  const initialColombo = useMemo(() => getColomboYearMonth(new Date(nowMs)), [nowMs])
  const [calendarMonth, setCalendarMonth] = useState(() => ({
    year: initialColombo.year,
    month: initialColombo.month,
  }))
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null)

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const cutoff = useMemo(() => getCutoffDate(timeframe), [timeframe])

  const filteredPayments = useMemo(() => {
    if (!cutoff) return payments
    return payments.filter((p) => new Date(p.paid_at) >= cutoff)
  }, [payments, cutoff])

  const filteredExpenses = useMemo(() => {
    if (!cutoff) return expenses
    return expenses.filter((e) => new Date(e.expense_date) >= cutoff)
  }, [expenses, cutoff])

  const filteredBookings = bookings

  // KPI calculations
  const totalRevenue = useMemo(
    () => filteredPayments.reduce((s, p) => s + p.amount, 0),
    [filteredPayments]
  )
  const totalExpenses = useMemo(
    () => filteredExpenses.reduce((s, e) => s + e.amount, 0),
    [filteredExpenses]
  )
  const netProfit = totalRevenue - totalExpenses
  const verifiedDepositsCount = filteredPayments.length

  const activeBookings = bookings.filter((b) =>
    ['pending', 'quoted', 'confirmed'].includes(b.status.toLowerCase())
  )
  const confirmedCount = bookings.filter(
    (b) => b.status.toLowerCase() === 'confirmed'
  ).length
  const pendingSlipCount = bookings.filter(
    (b) => b.status.toLowerCase() === 'pending'
  ).length

  const nextShoot = useMemo(() => {
    return (
      bookings
        .filter(
          (b) =>
            b.status.toLowerCase() === 'confirmed' &&
            new Date(b.requested_start).getTime() >= nowMs
        )
        .sort(
          (a, b) =>
            new Date(a.requested_start).getTime() -
            new Date(b.requested_start).getTime()
        )[0] ?? null
    )
  }, [bookings, nowMs])

  const daysUntilNextShoot = useMemo(() => {
    if (!nextShoot) return null
    const diffMs = new Date(nextShoot.requested_start).getTime() - nowMs
    return Math.max(0, Math.ceil(diffMs / 86400000))
  }, [nextShoot, nowMs])

  const totalQuotes = quotationsCount + standaloneQuotationsCount
  const conversionRate =
    totalQuotes > 0
      ? Math.round((convertedBookingsCount / totalQuotes) * 100)
      : 0

  // Meta Social summary
  const metaSummary = useMemo(() => {
    const fb = socialMetrics.filter((m) => m.platform === 'facebook')
    const ig = socialMetrics.filter((m) => m.platform === 'instagram')
    const fbReach = fb.reduce((s, r) => s + r.reach, 0)
    const fbImpressions = fb.reduce((s, r) => s + r.impressions, 0)
    const fbFollowers = fb.length > 0 ? fb[fb.length - 1].followers : 0
    const igReach = ig.reduce((s, r) => s + r.reach, 0)
    const igEngagements = ig.reduce((s, r) => s + r.engagements, 0)
    const igFollowers = ig.length > 0 ? ig[ig.length - 1].followers : 0
    const lastDate =
      socialMetrics.length > 0
        ? socialMetrics[socialMetrics.length - 1].metric_date
        : null
    return {
      fbReach,
      fbImpressions,
      fbFollowers,
      igReach,
      igEngagements,
      igFollowers,
      lastDate,
    }
  }, [socialMetrics])

  // Package Mix breakdown
  const packageMix = useMemo(() => {
    const buckets: Record<
      'Graduation' | 'Events' | 'Birthdays' | 'Portraits',
      number
    > = {
      Graduation: 0,
      Events: 0,
      Birthdays: 0,
      Portraits: 0,
    }
    for (const b of bookings) {
      buckets[getCategoryBucket(b.category)] += 1
    }
    const total = Math.max(1, bookings.length)
    return (Object.entries(buckets) as [keyof typeof buckets, number][]).map(
      ([label, count]) => ({
        label,
        count,
        pct: Math.round((count / total) * 100),
      })
    )
  }, [bookings])

  // Mini monthly availability calendar (Asia/Colombo, navigable)
  const calendarData = useMemo(() => {
    const { year, month } = calendarMonth
    const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay()
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    const monthLabel = new Intl.DateTimeFormat('en-LK', {
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Colombo',
    }).format(new Date(Date.UTC(year, month, 15, 12, 0, 0)))

    const todayKey = getColomboDateKey(new Date(nowMs))

    const bookingsByDay = new Map<string, OverviewBookingRow[]>()
    for (const b of bookings) {
      const st = b.status.toLowerCase()
      if (st === 'cancelled' || st === 'rejected') continue
      const startKey = getColomboDateKey(b.requested_start)
      const endKey = b.requested_end ? getColomboDateKey(b.requested_end) : startKey
      if (!startKey) continue
      for (let day = 1; day <= daysInMonth; day++) {
        const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        if (key >= startKey && key <= (endKey || startKey)) {
          const list = bookingsByDay.get(key) ?? []
          list.push(b)
          bookingsByDay.set(key, list)
        }
      }
    }

    const blocksByDay = new Map<string, OverviewBlockRow[]>()
    for (const blk of availabilityBlocks) {
      const startKey = getColomboDateKey(blk.starts_at)
      const endKey = getColomboDateKey(blk.ends_at)
      if (!startKey) continue
      for (let day = 1; day <= daysInMonth; day++) {
        const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        if (key >= startKey && key <= (endKey || startKey)) {
          const list = blocksByDay.get(key) ?? []
          list.push(blk)
          blocksByDay.set(key, list)
        }
      }
    }

    return {
      year,
      month,
      firstDay,
      daysInMonth,
      monthLabel,
      todayKey,
      bookingsByDay,
      blocksByDay,
    }
  }, [calendarMonth, bookings, availabilityBlocks, nowMs])

  // Monthly Income vs Expenses bars (last 6 months)
  const monthlyFinanceSeries = useMemo(() => {
    const now = new Date()
    const months: { key: string; label: string; income: number; expense: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleString('en-LK', { month: 'short' })
      months.push({ key, label, income: 0, expense: 0 })
    }
    const map = new Map(months.map((m) => [m.key, m]))
    for (const p of payments) {
      const k = p.paid_at.slice(0, 7)
      const entry = map.get(k)
      if (entry) entry.income += p.amount
    }
    for (const e of expenses) {
      const k = e.expense_date.slice(0, 7)
      const entry = map.get(k)
      if (entry) entry.expense += e.amount
    }
    const maxVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.income, m.expense))
    )
    return { months, maxVal }
  }, [payments, expenses])

  // Pending items list
  const pendingBookings = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            b.status.toLowerCase() === 'pending' ||
            b.status.toLowerCase() === 'quoted'
        )
        .slice(0, 5),
    [bookings]
  )

  // Filtered feedbacks
  const visibleFeedbacks = useMemo(() => {
    return testimonials
      .filter((t) => {
        if (feedbackFilter === 'Published') return t.is_featured
        if (feedbackFilter === 'Pending') return !t.is_featured
        return true
      })
      .slice(0, 4)
  }, [testimonials, feedbackFilter])

  async function handleSyncMeta() {
    setSyncMessage(null)
    setIsSyncing(true)
    try {
      const result = await syncMetaSocialMetrics(30)
      if (!result.ok) {
        setSyncMessage({ type: 'error', text: result.error })
      } else {
        setSyncMessage({
          type: 'success',
          text: `Synced ${result.syncedDays} day(s) of Meta insights.`,
        })
        router.refresh()
      }
    } catch {
      setSyncMessage({
        type: 'error',
        text: 'Failed to sync Meta Pages.',
      })
    } finally {
      setIsSyncing(false)
    }
  }

  async function handleToggleFeedback(id: string, nextFeatured: boolean) {
    setBusyFeedbackId(id)
    try {
      const res = await toggleTestimonialFeatured(id, nextFeatured)
      if (!res.success) {
        setSyncMessage({ type: 'error', text: res.error })
      } else {
        router.refresh()
      }
    } finally {
      setBusyFeedbackId(null)
    }
  }

  return (
    <main className="px-4 sm:px-6 py-6 space-y-6 max-w-[1440px] w-full mx-auto">
      {/* Page Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
            Studio Command Center
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-100">
            Studio Overview
          </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['This Month', '7D', '30D', '90D', 'All'] as const).map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTimeframe(item)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      timeframe === item
                        ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#D4AF37]'
                        : 'border-white/10 bg-[#1B1B1F] text-neutral-400 hover:text-neutral-100'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSyncMeta}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1B1B1F] px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-[#D4AF37]/50 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSyncing && (
                  <span className="h-3 w-3 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin" />
                )}
                <span>{isSyncing ? 'Syncing...' : 'Sync Meta Pages'}</span>
              </button>
              <Link
                href="/admin/bookings"
                className="rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-[#141417] hover:bg-[#e0be4f] transition-colors"
              >
                + New Booking
              </Link>
            </div>
          </div>

          {syncMessage && (
            <div
              role="alert"
              className={`rounded-xl border px-4 py-2.5 text-xs ${
                syncMessage.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-300'
              }`}
            >
              {syncMessage.text}
            </div>
          )}

          {/* Top KPI Row */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              href="/admin/finance"
              className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 hover:border-[#D4AF37]/50 transition-colors"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Total Revenue (LKR)
              </p>
              <p className="mt-2 text-2xl font-semibold text-[#D4AF37] tabular-nums">
                {formatLkr(totalRevenue)}
              </p>
              <p className="mt-1.5 text-xs text-neutral-500">
                {verifiedDepositsCount} verified payment(s) &bull; {timeframe}
              </p>
            </Link>

            <Link
              href="/admin/bookings"
              className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 hover:border-[#D4AF37]/50 transition-colors"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Active Bookings
              </p>
              <p className="mt-2 text-2xl font-semibold text-neutral-100 tabular-nums">
                {activeBookings.length}
              </p>
              <p className="mt-1.5 text-xs text-neutral-500">
                {confirmedCount} confirmed &bull; {pendingSlipCount} pending
              </p>
            </Link>

            <Link
              href="/admin/schedule"
              className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 hover:border-[#D4AF37]/50 transition-colors"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Next Shoot Countdown
              </p>
              <p className="mt-2 text-2xl font-semibold text-neutral-100 tabular-nums">
                {daysUntilNextShoot !== null
                  ? `${daysUntilNextShoot}d`
                  : 'None'}
              </p>
              <p className="mt-1.5 truncate text-xs text-neutral-500">
                {nextShoot
                  ? `${formatColomboDate(nextShoot.requested_start)} • ${nextShoot.venue}`
                  : 'No upcoming confirmed shoots'}
              </p>
            </Link>

            <Link
              href="/admin/quotations"
              className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 hover:border-[#D4AF37]/50 transition-colors"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Quote Conversion
              </p>
              <p className="mt-2 text-2xl font-semibold text-neutral-100 tabular-nums">
                {conversionRate}%
              </p>
              <p className="mt-1.5 text-xs text-neutral-500">
                {convertedBookingsCount}/{totalQuotes} quotes &bull; Avg margin{' '}
                {averageMarginPct}%
              </p>
            </Link>
          </section>

          {/* Middle Analytics Row */}
          <section className="grid gap-5 lg:grid-cols-12">
            {/* Left: Bookings & Revenue */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-100">
                    Bookings &amp; Revenue
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Paid Income vs. Expenses (last 6 months)
                  </p>
                </div>
                <Link
                  href="/admin/finance"
                  className="text-xs font-medium text-[#D4AF37] hover:underline"
                >
                  Open Finance &rarr;
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl border border-white/5 bg-[#141417] p-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                    Paid Income
                  </p>
                  <p className="mt-1 text-sm font-semibold text-emerald-400 tabular-nums">
                    {formatLkr(totalRevenue)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                    Expenses
                  </p>
                  <p className="mt-1 text-sm font-semibold text-red-400 tabular-nums">
                    {formatLkr(totalExpenses)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                    Net Profit
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#D4AF37] tabular-nums">
                    {formatLkr(netProfit)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-3 items-end h-40 pt-2">
                {monthlyFinanceSeries.months.map((m) => {
                  const targetIncH = m.income > 0 ? Math.max(8, Math.round((m.income / monthlyFinanceSeries.maxVal) * 100)) : 3
                  const targetExpH = m.expense > 0 ? Math.max(8, Math.round((m.expense / monthlyFinanceSeries.maxVal) * 100)) : 3
                  const isHovered = hoveredMonthKey === m.key
                  return (
                    <div
                      key={m.key}
                      onMouseEnter={() => setHoveredMonthKey(m.key)}
                      onMouseLeave={() => setHoveredMonthKey(null)}
                      className="relative flex flex-col items-center gap-1.5 h-full justify-end group"
                    >
                      {isHovered && (
                        <div className="pointer-events-none absolute -top-11 z-10 whitespace-nowrap rounded-lg border border-white/15 bg-[#141417] px-2.5 py-1 text-[10px] shadow-lg">
                          <span className="text-[#D4AF37] font-medium">In: {formatLkr(m.income)}</span>
                          <span className="mx-1.5 text-neutral-600">|</span>
                          <span className="text-neutral-300">Ex: {formatLkr(m.expense)}</span>
                        </div>
                      )}
                      <div className="flex items-end gap-1.5 h-24 w-full justify-center">
                        <div
                          title={`Income: ${formatLkr(m.income)}`}
                          className={`w-3.5 rounded-t transition-all duration-700 ease-out motion-reduce:transition-none ${
                            isHovered ? 'bg-[#e8c65a]' : 'bg-[#D4AF37]'
                          }`}
                          style={{ height: mounted ? `${targetIncH}%` : '0%' }}
                        />
                        <div
                          title={`Expenses: ${formatLkr(m.expense)}`}
                          className={`w-3.5 rounded-t transition-all duration-700 ease-out motion-reduce:transition-none ${
                            isHovered ? 'bg-neutral-400' : 'bg-neutral-600'
                          }`}
                          style={{ height: mounted ? `${targetExpH}%` : '0%' }}
                        />
                      </div>
                      <span
                        className={`text-[10px] transition-colors ${
                          isHovered ? 'text-[#D4AF37] font-medium' : 'text-neutral-400'
                        }`}
                      >
                        {m.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Right: Compact Meta Social Performance Card */}
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-neutral-100">
                      Meta Social Performance
                    </h2>
                    <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-medium text-[#D4AF37]">
                      API v21
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {metaSummary.lastDate
                      ? `Last synced: ${metaSummary.lastDate}`
                      : 'No synced data yet'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={handleSyncMeta}
                  className="text-xs font-medium text-[#D4AF37] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isSyncing ? 'Syncing…' : 'Sync Meta'}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/5 bg-[#141417] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-200">
                      Facebook Page
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[#1877F2]" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase text-neutral-500">
                        Reach
                      </p>
                      <p className="text-lg font-semibold tabular-nums text-neutral-100">
                        {formatNum(metaSummary.fbReach)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase text-neutral-500">
                        Followers
                      </p>
                      <p className="text-xs font-semibold tabular-nums text-neutral-300">
                        {formatNum(metaSummary.fbFollowers)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[10px] text-neutral-500">
                    Impressions: {formatNum(metaSummary.fbImpressions)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/5 bg-[#141417] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-200">
                      Instagram
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[#E1306C]" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase text-neutral-500">
                        Reach
                      </p>
                      <p className="text-lg font-semibold tabular-nums text-neutral-100">
                        {formatNum(metaSummary.igReach)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase text-neutral-500">
                        Followers
                      </p>
                      <p className="text-xs font-semibold tabular-nums text-neutral-300">
                        {formatNum(metaSummary.igFollowers)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[10px] text-neutral-500">
                    Engagements: {formatNum(metaSummary.igEngagements)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-[#141417] px-3.5 py-2.5">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                    Gallery Visibility
                  </p>
                  <p className="text-xs font-medium text-neutral-200">
                    {galleryPhotosCount} photos &bull;{' '}
                    {galleryActiveCategoriesCount} active categories
                  </p>
                </div>
                <Link
                  href="/admin/gallery"
                  className="text-xs font-medium text-[#D4AF37] hover:underline"
                >
                  Manage &rarr;
                </Link>
              </div>
            </div>
          </section>

          {/* Bottom Operations Grid */}
          <section className="grid gap-5 lg:grid-cols-12">
            {/* Upcoming Shoots & Recent Bookings */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#1B1B1F] overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-neutral-100">
                  Upcoming Shoots &amp; Recent Bookings
                </h2>
                <Link
                  href="/admin/bookings"
                  className="text-xs font-medium text-[#D4AF37] hover:underline"
                >
                  View all &rarr;
                </Link>
              </div>
              {filteredBookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500">
                  No matching bookings found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#141417] text-[10px] uppercase tracking-wider text-neutral-400">
                      <tr>
                        <th className="px-4 py-2.5">Client</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5">Venue</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredBookings.slice(0, 6).map((b) => (
                        <tr
                          key={b.id}
                          className="hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="px-4 py-3 font-medium text-neutral-100 whitespace-nowrap">
                            <Link
                              href={`/admin/bookings/${b.id}`}
                              className="hover:text-[#D4AF37]"
                            >
                              {b.client_name}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-neutral-300 whitespace-nowrap">
                            {b.category}
                          </td>
                          <td className="px-4 py-3 text-neutral-400 truncate max-w-[160px]">
                            {b.venue}
                          </td>
                          <td className="px-4 py-3 text-neutral-300 whitespace-nowrap">
                            {formatColomboDate(b.requested_start)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${getStatusBadgeClass(
                                b.status
                              )}`}
                            >
                              {b.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Package Mix & Mini Calendar */}
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-100">
                  Package Mix
                </h2>
                <Link
                  href="/admin/schedule"
                  className="text-xs font-medium text-[#D4AF37] hover:underline"
                >
                  Schedule &rarr;
                </Link>
              </div>
              <div className="space-y-2.5">
                {packageMix.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-neutral-300">{item.label}</span>
                      <span className="text-neutral-400 tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#D4AF37] transition-all duration-700 ease-out motion-reduce:transition-none"
                        style={{ width: mounted ? `${item.pct}%` : '0%' }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() => {
                        setSelectedDayKey(null)
                        setCalendarMonth((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 }
                        )
                      }}
                      className="rounded-md border border-white/10 bg-[#141417] px-1.5 py-0.5 text-[11px] text-neutral-300 hover:border-[#D4AF37]/50 hover:text-[#D4AF37] cursor-pointer"
                    >
                      &lsaquo;
                    </button>
                    <p className="text-xs font-medium text-neutral-200 min-w-[110px] text-center">
                      {calendarData.monthLabel}
                    </p>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() => {
                        setSelectedDayKey(null)
                        setCalendarMonth((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 }
                        )
                      }}
                      className="rounded-md border border-white/10 bg-[#141417] px-1.5 py-0.5 text-[11px] text-neutral-300 hover:border-[#D4AF37]/50 hover:text-[#D4AF37] cursor-pointer"
                    >
                      &rsaquo;
                    </button>
                  </div>
                  <div className="flex items-center gap-2.5 text-[10px] text-neutral-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
                      Booked
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-red-500/70" />
                      Blocked
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-neutral-500 mb-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={i}>{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
                  {Array.from({ length: calendarData.firstDay }).map((_, i) => (
                    <span key={`empty-${i}`} />
                  ))}
                  {Array.from({ length: calendarData.daysInMonth }).map(
                    (_, i) => {
                      const day = i + 1
                      const dayKey = `${calendarData.year}-${String(calendarData.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                      const dayBookings = calendarData.bookingsByDay.get(dayKey) ?? []
                      const dayBlocks = calendarData.blocksByDay.get(dayKey) ?? []
                      const isBooked = dayBookings.length > 0
                      const isBlocked = dayBlocks.length > 0
                      const isToday = dayKey === calendarData.todayKey
                      const isSelected = dayKey === selectedDayKey
                      return (
                        <button
                          key={dayKey}
                          type="button"
                          onClick={() =>
                            setSelectedDayKey((prev) => (prev === dayKey ? null : dayKey))
                          }
                          className={`rounded-md py-1 tabular-nums transition-colors cursor-pointer ${
                            isSelected
                              ? 'ring-1 ring-[#D4AF37] bg-[#D4AF37]/30 text-neutral-100 font-semibold'
                              : isBlocked
                              ? 'bg-red-500/20 text-red-300 font-medium hover:bg-red-500/30'
                              : isBooked
                              ? 'bg-[#D4AF37]/25 text-[#D4AF37] font-semibold hover:bg-[#D4AF37]/35'
                              : isToday
                              ? 'border border-[#D4AF37]/60 text-neutral-100 hover:bg-white/5'
                              : 'text-neutral-400 hover:bg-white/5'
                          }`}
                        >
                          {day}
                        </button>
                      )
                    }
                  )}
                </div>

                {selectedDayKey && (() => {
                  const selBookings = calendarData.bookingsByDay.get(selectedDayKey) ?? []
                  const selBlocks = calendarData.blocksByDay.get(selectedDayKey) ?? []
                  return (
                    <div className="mt-3 rounded-xl border border-white/10 bg-[#141417] p-3 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-neutral-200">{selectedDayKey}</span>
                        <Link
                          href="/admin/schedule"
                          className="text-[#D4AF37] hover:underline"
                        >
                          Open Schedule &rarr;
                        </Link>
                      </div>
                      {selBookings.length === 0 && selBlocks.length === 0 ? (
                        <p className="text-neutral-500">Available — no shoots or blocks.</p>
                      ) : (
                        <>
                          {selBookings.map((b) => (
                            <p key={b.id} className="text-[#D4AF37] truncate">
                              Booked: {b.client_name} ({b.status})
                            </p>
                          ))}
                          {selBlocks.map((blk) => (
                            <p key={blk.id} className="text-red-300 truncate">
                              Blocked: {blk.reason || 'Unavailable'}
                            </p>
                          ))}
                        </>
                      )}
                    </div>
                  )
                })()}
              </div>
            </div>

            {/* Pending Payment Slips & Quotations */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-neutral-100">
                    Pending Payment Slips &amp; Quotations
                  </h2>
                  <span className="rounded-full bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                    {pendingBookings.length}
                  </span>
                </div>
                <Link
                  href="/admin/finance"
                  className="text-xs font-medium text-[#D4AF37] hover:underline"
                >
                  Review Window &rarr;
                </Link>
              </div>
              {pendingBookings.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4">
                  All booking requests and quotations are up to date.
                </p>
              ) : (
                <ul className="divide-y divide-white/5">
                  {pendingBookings.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-neutral-100">
                          {b.client_name}
                        </p>
                        <p className="truncate text-[11px] text-neutral-500">
                          {b.category} &bull;{' '}
                          {formatColomboDate(b.requested_start)}
                        </p>
                      </div>
                      <Link
                        href={`/admin/bookings/${b.id}`}
                        className="shrink-0 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-medium text-[#D4AF37] hover:bg-[#D4AF37]/20"
                      >
                        Review
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Client Feedbacks Moderation */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-neutral-100">
                  Client Feedbacks
                </h2>
                <div className="flex items-center gap-1.5">
                  {(['All', 'Pending', 'Published'] as const).map((pill) => (
                    <button
                      key={pill}
                      type="button"
                      onClick={() => setFeedbackFilter(pill)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
                        feedbackFilter === pill
                          ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40'
                          : 'bg-[#141417] text-neutral-400 border border-white/10'
                      }`}
                    >
                      {pill}
                    </button>
                  ))}
                  <Link
                    href="/admin/feedbacks"
                    className="ml-2 text-xs font-medium text-[#D4AF37] hover:underline"
                  >
                    Review Window &rarr;
                  </Link>
                </div>
              </div>

              {visibleFeedbacks.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4">
                  No feedback entries match this filter.
                </p>
              ) : (
                <ul className="divide-y divide-white/5">
                  {visibleFeedbacks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-start justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-neutral-100">
                          {t.client_name}{' '}
                          <span className="text-[#D4AF37]">
                            {'★'.repeat(Math.max(1, Math.min(5, t.rating)))}
                          </span>
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-neutral-400">
                          {t.feedback}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyFeedbackId === t.id}
                        onClick={() =>
                          handleToggleFeedback(t.id, !t.is_featured)
                        }
                        className="shrink-0 rounded-lg border border-white/15 bg-[#141417] px-2.5 py-1 text-[11px] font-medium text-neutral-200 hover:border-[#D4AF37]/50 hover:text-[#D4AF37] cursor-pointer disabled:opacity-50"
                      >
                        {t.is_featured ? 'Hide' : 'Publish'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
    </main>
  )
}
