'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import BookingWizardShell from '@/components/BookingWizardShell'
import { loadBookingDraft, saveBookingDraft, type BookingDraft } from '@/lib/booking-draft'

const VENUE_QUICK_PICKS = [
  'BMICH, Colombo',
  'NSBM Green University',
  'Wayamba University of Sri Lanka',
  'Galle Face, Colombo',
  'Kandy / Peradeniya',
  'Ella Highlands',
]

export default function RequestStep2Page() {
  const router = useRouter()
  const [draft, setDraft] = useState<BookingDraft | null>(null)
  const [unavailableDates, setUnavailableDates] = useState<string[]>([])
  const [dateError, setDateError] = useState('')

  useEffect(() => {
    // Load existing draft without clearing preferredDate, preferredTime, or details
    const loaded = loadBookingDraft()
    saveBookingDraft(loaded)
    setTimeout(() => setDraft(loaded), 0)

    fetch('/api/bookings')
      .then((res) => res.json())
      .then((data: { unavailableDates?: string[] }) => {
        if (Array.isArray(data.unavailableDates)) {
          setUnavailableDates(data.unavailableDates)
        }
      })
      .catch(() => {
        setUnavailableDates([])
      })
  }, [])

  const update = (patch: Partial<BookingDraft>) => {
    setDraft((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...patch }
      saveBookingDraft(next)
      return next
    })
  }

  const handleDateChange = (value: string) => {
    update({ preferredDate: value })
    if (value && unavailableDates.includes(value)) {
      setDateError('This date is already booked or blocked (Asia/Colombo). Please pick another date.')
    } else {
      setDateError('')
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    if (draft.preferredDate && unavailableDates.includes(draft.preferredDate)) {
      setDateError('This date is already booked or blocked (Asia/Colombo). Please pick another date.')
      return
    }
    saveBookingDraft(draft)
    router.push('/request/details')
  }

  return (
    <BookingWizardShell
      currentStep={2}
      title="Pick Date, Time & Venue"
      subtitle="All session times are in Asia/Colombo (IST +05:30). Unavailable dates are flagged automatically."
    >
      {!draft ? (
        <div className="py-12 flex justify-center">
          <div className="studio-loader-sm" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="preferred-date"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                Preferred Date (IST)
              </label>
              <input
                id="preferred-date"
                type="date"
                required
                value={draft.preferredDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className={`w-full rounded-xl border bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  dateError
                    ? 'border-red-500'
                    : 'border-light-hairline dark:border-dark-hairline focus:border-gold'
                }`}
              />
              {dateError && (
                <p className="text-[12px] text-red-500 font-medium">{dateError}</p>
              )}
              {unavailableDates.length > 0 && (
                <p className="font-mono text-[11px] text-light-muted dark:text-dark-muted">
                  Unavailable: {unavailableDates.slice(0, 5).join(', ')}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="preferred-time"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                Preferred Time (IST +05:30)
              </label>
              <input
                id="preferred-time"
                type="time"
                required
                value={draft.preferredTime}
                onChange={(e) => update({ preferredTime: e.target.value })}
                className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <label
              htmlFor="venue"
              className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
            >
              Venue / Location
            </label>
            <input
              id="venue"
              type="text"
              required
              value={draft.venue}
              onChange={(e) => update({ venue: e.target.value })}
              placeholder="Type any campus, hotel, or location in Sri Lanka..."
              className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink placeholder:text-light-muted dark:placeholder:text-dark-muted px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
            />
            <div className="flex flex-wrap gap-1.5">
              {VENUE_QUICK_PICKS.map((loc) => {
                const active = draft.venue === loc
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => update({ venue: loc })}
                    className={`px-2.5 py-1 rounded-full border font-mono text-[11px] transition-colors ${
                      active
                        ? 'border-gold bg-gold/10 text-gold'
                        : 'border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold'
                    }`}
                  >
                    {loc}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="details"
              className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
            >
              Session Details / Notes
            </label>
            <textarea
              id="details"
              rows={4}
              value={draft.details}
              onChange={(e) => update({ details: e.target.value })}
              placeholder="Group size, outfit changes, lighting mood, or special moments to capture..."
              className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink placeholder:text-light-muted dark:placeholder:text-dark-muted px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
            />
          </div>

          <div className="pt-4 border-t border-light-hairline dark:border-dark-hairline flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/request"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-light-hairline dark:border-dark-hairline text-[13px] font-semibold text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to Session</span>
            </Link>
            <button
              type="submit"
              disabled={Boolean(dateError)}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-on-gold text-[13px] font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <span>Continue to Details</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </form>
      )}
    </BookingWizardShell>
  )
}
