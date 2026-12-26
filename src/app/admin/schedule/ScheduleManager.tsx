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
              ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
              : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Block Out Dates Form + Active Blocks */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              Block Unavailable Dates
            </h2>
            <p className="mt-1 text-xs text-[#9E9EA8]">
              Mark personal leave, university exams, or gear maintenance windows
              (Asia/Colombo, +05:30).
            </p>

            <form onSubmit={handleAddBlock} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="block_title"
                  className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                >
                  Title <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  id="block_title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. University Exams / Gear Maintenance"
                  className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#EAE6DF] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isFullDay}
                  onChange={(e) => setIsFullDay(e.target.checked)}
                  className="h-4 w-4 rounded border-[#2A2A32] bg-[#141416] accent-[#D4AF37]"
                />
                Block entire day (00:00 &ndash; 23:59)
              </label>

              {isFullDay ? (
                <div>
                  <label
                    htmlFor="block_full_date"
                    className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                  >
                    Date <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    id="block_full_date"
                    type="date"
                    required
                    value={fullDayDate}
                    onChange={(e) => setFullDayDate(e.target.value)}
                    className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
              ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="block_start"
                    className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                  >
                    Start <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    id="block_start"
                    type="datetime-local"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2.5 text-sm text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="block_end"
                    className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                  >
                    End <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    id="block_end"
                    type="datetime-local"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2.5 text-sm text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
              </div>
              )}

              <div>
                <label
                  htmlFor="block_reason"
                  className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                >
                  Reason / Notes{' '}
                  <span className="text-[#9E9EA8]/70 font-normal">
                    (optional)
                  </span>
                </label>
                <input
                  id="block_reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional details for internal reference"
                  className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Saving block...' : 'Block Time Window'}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#2A2A32] px-6 py-4">
              <h3 className="text-sm font-semibold text-[#EAE6DF]">
                Blocked Windows
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#9E9EA8]">
                {blocks.length} total
              </span>
            </div>

            {blocks.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-[#9E9EA8]">
                No unavailable periods blocked.
              </div>
            ) : (
              <ul className="divide-y divide-[#2A2A32]">
                {blocks.map((block) => (
                  <li
                    key={block.id}
                    className="flex items-start justify-between gap-3 px-6 py-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#EAE6DF]">
                        {block.reason || 'Unavailable'}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#FB7185]">
                        {formatColomboDateTime(block.starts_at)} &rarr;{' '}
                        {formatColomboDateTime(block.ends_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === block.id}
                      onClick={() => handleDeleteBlock(block.id)}
                      className="shrink-0 rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/10 px-2.5 py-1 text-xs font-medium text-[#FB7185] hover:bg-[#FB7185]/20 transition-colors cursor-pointer disabled:opacity-50"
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
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#2A2A32] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#EAE6DF]">
                  Upcoming Confirmed Shoots
                </h2>
                <p className="mt-0.5 text-xs text-[#9E9EA8]">
                  Chronological schedule in Asia/Colombo
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#34D399]">
                {confirmedShoots.length} confirmed
              </span>
            </div>

            {confirmedShoots.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#9E9EA8]">
                No confirmed shoots scheduled yet.
              </div>
            ) : (
              <ul className="divide-y divide-[#2A2A32]">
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
                      className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium uppercase tracking-wider text-[#D4AF37]">
                            {shoot.service_name}
                          </span>
                          <span className="text-[#9E9EA8]">&bull;</span>
                          <span className="text-xs text-[#9E9EA8]">
                            {shoot.client_name}
                          </span>
                        </div>
                        <p className="text-base font-semibold text-[#EAE6DF]">
                          {shoot.event_title ?? 'Confirmed Shoot'}
                        </p>
                        <p className="font-mono text-xs text-[#EAE6DF]/90">
                          {startDisplay}
                          {endDisplay ? ` — ${endDisplay}` : ''}
                        </p>
                        <p className="text-xs text-[#9E9EA8]">
                          Venue: {shoot.location}
                        </p>
                      </div>

                      <Link
                        href={`/admin/bookings/${shoot.id}`}
                        className="shrink-0 self-start sm:self-center rounded-full border border-[#D4AF37]/60 bg-transparent px-4 py-1.5 text-xs font-medium text-[#EAE6DF] hover:bg-[#D4AF37]/10 transition-colors"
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
