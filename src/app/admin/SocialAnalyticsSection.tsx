'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  upsertSocialMetric,
  deleteSocialMetric,
  syncMetaSocialMetrics,
} from './social-actions'

export interface SocialMetricRow {
  id: string
  platform: 'facebook' | 'instagram'
  metric_date: string
  reach: number
  impressions: number
  engagements: number
  followers: number
  profile_visits: number
}

type RangeKey = '7D' | '30D' | '90D' | 'All'

function formatNum(n: number): string {
  return new Intl.NumberFormat('en-LK').format(Math.round(n))
}

function buildPolyline(points: { x: number; y: number }[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
}

function buildAreaPath(
  points: { x: number; y: number }[],
  baselineY: number
): string {
  if (points.length === 0) return ''
  const first = points[0]
  const last = points[points.length - 1]
  const line = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  return `${line} L${last.x.toFixed(1)},${baselineY.toFixed(
    1
  )} L${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`
}

export default function SocialAnalyticsSection({
  metrics,
}: {
  metrics: SocialMetricRow[]
}) {
  const router = useRouter()
  const [range, setRange] = useState<RangeKey>('30D')
  const [showLogForm, setShowLogForm] = useState(false)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)

  const todayIso = new Date().toISOString().slice(0, 10)

  const { filtered, prevPeriod } = useMemo(() => {
    const sorted = [...metrics].sort((a, b) =>
      a.metric_date.localeCompare(b.metric_date)
    )
    if (range === 'All') {
      return { filtered: sorted, prevPeriod: [] as SocialMetricRow[] }
    }
    const days = range === '7D' ? 7 : range === '30D' ? 30 : 90
    const now = new Date()
    const cutoff = new Date(now.getTime() - days * 86400000)
      .toISOString()
      .slice(0, 10)
    const prevCutoff = new Date(now.getTime() - days * 2 * 86400000)
      .toISOString()
      .slice(0, 10)

    return {
      filtered: sorted.filter((m) => m.metric_date >= cutoff),
      prevPeriod: sorted.filter(
        (m) => m.metric_date >= prevCutoff && m.metric_date < cutoff
      ),
    }
  }, [metrics, range])

  const fbRows = filtered.filter((m) => m.platform === 'facebook')
  const igRows = filtered.filter((m) => m.platform === 'instagram')

  const fbReach = fbRows.reduce((s, r) => s + r.reach, 0)
  const igReach = igRows.reduce((s, r) => s + r.reach, 0)
  const prevFbReach = prevPeriod
    .filter((m) => m.platform === 'facebook')
    .reduce((s, r) => s + r.reach, 0)
  const prevIgReach = prevPeriod
    .filter((m) => m.platform === 'instagram')
    .reduce((s, r) => s + r.reach, 0)

  const fbDelta =
    prevFbReach > 0
      ? Math.round(((fbReach - prevFbReach) / prevFbReach) * 100)
      : null
  const igDelta =
    prevIgReach > 0
      ? Math.round(((igReach - prevIgReach) / prevIgReach) * 100)
      : null

  const latestFbFollowers =
    fbRows.length > 0 ? fbRows[fbRows.length - 1].followers : 0
  const latestIgFollowers =
    igRows.length > 0 ? igRows[igRows.length - 1].followers : 0
  const combinedFollowers = latestFbFollowers + latestIgFollowers

  const totalReach = fbReach + igReach
  const totalEngagements = filtered.reduce((s, r) => s + r.engagements, 0)
  const engagementRate =
    totalReach > 0 ? ((totalEngagements / totalReach) * 100).toFixed(1) : '0.0'

  // Group by date for Dual Line & Grouped Bar charts
  const dailySeries = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string
        fbReach: number
        igReach: number
        fbEng: number
        igEng: number
        fbVisits: number
        igVisits: number
      }
    >()
    for (const row of filtered) {
      const existing = map.get(row.metric_date) ?? {
        date: row.metric_date,
        fbReach: 0,
        igReach: 0,
        fbEng: 0,
        igEng: 0,
        fbVisits: 0,
        igVisits: 0,
      }
      if (row.platform === 'facebook') {
        existing.fbReach += row.reach
        existing.fbEng += row.engagements
        existing.fbVisits += row.profile_visits
      } else {
        existing.igReach += row.reach
        existing.igEng += row.engagements
        existing.igVisits += row.profile_visits
      }
      map.set(row.metric_date, existing)
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
  }, [filtered])

  // SVG Dual Line/Area geometry
  const svgW = 640
  const svgH = 220
  const padX = 28
  const padY = 20
  const innerW = svgW - padX * 2
  const innerH = svgH - padY * 2
  const maxReach = Math.max(
    10,
    ...dailySeries.map((d) => Math.max(d.fbReach, d.igReach))
  )

  const fbPoints = dailySeries.map((d, i) => ({
    x:
      dailySeries.length === 1
        ? padX + innerW / 2
        : padX + (i / (dailySeries.length - 1)) * innerW,
    y: padY + innerH - (d.fbReach / maxReach) * innerH,
  }))
  const igPoints = dailySeries.map((d, i) => ({
    x:
      dailySeries.length === 1
        ? padX + innerW / 2
        : padX + (i / (dailySeries.length - 1)) * innerW,
    y: padY + innerH - (d.igReach / maxReach) * innerH,
  }))

  const fbSharePct =
    totalReach > 0 ? Math.round((fbReach / totalReach) * 100) : 50
  const igSharePct = totalReach > 0 ? 100 - fbSharePct : 50

  const maxBarMetric = Math.max(
    10,
    ...dailySeries.slice(-10).map((d) =>
      Math.max(d.fbEng, d.igEng, d.fbVisits, d.igVisits)
    )
  )

  async function handleLogSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsBusy(true)

    try {
      const formEl = event.currentTarget
      const result = await upsertSocialMetric(new FormData(formEl))
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({ type: 'success', text: result.message })
      setShowLogForm(false)
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to save social stats.' })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleDelete(id: string) {
    setFeedback(null)
    setIsBusy(true)
    try {
      const result = await deleteSocialMetric(id)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to delete entry.' })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleSyncMeta() {
    setFeedback(null)
    setIsSyncing(true)
    try {
      const result = await syncMetaSocialMetrics(30)
      if (!result.ok) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({
        type: 'success',
        text: `Synced ${result.syncedDays} ${
          result.syncedDays === 1 ? 'day' : 'days'
        } of Facebook & Instagram metrics.`,
      })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'Unexpected error while syncing Meta Pages.',
      })
    } finally {
      setIsSyncing(false)
    }
  }

  const hoveredPoint =
    hoverIndex !== null ? dailySeries[hoverIndex] ?? null : null

  return (
    <section
      id="social-performance"
      className="scroll-mt-24 space-y-6 pt-6 border-t border-white/10"
    >
      {/* Header + Range Chips + Quick-Log Button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Social Reach &amp; Analytics
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Facebook &amp; Instagram Performance
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['7D', '30D', '90D', 'All'] as const).map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setRange(chip)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                range === chip
                  ? 'border-amber-500/50 bg-amber-400/15 text-amber-800 dark:text-amber-300'
                  : 'border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-100'
              }`}
            >
              {chip}
            </button>
          ))}
          <button
            type="button"
            disabled={isSyncing}
            onClick={handleSyncMeta}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-500/50 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSyncing && (
              <span
                aria-hidden="true"
                className="h-3 w-3 rounded-full border-2 border-amber-400 border-t-transparent animate-spin"
              />
            )}
            <span>{isSyncing ? 'Syncing...' : 'Sync Meta Pages'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLogForm((prev) => !prev)}
            className="rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            {showLogForm ? 'Close Form' : '+ Log Social Stats'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Collapsible Quick-Log Form */}
      {showLogForm && (
        <form
          onSubmit={handleLogSubmit}
          className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
            Log Daily / Weekly Social Stats
          </h3>
          <div className="grid gap-4 sm:grid-cols-4 lg:grid-cols-7">
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Platform
              </label>
              <select
                name="platform"
                required
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100"
              >
                <option value="facebook">Facebook</option>
                <option value="instagram">Instagram</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Date
              </label>
              <input
                type="date"
                name="metric_date"
                required
                defaultValue={todayIso}
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100 [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Reach
              </label>
              <input
                type="number"
                name="reach"
                min={0}
                defaultValue={0}
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Impressions
              </label>
              <input
                type="number"
                name="impressions"
                min={0}
                defaultValue={0}
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Engagements
              </label>
              <input
                type="number"
                name="engagements"
                min={0}
                defaultValue={0}
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Followers
              </label>
              <input
                type="number"
                name="followers"
                min={0}
                defaultValue={0}
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                Profile Visits
              </label>
              <input
                type="number"
                name="profile_visits"
                min={0}
                defaultValue={0}
                className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-2 text-xs text-stone-900 dark:text-neutral-100"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isBusy}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 cursor-pointer disabled:opacity-60"
          >
            {isBusy ? 'Saving...' : 'Save Metric'}
          </button>
        </form>
      )}

      {/* Top KPI Summary Row */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-neutral-400">
              Facebook Reach
            </p>
            <span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-stone-900 dark:text-neutral-100 tabular-nums">
            {formatNum(fbReach)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-neutral-400">
            {fbDelta !== null
              ? `${fbDelta >= 0 ? '+' : ''}${fbDelta}% vs previous period`
              : 'Selected period total'}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-neutral-400">
              Instagram Reach
            </p>
            <span className="h-2.5 w-2.5 rounded-full bg-[#E1306C]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-stone-900 dark:text-neutral-100 tabular-nums">
            {formatNum(igReach)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-neutral-400">
            {igDelta !== null
              ? `${igDelta >= 0 ? '+' : ''}${igDelta}% vs previous period`
              : 'Selected period total'}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-neutral-400">
            Combined Followers
          </p>
          <p className="mt-2 text-2xl font-semibold text-stone-900 dark:text-neutral-100 tabular-nums">
            {formatNum(combinedFollowers)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-neutral-400">
            FB {formatNum(latestFbFollowers)} &bull; IG{' '}
            {formatNum(latestIgFollowers)}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-neutral-400">
            Engagements &amp; Rate
          </p>
          <p className="mt-2 text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
            {formatNum(totalEngagements)}{' '}
            <span className="text-sm font-medium text-stone-500 dark:text-neutral-400">
              ({engagementRate}%)
            </span>
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-neutral-400">
            Engagements / total reach
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Chart 1: Dual Line / Area Chart */}
        <div className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                Facebook vs. Instagram Reach Over Time
              </h3>
              <p className="text-xs text-stone-500 dark:text-neutral-400">
                Hover points to inspect daily reach
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]" />
                Facebook
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E1306C]" />
                Instagram
              </span>
            </div>
          </div>

          {dailySeries.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-stone-500 dark:text-neutral-500">
              No social metrics logged yet. Click &ldquo;+ Log Social
              Stats&rdquo; to add your first entry.
            </div>
          ) : (
            <div className="relative">
              {hoveredPoint && (
                <div className="mb-2 inline-flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-1.5 text-xs">
                  <span className="font-semibold text-stone-900 dark:text-neutral-100">
                    {hoveredPoint.date}
                  </span>
                  <span className="text-[#1877F2]">
                    FB: {formatNum(hoveredPoint.fbReach)}
                  </span>
                  <span className="text-[#E1306C]">
                    IG: {formatNum(hoveredPoint.igReach)}
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    Total: {formatNum(hoveredPoint.fbReach + hoveredPoint.igReach)}
                  </span>
                </div>
              )}

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-52 overflow-visible"
              >
                <path
                  d={buildAreaPath(fbPoints, padY + innerH)}
                  fill="#1877F2"
                  fillOpacity="0.12"
                />
                <path
                  d={buildAreaPath(igPoints, padY + innerH)}
                  fill="#E1306C"
                  fillOpacity="0.12"
                />
                <polyline
                  fill="none"
                  stroke="#1877F2"
                  strokeWidth="2.5"
                  points={buildPolyline(fbPoints)}
                />
                <polyline
                  fill="none"
                  stroke="#E1306C"
                  strokeWidth="2.5"
                  points={buildPolyline(igPoints)}
                />
                {dailySeries.map((d, i) => (
                  <g
                    key={d.date}
                    onMouseEnter={() => setHoverIndex(i)}
                    onMouseLeave={() => setHoverIndex(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={fbPoints[i].x}
                      cy={fbPoints[i].y}
                      r={hoverIndex === i ? 5 : 3}
                      fill="#1877F2"
                    />
                    <circle
                      cx={igPoints[i].x}
                      cy={igPoints[i].y}
                      r={hoverIndex === i ? 5 : 3}
                      fill="#E1306C"
                    />
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>

        {/* Chart 3: Platform Share Breakdown */}
        <div className="lg:col-span-4 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-5">
          <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
            Platform Reach Share
          </h3>

          <div className="flex items-center justify-center py-2">
            <div
              className="h-32 w-32 rounded-full flex items-center justify-center"
              style={{
                background: `conic-gradient(#1877F2 0% ${fbSharePct}%, #E1306C ${fbSharePct}% 100%)`,
              }}
            >
              <div className="h-20 w-20 rounded-full bg-white dark:bg-neutral-900 flex flex-col items-center justify-center text-center">
                <span className="text-xs font-bold text-stone-900 dark:text-neutral-100">
                  {formatNum(totalReach)}
                </span>
                <span className="text-[10px] text-stone-500 dark:text-neutral-400">
                  Total Reach
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-stone-700 dark:text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]" />
                Facebook
              </span>
              <span className="font-semibold text-stone-900 dark:text-neutral-100 tabular-nums">
                {fbSharePct}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-stone-700 dark:text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E1306C]" />
                Instagram
              </span>
              <span className="font-semibold text-stone-900 dark:text-neutral-100 tabular-nums">
                {igSharePct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Chart 2: Grouped Bar Chart (Engagements & Profile Visits) */}
      {dailySeries.length > 0 && (
        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
              Engagements &amp; Profile Visits (Recent Days)
            </h3>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-stone-600 dark:text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1877F2]" /> FB
                Engagements
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#E1306C]" /> IG
                Engagements
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Profile
                Visits
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 items-end h-36 pt-4">
            {dailySeries.slice(-10).map((d) => {
              const fbH = Math.max(4, Math.round((d.fbEng / maxBarMetric) * 100))
              const igH = Math.max(4, Math.round((d.igEng / maxBarMetric) * 100))
              const visH = Math.max(
                4,
                Math.round(((d.fbVisits + d.igVisits) / maxBarMetric) * 100)
              )
              return (
                <div
                  key={d.date}
                  className="flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <div className="flex items-end gap-1 h-24 w-full justify-center">
                    <div
                      title={`FB Engagements: ${d.fbEng}`}
                      className="w-2 rounded-t bg-[#1877F2]"
                      style={{ height: `${fbH}%` }}
                    />
                    <div
                      title={`IG Engagements: ${d.igEng}`}
                      className="w-2 rounded-t bg-[#E1306C]"
                      style={{ height: `${igH}%` }}
                    />
                    <div
                      title={`Profile Visits: ${d.fbVisits + d.igVisits}`}
                      className="w-2 rounded-t bg-amber-400"
                      style={{ height: `${visH}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-stone-500 dark:text-neutral-500 font-mono">
                    {d.date.slice(5)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Recent Entries Table */}
      {metrics.length > 0 && (
        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
          <div className="px-6 py-3.5 border-b border-stone-200 dark:border-neutral-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
              Recent Social Metric Entries
            </h3>
            <span className="text-xs text-stone-500 dark:text-neutral-500">
              Latest 10
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/40 uppercase tracking-wider text-stone-500 dark:text-neutral-400">
                <tr>
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-5 py-2.5">Platform</th>
                  <th className="px-5 py-2.5 text-right">Reach</th>
                  <th className="px-5 py-2.5 text-right">Engagements</th>
                  <th className="px-5 py-2.5 text-right">Followers</th>
                  <th className="px-5 py-2.5 text-right">Visits</th>
                  <th className="px-5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/70">
                {[...metrics]
                  .sort((a, b) => b.metric_date.localeCompare(a.metric_date))
                  .slice(0, 10)
                  .map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-2.5 font-mono text-stone-700 dark:text-neutral-300">
                        {m.metric_date}
                      </td>
                      <td className="px-5 py-2.5 capitalize font-medium text-stone-900 dark:text-neutral-100">
                        {m.platform}
                      </td>
                      <td className="px-5 py-2.5 text-right tabular-nums">
                        {formatNum(m.reach)}
                      </td>
                      <td className="px-5 py-2.5 text-right tabular-nums">
                        {formatNum(m.engagements)}
                      </td>
                      <td className="px-5 py-2.5 text-right tabular-nums">
                        {formatNum(m.followers)}
                      </td>
                      <td className="px-5 py-2.5 text-right tabular-nums">
                        {formatNum(m.profile_visits)}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(m.id)}
                          className="text-red-500 hover:text-red-400 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
