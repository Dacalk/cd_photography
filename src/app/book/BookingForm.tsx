'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { submitBookingRequest } from './actions'

export interface BookingServiceOption {
  id: string
  name: string
  description: string | null
}

export interface UnavailableSlot {
  start: string
  end: string
  label: string
  isFullDay: boolean
}

export interface StudioBankDetails {
  bank_name: string
  account_name: string
  account_number: string
  branch_name: string
  payment_instructions: string
}

function formatColomboSlot(slot: UnavailableSlot): string {
  const startDate = new Date(slot.start)
  const endDate = new Date(slot.end)
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return slot.label
  }
  if (slot.isFullDay) {
    const dateText = new Intl.DateTimeFormat('en-LK', {
      dateStyle: 'medium',
      timeZone: 'Asia/Colombo',
    }).format(startDate)
    return `${dateText} (Full Day)`
  }
  const dateText = new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeZone: 'Asia/Colombo',
  }).format(startDate)
  const startTimeText = new Intl.DateTimeFormat('en-LK', {
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(startDate)
  const endTimeText = new Intl.DateTimeFormat('en-LK', {
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(endDate)
  return `${dateText}, ${startTimeText} – ${endTimeText}`
}

function checkSlotOverlap(
  requestedDate: string,
  requestedTime: string,
  unavailableSlots: UnavailableSlot[]
): boolean {
  if (!requestedDate || unavailableSlots.length === 0) return false

  // Check full-day blocks against the selected Sri Lanka date
  const dayStartMs = new Date(`${requestedDate}T00:00:00+05:30`).getTime()
  const dayEndMs = new Date(`${requestedDate}T23:59:59+05:30`).getTime()

  for (const slot of unavailableSlots) {
    const slotStartMs = new Date(slot.start).getTime()
    const slotEndMs = new Date(slot.end).getTime()
    if (Number.isNaN(slotStartMs) || Number.isNaN(slotEndMs)) continue

    if (slot.isFullDay && slotStartMs < dayEndMs && slotEndMs > dayStartMs) {
      return true
    }
  }

  if (!requestedTime) return false

  const normalizedTime =
    requestedTime.length === 5 ? `${requestedTime}:00` : requestedTime
  const reqStartMs = new Date(`${requestedDate}T${normalizedTime}+05:30`).getTime()
  if (Number.isNaN(reqStartMs)) return false
  const reqEndMs = reqStartMs + 2 * 60 * 60 * 1000

  return unavailableSlots.some((slot) => {
    const slotStartMs = new Date(slot.start).getTime()
    const slotEndMs = new Date(slot.end).getTime()
    if (Number.isNaN(slotStartMs) || Number.isNaN(slotEndMs)) return false
    return slotStartMs < reqEndMs && slotEndMs > reqStartMs
  })
}

type ServiceCategory =
  | 'graduation'
  | 'birthday'
  | 'events'
  | 'portrait'
  | 'custom'

const GRADUATION_TYPES = ['Individual', 'Couple', 'Group'] as const
const COVERAGE_DURATIONS = ['2 Hours', '4 Hours', 'Full Day'] as const
const PORTRAIT_STYLES = [
  'Outdoor / Lifestyle',
  'Editorial / Creative',
  'Corporate Headshot',
  'Couple Portrait',
] as const

function getServiceCategory(serviceName: string): ServiceCategory {
  const name = serviceName.toLowerCase()
  if (name.includes('graduation')) return 'graduation'
  if (name.includes('birthday')) return 'birthday'
  if (name.includes('event') || name.includes('function')) return 'events'
  if (name.includes('portrait')) return 'portrait'
  return 'custom'
}

interface BookingFormProps {
  services: BookingServiceOption[]
  initialServiceId?: string
  unavailableSlots?: UnavailableSlot[]
  bankDetails?: StudioBankDetails | null
}

export default function BookingForm({
  services,
  initialServiceId,
  unavailableSlots = [],
  bankDetails = null,
}: BookingFormProps) {
  const defaultServiceId =
    initialServiceId && services.some((s) => s.id === initialServiceId)
      ? initialServiceId
      : services[0]?.id ?? ''

  const [selectedServiceId, setSelectedServiceId] = useState(defaultServiceId)
  const [graduationType, setGraduationType] = useState<string>('Individual')
  const [universityName, setUniversityName] = useState('')
  const [graduateCount, setGraduateCount] = useState('')
  const [eventTitle, setEventTitle] = useState('')
  const [guestCount, setGuestCount] = useState('')
  const [coverageDuration, setCoverageDuration] = useState<string>('4 Hours')
  const [portraitStyle, setPortraitStyle] = useState<string>(
    'Outdoor / Lifestyle'
  )
  const [requestedDate, setRequestedDate] = useState('')
  const [requestedTime, setRequestedTime] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedBookingId, setSubmittedBookingId] = useState<string | null>(
    null
  )
  const [copiedAccount, setCopiedAccount] = useState(false)
  const [paymentSlipName, setPaymentSlipName] = useState<string | null>(null)
  const [paymentSlipSize, setPaymentSlipSize] = useState<string | null>(null)

  async function handleCopyAccount() {
    if (!bankDetails?.account_number) return
    try {
      await navigator.clipboard.writeText(bankDetails.account_number)
      setCopiedAccount(true)
      setTimeout(() => setCopiedAccount(false), 2000)
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  }

  function handlePaymentSlipChange(file: File | null) {
    if (!file) {
      setPaymentSlipName(null)
      setPaymentSlipSize(null)
      return
    }
    const isAllowedType =
      file.type === 'application/pdf' || file.type.startsWith('image/')
    if (!isAllowedType) {
      setError('Payment slip must be an image (JPG, PNG, WEBP) or PDF file.')
      setPaymentSlipName(null)
      setPaymentSlipSize(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Payment slip file size must be 5 MB or less.')
      setPaymentSlipName(null)
      setPaymentSlipSize(null)
      return
    }
    setError(null)
    setPaymentSlipName(file.name)
    setPaymentSlipSize(
      file.size < 1024 * 1024
        ? `${Math.round(file.size / 1024)} KB`
        : `${(file.size / (1024 * 1024)).toFixed(1)} MB`
    )
  }

  const hasSlotConflict = checkSlotOverlap(
    requestedDate,
    requestedTime,
    unavailableSlots
  )

  const selectedService = services.find((s) => s.id === selectedServiceId)
  const category: ServiceCategory = selectedService
    ? getServiceCategory(selectedService.name)
    : 'custom'

  const requirementsRequired = category === 'events' || category === 'custom'

  function handleServiceChange(nextServiceId: string) {
    setSelectedServiceId(nextServiceId)
    // Reset all service-specific sub-fields cleanly
    setGraduationType('Individual')
    setUniversityName('')
    setGraduateCount('')
    setEventTitle('')
    setGuestCount('')
    setCoverageDuration('4 Hours')
    setPortraitStyle('Outdoor / Lifestyle')
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const formData = new FormData(event.currentTarget)
      const result = await submitBookingRequest(formData)

      if (!result.success) {
        setError(result.error)
        return
      }

      setSubmittedBookingId(result.bookingId)
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submittedBookingId) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-neutral-900/70 p-8 sm:p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-400 text-xl">
          &#10003;
        </div>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight text-neutral-100">
          Booking request received
        </h2>
        <p className="mt-3 max-w-lg mx-auto text-sm leading-relaxed text-neutral-400">
          Thank you for reaching out. Your request is now pending review—our
          photographer will check availability and send you a custom quotation.
          Please note that your date is not confirmed until the quotation is
          approved.
        </p>

        <div className="mt-6 inline-block rounded-xl border border-neutral-800 bg-neutral-950 px-5 py-3">
          <p className="text-xs uppercase tracking-wider text-neutral-500">
            Booking Reference ID
          </p>
          <p className="mt-1 font-mono text-sm font-medium text-amber-400 break-all">
            {submittedBookingId}
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
          >
            Back to Portfolio
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedBookingId(null)
              setError(null)
            }}
            className="rounded-xl border border-neutral-800 bg-neutral-950 px-5 py-2.5 text-sm font-medium text-neutral-200 hover:border-neutral-700 transition-colors cursor-pointer"
          >
            Submit Another Request
          </button>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-6 sm:p-8 shadow-2xl shadow-black/40 space-y-6"
    >
      <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs sm:text-sm leading-relaxed text-amber-200/90">
        <strong className="font-semibold text-amber-300">Note:</strong>{' '}
        Submitting this form requests a custom quotation and does{' '}
        <span className="underline underline-offset-2">not</span> confirm your
        date until it has been reviewed and quoted by the photographer.
      </div>

      {unavailableSlots.length > 0 && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 px-4 py-3.5 space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-400">
            Unavailable / Booked Dates (Asia/Colombo)
          </p>
          <ul className="flex flex-wrap gap-2">
            {unavailableSlots.slice(0, 8).map((slot, index) => (
              <li
                key={`${slot.start}-${index}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-xs text-red-200"
              >
                <span className="font-medium text-red-300">{slot.label}:</span>
                <span>{formatColomboSlot(slot)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {services.length === 0 && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-sm text-neutral-400">
          No active services are currently listed. Please check back soon or
          contact the studio directly.
        </div>
      )}

      {/* Core Contact & Service Selection */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="full_name"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Full Name <span className="text-amber-400">*</span>
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            required
            placeholder="e.g. Nethmi Perera"
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Email Address <span className="text-amber-400">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="phone"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Phone / WhatsApp <span className="text-amber-400">*</span>
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            required
            placeholder="+94 77 123 4567"
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="service_id"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Photography Service <span className="text-amber-400">*</span>
          </label>
          <select
            id="service_id"
            name="service_id"
            required
            value={selectedServiceId}
            onChange={(e) => handleServiceChange(e.target.value)}
            disabled={services.length === 0}
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors disabled:opacity-60"
          >
            {services.length === 0 ? (
              <option value="">No services available</option>
            ) : (
              services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Dynamic Service-Specific Fields */}
      {category === 'graduation' && (
        <div className="rounded-xl border border-neutral-800/90 bg-neutral-950/40 p-5 space-y-5">
          <div>
            <p className="text-sm font-medium text-neutral-300 mb-3">
              Graduation Package Type <span className="text-amber-400">*</span>
            </p>
            <div className="grid grid-cols-3 gap-3">
              {GRADUATION_TYPES.map((type) => {
                const isSelected = graduationType === type
                return (
                  <label
                    key={type}
                    className={`flex items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                        : 'border-neutral-800 bg-neutral-950/70 text-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="graduation_type"
                      value={type}
                      checked={isSelected}
                      onChange={() => {
                        setGraduationType(type)
                        if (type !== 'Group') {
                          setGraduateCount('')
                        }
                      }}
                      className="sr-only"
                      required
                    />
                    {type}
                  </label>
                )
              })}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className={graduationType === 'Group' ? '' : 'sm:col-span-2'}>
              <label
                htmlFor="university_name"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                University / Institute
              </label>
              <input
                id="university_name"
                name="university_name"
                type="text"
                value={universityName}
                onChange={(e) => setUniversityName(e.target.value)}
                placeholder="e.g. NSBM Green University"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
              />
            </div>

            {graduationType === 'Group' && (
              <div>
                <label
                  htmlFor="graduate_count"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Number of Graduates
                </label>
                <input
                  id="graduate_count"
                  name="graduate_count"
                  type="number"
                  min={2}
                  value={graduateCount}
                  onChange={(e) => setGraduateCount(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {category === 'events' && (
        <div className="rounded-xl border border-neutral-800/90 bg-neutral-950/40 p-5 space-y-5">
          <div>
            <label
              htmlFor="event_title"
              className="block text-sm font-medium text-neutral-300 mb-2"
            >
              Event / Function Name <span className="text-amber-400">*</span>
            </label>
            <input
              id="event_title"
              name="event_title"
              type="text"
              required
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="e.g. Annual Awards Night 2026"
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="guest_count"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Estimated Guest Count{' '}
                <span className="text-neutral-500 font-normal">(optional)</span>
              </label>
              <input
                id="guest_count"
                name="guest_count"
                type="number"
                min={1}
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
                placeholder="e.g. 120"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="coverage_duration"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Coverage Duration
              </label>
              <select
                id="coverage_duration"
                name="coverage_duration"
                value={coverageDuration}
                onChange={(e) => setCoverageDuration(e.target.value)}
                className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
              >
                {COVERAGE_DURATIONS.map((duration) => (
                  <option key={duration} value={duration}>
                    {duration}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {category === 'portrait' && (
        <div className="rounded-xl border border-neutral-800/90 bg-neutral-950/40 p-5">
          <label
            htmlFor="portrait_style"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Portrait Style
          </label>
          <select
            id="portrait_style"
            name="portrait_style"
            value={portraitStyle}
            onChange={(e) => setPortraitStyle(e.target.value)}
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
          >
            {PORTRAIT_STYLES.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </div>
      )}

      {category === 'custom' && (
        <div className="rounded-xl border border-neutral-800/90 bg-neutral-950/40 p-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="event_title"
              className="block text-sm font-medium text-neutral-300 mb-2"
            >
              Project / Shoot Title <span className="text-amber-400">*</span>
            </label>
            <input
              id="event_title"
              name="event_title"
              type="text"
              required
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="e.g. Brand Lookbook Shoot"
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="guest_count"
              className="block text-sm font-medium text-neutral-300 mb-2"
            >
              Estimated Attendees{' '}
              <span className="text-neutral-500 font-normal">(optional)</span>
            </label>
            <input
              id="guest_count"
              name="guest_count"
              type="number"
              min={1}
              value={guestCount}
              onChange={(e) => setGuestCount(e.target.value)}
              placeholder="e.g. 15"
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
            />
          </div>
        </div>
      )}

      {/* Core Schedule & Location Fields */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="requested_date"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Preferred Date <span className="text-amber-400">*</span>
          </label>
          <input
            id="requested_date"
            name="requested_date"
            type="date"
            required
            value={requestedDate}
            onChange={(e) => setRequestedDate(e.target.value)}
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors [color-scheme:dark]"
          />
        </div>

        <div>
          <label
            htmlFor="requested_time"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Preferred Start Time (IST / +05:30){' '}
            <span className="text-amber-400">*</span>
          </label>
          <input
            id="requested_time"
            name="requested_time"
            type="time"
            required
            value={requestedTime}
            onChange={(e) => setRequestedTime(e.target.value)}
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors [color-scheme:dark]"
          />
        </div>

        {hasSlotConflict && (
          <div
            role="alert"
            className="sm:col-span-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            This date/time is already booked or unavailable. Please choose
            another date or time slot.
          </div>
        )}

        <div className="sm:col-span-2">
          <label
            htmlFor="location"
            className="block text-sm font-medium text-neutral-300 mb-2"
          >
            Venue / Location <span className="text-amber-400">*</span>
          </label>
          <input
            id="location"
            name="location"
            type="text"
            required
            placeholder="e.g. BMICH, Colombo 07"
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="requirements"
          className="block text-sm font-medium text-neutral-300 mb-2"
        >
          Shoot Requirements &amp; Details{' '}
          {requirementsRequired ? (
            <span className="text-amber-400">*</span>
          ) : (
            <span className="text-neutral-500 font-normal">(optional)</span>
          )}
        </label>
        <textarea
          id="requirements"
          name="requirements"
          required={requirementsRequired}
          rows={4}
          placeholder="Tell us about expected hours, coverage style, deliverables (albums, prints, edited digital gallery), or any special requests..."
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950/80 px-4 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors resize-y"
        />
      </div>

      {/* 50% Advance Deposit Payment Section */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-100">
            50% Advance Deposit Payment
          </h3>
          <p className="mt-1 text-xs text-neutral-400">
            Once your custom quotation is approved, a 50% advance deposit
            confirms your booking date.
          </p>
        </div>

        {!bankDetails?.account_number ? (
          <p className="text-xs text-neutral-400 italic">
            Bank transfer details will be shared upon request review, or contact
            us directly.
          </p>
        ) : (
          <div className="rounded-lg border border-neutral-800/80 bg-neutral-900/60 p-4 space-y-2.5 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">Bank Name</span>
              <span className="font-medium text-neutral-100 text-right">
                {bankDetails.bank_name}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">Account Name</span>
              <span className="font-medium text-neutral-100 text-right">
                {bankDetails.account_name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-500">Account Number</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-amber-300">
                  {bankDetails.account_number}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="rounded-md border border-neutral-700 bg-neutral-950 px-2.5 py-1 text-[11px] font-medium text-neutral-200 hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  {copiedAccount ? 'Copied!' : 'Copy Account No.'}
                </button>
              </div>
            </div>
            {bankDetails.branch_name && (
              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">Branch</span>
                <span className="font-medium text-neutral-200 text-right">
                  {bankDetails.branch_name}
                </span>
              </div>
            )}
            {bankDetails.payment_instructions && (
              <div className="border-t border-neutral-800 pt-2.5 text-neutral-300 whitespace-pre-wrap leading-relaxed">
                {bankDetails.payment_instructions}
              </div>
            )}
          </div>
        )}

        <div className="border-t border-neutral-800/80 pt-3">
          <label
            htmlFor="payment_slip"
            className="block text-xs font-medium uppercase tracking-wider text-neutral-300 mb-2"
          >
            Upload Payment Slip{' '}
            <span className="text-neutral-500 font-normal normal-case">
              (Image or PDF, max 5 MB &bull; optional)
            </span>
          </label>
          <input
            id="payment_slip"
            name="payment_slip"
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) =>
              handlePaymentSlipChange(e.target.files?.[0] ?? null)
            }
            className="block w-full text-xs text-neutral-300 file:mr-3 file:rounded-lg file:border file:border-neutral-700 file:bg-neutral-900 file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-amber-300 hover:file:border-amber-400/50 hover:file:bg-neutral-800 file:transition-colors file:cursor-pointer cursor-pointer"
          />
          {paymentSlipName && (
            <p className="mt-2 text-xs text-emerald-300">
              Attached: <span className="font-medium">{paymentSlipName}</span>
              {paymentSlipSize ? ` (${paymentSlipSize})` : ''}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
        <Link
          href="/"
          className="text-center text-sm text-neutral-400 hover:text-neutral-200 transition-colors"
        >
          &larr; Back to portfolio
        </Link>
        <button
          type="submit"
          disabled={isSubmitting || services.length === 0 || hasSlotConflict}
          className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-semibold text-neutral-950 hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-neutral-900 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {isSubmitting ? 'Submitting request...' : 'Request Custom Quote'}
        </button>
      </div>
    </form>
  )
}
