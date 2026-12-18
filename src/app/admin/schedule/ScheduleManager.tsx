'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { addAvailabilityBlock, deleteAvailabilityBlock } from './actions'

export interface AvailabilityBlockRow {
  id: string
  starts_at: string
  ends_at: string
  reason: string | null
}

export interface ConfirmedShootRow {
  id: string
  event_title: string | null
  confirmed_start: string | null
  confirmed_end: string | null
  requested_start: string
  location: string
  client_name: string
  service_name: string
}

interface ScheduleManagerProps {
  blocks: AvailabilityBlockRow[]
  confirmedShoots: ConfirmedShootRow[]
}

function formatColomboDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

export default function ScheduleManager({
  blocks,
  confirmedShoots,
}: ScheduleManagerProps) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [isFullDay, setIsFullDay] = useState(false)
  const [fullDayDate, setFullDayDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleAddBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsSubmitting(true)

    try {
      const effectiveStart = isFullDay ? `${fullDayDate}T00:00` : startTime
      const effectiveEnd = isFullDay ? `${fullDayDate}T23:59` : endTime

      const result = await addAvailabilityBlock({
        title,
        start_time: effectiveStart,
        end_time: effectiveEnd,
        reason,
      })

      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setTitle('')
      setFullDayDate('')
      setStartTime('')
      setEndTime('')
      setReason('')
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred. Please try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteBlock(id: string) {
    setFeedback(null)
    setDeletingId(id)

    try {
      const result = await deleteAvailabilityBlock(id)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'Failed to delete availability block.',
      })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Block Out Dates Form + Active Blocks */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6">
            <h2 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
              Block Unavailable Dates
            </h2>
            <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
              Mark personal leave, university exams, or gear maintenance windows
              (Asia/Colombo, +05:30).
            </p>

            <form onSubmit={handleAddBlock} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="block_title"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Title <span className="text-amber-400">*</span>
                </label>
                <input
                  id="block_title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. University Exams / Gear Maintenance"
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-stone-700 dark:text-neutral-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isFullDay}
                  onChange={(e) => setIsFullDay(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 dark:border-neutral-700 bg-stone-50 dark:bg-neutral-950 accent-amber-400"
                />
                Block entire day (00:00 &ndash; 23:59)
              </label>

              {isFullDay ? (
                <div>
                  <label
                    htmlFor="block_full_date"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                  >
                    Date <span className="text-amber-400">*</span>
                  </label>
                  <input
                    id="block_full_date"
                    type="date"
                    required
                    value={fullDayDate}
                    onChange={(e) => setFullDayDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
              ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="block_start"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                  >
                    Start <span className="text-amber-400">*</span>
                  </label>
                  <input
                    id="block_start"
                    type="datetime-local"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="block_end"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                  >
                    End <span className="text-amber-400">*</span>
                  </label>
                  <input
                    id="block_end"
                    type="datetime-local"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
              </div>
              )}

              <div>
                <label
                  htmlFor="block_reason"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Reason / Notes{' '}
                  <span className="text-stone-500 dark:text-neutral-500 font-normal">
                    (optional)
                  </span>
                </label>
                <input
                  id="block_reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional details for internal reference"
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Saving block...' : 'Block Time Window'}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800/80 px-6 py-4">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                Blocked Windows
              </h3>
              <span className="text-xs text-stone-500 dark:text-neutral-500">
                {blocks.length} total
              </span>
            </div>

            {blocks.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-stone-500 dark:text-neutral-500">
                No unavailable periods blocked.
              </div>
            ) : (
              <ul className="divide-y divide-stone-200 dark:divide-neutral-800/80">
                {blocks.map((block) => (
                  <li
                    key={block.id}
                    className="flex items-start justify-between gap-3 px-6 py-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-neutral-100">
                        {block.reason || 'Unavailable'}
                      </p>
                      <p className="mt-1 text-xs text-amber-300/90">
                        {formatColomboDateTime(block.starts_at)} &rarr;{' '}
                        {formatColomboDateTime(block.ends_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === block.id}
                      onClick={() => handleDeleteBlock(block.id)}
                      className="shrink-0 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === block.id ? '...' : 'Delete'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Upcoming Confirmed Shoots */}
        <div className="lg:col-span-7">
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800/80 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
                  Upcoming Confirmed Shoots
                </h2>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-neutral-400">
                  Chronological schedule in Asia/Colombo
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                {confirmedShoots.length} confirmed
              </span>
            </div>

            {confirmedShoots.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-stone-500 dark:text-neutral-500">
                No confirmed shoots scheduled yet.
              </div>
            ) : (
              <ul className="divide-y divide-stone-200 dark:divide-neutral-800/80">
                {confirmedShoots.map((shoot) => {
                  const startDisplay = formatColomboDateTime(
                    shoot.confirmed_start ?? shoot.requested_start
                  )
                  const endDisplay = shoot.confirmed_end
                    ? formatColomboDateTime(shoot.confirmed_end)
                    : null
                  return (
                    <li
                      key={shoot.id}
                      className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between hover:bg-neutral-800/25 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium uppercase tracking-wider text-amber-400">
                            {shoot.service_name}
                          </span>
                          <span className="text-neutral-600">&bull;</span>
                          <span className="text-xs text-stone-600 dark:text-neutral-400">
                            {shoot.client_name}
                          </span>
                        </div>
                        <p className="text-base font-semibold text-stone-900 dark:text-neutral-100">
                          {shoot.event_title ?? 'Confirmed Shoot'}
                        </p>
                        <p className="text-xs text-stone-700 dark:text-neutral-300">
                          {startDisplay}
                          {endDisplay ? ` — ${endDisplay}` : ''}
                        </p>
                        <p className="text-xs text-stone-600 dark:text-neutral-400">
                          Venue: {shoot.location}
                        </p>
                      </div>

                      <Link
                        href={`/admin/bookings/${shoot.id}`}
                        className="shrink-0 self-start sm:self-center rounded-lg border border-stone-300 dark:border-neutral-700 bg-stone-100 dark:bg-neutral-950/70 px-3.5 py-2 text-xs font-medium text-amber-400 hover:border-amber-400/50 hover:bg-amber-400/10 transition-colors"
                      >
                        Open Booking &rarr;
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
