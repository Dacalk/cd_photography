'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import BookingWizardShell from '@/components/BookingWizardShell'
import {
  DEFAULT_UNIVERSITY,
  loadBookingDraft,
  saveBookingDraft,
  type BookingDraft,
  type BookingFormat,
  type BookingService,
} from '@/lib/booking-draft'

const SERVICES: { id: BookingService; title: string; subtitle: string; icon: string }[] = [
  { id: 'graduation', title: 'Graduation Shoot', subtitle: 'Individual, Couple & Group', icon: 'school' },
  { id: 'event', title: 'Event Coverage', subtitle: 'Corporate, Concert & Gala', icon: 'event' },
  { id: 'birthday', title: 'Birthday Shoot', subtitle: 'Intimate & Milestone Parties', icon: 'cake' },
  { id: 'portrait', title: 'Portrait Session', subtitle: 'Solo, Couple & Creative Brand', icon: 'photo_camera' },
]

const FORMATS: { id: BookingFormat; desc: string }[] = [
  { id: 'Individual', desc: '1-person focused coverage' },
  { id: 'Couple', desc: '2-person portrait & candid set' },
  { id: 'Group', desc: 'Friends, batch or family group' },
]

export default function RequestStep1Page() {
  const router = useRouter()
  const [draft, setDraft] = useState<BookingDraft | null>(null)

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    saveBookingDraft(draft)
    router.push('/request/schedule')
  }

  return (
    <BookingWizardShell
      currentStep={1}
      title="Select Your Session"
      subtitle="Choose the occasion and format for your shoot. You can review or edit every detail before submitting."
    >
      {!draft ? (
        <div className="py-12 flex justify-center">
          <div className="studio-loader-sm" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-7">
          {/* Service selection */}
          <div className="flex flex-col gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
              01. Session Type
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SERVICES.map((svc) => {
                const active = draft.service === svc.id
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() =>
                      update({
                        service: svc.id,
                        university:
                          svc.id === 'graduation' && !draft.university.trim()
                            ? DEFAULT_UNIVERSITY
                            : draft.university,
                      })
                    }
                    className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-gold bg-gold/10 ring-1 ring-gold/40'
                        : 'border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas hover:border-gold/60'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[22px] mt-0.5 shrink-0 ${
                        active ? 'text-gold' : 'text-light-muted dark:text-dark-muted'
                      }`}
                      aria-hidden="true"
                    >
                      {svc.icon}
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-display text-[15px] font-bold text-light-ink dark:text-dark-ink">
                        {svc.title}
                      </span>
                      <span className="text-[13px] text-light-muted dark:text-dark-muted">
                        {svc.subtitle}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Format selection */}
          <div className="flex flex-col gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
              02. Package Format
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {FORMATS.map((fmt) => {
                const active = draft.format === fmt.id
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => update({ format: fmt.id })}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-gold bg-gold/10 text-gold'
                        : 'border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink hover:border-gold/60'
                    }`}
                  >
                    <div className="font-semibold text-[14px]">{fmt.id}</div>
                    <div className="text-[12px] text-light-muted dark:text-dark-muted mt-1">
                      {fmt.desc}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* University field (shown for Graduation) */}
          {draft.service === 'graduation' && (
            <div className="flex flex-col gap-2">
              <label
                htmlFor="university"
                className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold"
              >
                03. University / Campus
              </label>
              <input
                id="university"
                type="text"
                value={draft.university}
                onChange={(e) => update({ university: e.target.value })}
                placeholder="e.g., Wayamba University of Sri Lanka"
                className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink placeholder:text-light-muted dark:placeholder:text-dark-muted px-4 py-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold"
              />
            </div>
          )}

          <div className="pt-4 border-t border-light-hairline dark:border-dark-hairline flex items-center justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-on-gold text-[13px] font-bold hover:opacity-90 transition-opacity"
            >
              <span>Continue to Schedule</span>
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
