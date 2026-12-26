'use client'

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import BookingWizardShell from '@/components/BookingWizardShell'
import { loadBookingDraft, saveBookingDraft, type BookingDraft } from '@/lib/booking-draft'

const MAX_SLIP_BYTES = 5 * 1024 * 1024 // 5MB

export default function RequestStep3Page() {
  const router = useRouter()
  const [draft, setDraft] = useState<BookingDraft | null>(null)
  const [slipError, setSlipError] = useState('')

  useEffect(() => {
    const loaded = loadBookingDraft()
    saveBookingDraft(loaded)
    setTimeout(() => setDraft(loaded), 0)
  }, [])

  const update = (patch: Partial<BookingDraft>) => {
    setDraft((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...patch }
      saveBookingDraft(next)
      return next
    })
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSlipError('')
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > MAX_SLIP_BYTES) {
      setSlipError('Please upload a file smaller than 5 MB (PNG, JPG, or PDF).')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      update({
        slipFileName: file.name,
        slipDataUrl: result,
        slipMimeType: file.type || 'application/octet-stream',
      })
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    saveBookingDraft(draft)
    router.push('/request/review')
  }

  return (
    <BookingWizardShell
      currentStep={3}
      title="Your Contact Details & Advance Slip"
      subtitle="Share how we should reach you with your custom quotation. If you have already paid your 50% advance, attach the slip below."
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
                htmlFor="client-name"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                Full Name
              </label>
              <input
                id="client-name"
                type="text"
                required
                value={draft.clientName}
                onChange={(e) => update({ clientName: e.target.value })}
                placeholder="e.g., Dulan Nithila"
                className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="client-email"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                Email Address
              </label>
              <input
                id="client-email"
                type="email"
                required
                value={draft.clientEmail}
                onChange={(e) => update({ clientEmail: e.target.value })}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="client-phone"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                Phone / WhatsApp
              </label>
              <input
                id="client-phone"
                type="tel"
                required
                value={draft.clientPhone}
                onChange={(e) => update({ clientPhone: e.target.value })}
                placeholder="+94 77 123 4567"
                className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="deposit-ref"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                Deposit Reference (Optional)
              </label>
              <input
                id="deposit-ref"
                type="text"
                value={draft.depositRef}
                onChange={(e) => update({ depositRef: e.target.value })}
                placeholder="e.g., BOC-TXN-98432"
                className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="notes"
              className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
            >
              Optional Notes
            </label>
            <textarea
              id="notes"
              rows={3}
              value={draft.notes}
              onChange={(e) => update({ notes: e.target.value })}
              placeholder="Any special requests or questions for Charitha..."
              className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
            />
          </div>

          {/* Advance Payment Slip Upload */}
          <div className="flex flex-col gap-2.5">
            <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
              Advance Payment Slip (Optional · PNG, JPG, PDF up to 5 MB)
            </span>
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gold/60 bg-light-canvas dark:bg-dark-canvas px-4 py-6 cursor-pointer hover:bg-gold/5 transition-colors">
              <span className="material-symbols-outlined text-[28px] text-gold" aria-hidden="true">
                upload_file
              </span>
              <span className="text-[13px] font-semibold text-light-ink dark:text-dark-ink">
                {draft.slipFileName ? draft.slipFileName : 'Click to upload advance payment slip'}
              </span>
              <span className="text-[12px] text-light-muted dark:text-dark-muted">
                Stored securely in studio Supabase Storage (`booking-slips`)
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {slipError && <p className="text-[12px] text-red-500 font-medium">{slipError}</p>}
            {draft.slipFileName && (
              <button
                type="button"
                onClick={() => update({ slipFileName: '', slipDataUrl: '', slipMimeType: '' })}
                className="self-start text-[12px] text-light-muted dark:text-dark-muted hover:text-gold underline"
              >
                Remove uploaded slip
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-light-hairline dark:border-dark-hairline flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/request/schedule"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-light-hairline dark:border-dark-hairline text-[13px] font-semibold text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to Schedule</span>
            </Link>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-on-gold text-[13px] font-bold hover:opacity-90 transition-opacity"
            >
              <span>Review Request</span>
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
