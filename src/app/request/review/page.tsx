'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import BookingWizardShell from '@/components/BookingWizardShell'
import {
  clearBookingDraft,
  loadBookingDraft,
  SERVICE_LABELS,
  type BookingDraft,
} from '@/lib/booking-draft'

export default function RequestStep4Page() {
  const [draft, setDraft] = useState<BookingDraft | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [bookingRef, setBookingRef] = useState<string | null>(null)

  useEffect(() => {
    const loaded = loadBookingDraft()
    setTimeout(() => setDraft(loaded), 0)
  }, [])

  const handleSubmit = async () => {
    if (!draft) return
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const data = (await res.json()) as { bookingRef?: string; error?: string }
      if (!res.ok || !data.bookingRef) {
        setError(data.error || 'Could not submit booking request. Please try again.')
        setSubmitting(false)
        return
      }
      setBookingRef(data.bookingRef)
      clearBookingDraft()
    } catch {
      setError('Network error while submitting your booking request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BookingWizardShell
      currentStep={4}
      title={bookingRef ? 'Booking Request Received' : 'Review & Submit Request'}
      subtitle={
        bookingRef
          ? 'Save your booking reference code below. We will reply with a custom quotation within 24 hours.'
          : 'Confirm your session, schedule, and contact details before sending your request to Charitha Dissanayaka Photography.'
      }
    >
      {!draft ? (
        <div className="py-12 flex justify-center">
          <div className="studio-loader-sm" />
        </div>
      ) : bookingRef ? (
        <div className="py-8 flex flex-col items-center text-center gap-5">
          <div className="w-14 h-14 rounded-full bg-gold/15 border border-gold/50 flex items-center justify-center text-gold">
            <span className="material-symbols-outlined text-[30px]" aria-hidden="true">
              check_circle
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[12px] uppercase tracking-widest text-gold">
              Reference Code
            </span>
            <p className="font-display text-[32px] font-extrabold tracking-tight text-light-ink dark:text-dark-ink">
              {bookingRef}
            </p>
            <p className="text-[14px] text-light-muted dark:text-dark-muted max-w-md mt-1">
              Your inquiry is marked <strong className="text-gold">pending_review</strong>. A
              confirmation email has been queued for {draft.clientEmail || 'your inbox'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="px-6 py-3 rounded-full bg-gold text-on-gold text-[13px] font-bold hover:opacity-90 transition-opacity"
            >
              Back to Home
            </Link>
            <Link
              href="/gallery"
              className="px-6 py-3 rounded-full border border-light-hairline dark:border-dark-hairline text-[13px] font-semibold text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
            >
              Explore Gallery
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Step 1 Summary */}
          <div className="rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
                01. Session
              </span>
              <Link href="/request" className="text-[12px] font-semibold text-gold hover:underline">
                Edit
              </Link>
            </div>
            <p className="text-[15px] font-semibold text-light-ink dark:text-dark-ink">
              {SERVICE_LABELS[draft.service]} · {draft.format}
            </p>
            {draft.service === 'graduation' && draft.university && (
              <p className="text-[13px] text-light-muted dark:text-dark-muted">
                University: {draft.university}
              </p>
            )}
          </div>

          {/* Step 2 Summary */}
          <div className="rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
                02. Schedule &amp; Venue
              </span>
              <Link
                href="/request/schedule"
                className="text-[12px] font-semibold text-gold hover:underline"
              >
                Edit
              </Link>
            </div>
            <p className="text-[14px] text-light-ink dark:text-dark-ink">
              <strong>Date &amp; Time:</strong> {draft.preferredDate || 'Not set'} at{' '}
              {draft.preferredTime || '09:00'} (Asia/Colombo, IST +05:30)
            </p>
            <p className="text-[14px] text-light-ink dark:text-dark-ink">
              <strong>Venue:</strong> {draft.venue || 'Not set'}
            </p>
            {draft.details && (
              <p className="text-[13px] text-light-muted dark:text-dark-muted">{draft.details}</p>
            )}
          </div>

          {/* Step 3 Summary */}
          <div className="rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
                03. Contact &amp; Slip
              </span>
              <Link
                href="/request/details"
                className="text-[12px] font-semibold text-gold hover:underline"
              >
                Edit
              </Link>
            </div>
            <p className="text-[14px] text-light-ink dark:text-dark-ink">
              <strong>Name:</strong> {draft.clientName || 'Not set'}
            </p>
            <p className="text-[14px] text-light-ink dark:text-dark-ink">
              <strong>Email:</strong> {draft.clientEmail || 'Not set'}
            </p>
            <p className="text-[14px] text-light-ink dark:text-dark-ink">
              <strong>Phone / WhatsApp:</strong> {draft.clientPhone || 'Not set'}
            </p>
            {draft.depositRef && (
              <p className="text-[13px] text-light-muted dark:text-dark-muted">
                Deposit Ref: {draft.depositRef}
              </p>
            )}
            {draft.slipFileName && (
              <p className="text-[13px] text-gold">Attached Slip: {draft.slipFileName}</p>
            )}
            {draft.notes && (
              <p className="text-[13px] text-light-muted dark:text-dark-muted">Notes: {draft.notes}</p>
            )}
          </div>

          {/* Quotation Disclaimer */}
          <div className="rounded-xl border border-gold/35 bg-gold/5 p-4 text-[13px] text-light-muted dark:text-dark-muted">
            <strong className="text-light-ink dark:text-dark-ink">Quotation Disclaimer:</strong>{' '}
            Submitting this form does not finalize payment. Final package pricing is customized
            based on duration, location, and deliverables and sent via email/WhatsApp within 24
            hours.
          </div>

          {error && <p className="text-[13px] text-red-500 font-medium">{error}</p>}

          <div className="pt-4 border-t border-light-hairline dark:border-dark-hairline flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/request/details"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-light-hairline dark:border-dark-hairline text-[13px] font-semibold text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to Details</span>
            </Link>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-on-gold text-[13px] font-bold hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <span>{submitting ? 'Submitting...' : 'Submit Booking Request'}</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                send
              </span>
            </button>
          </div>
        </div>
      )}
    </BookingWizardShell>
  )
}
