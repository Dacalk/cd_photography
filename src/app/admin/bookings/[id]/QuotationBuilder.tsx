'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  saveQuotationAndConfirm,
  rejectBooking,
  updateBookingStatus,
} from './actions'
import {
  recordPayment,
  type PaymentMethod,
  type PaymentType,
} from '../../finance/actions'

export interface BookingDetailData {
  id: string
  event_title: string | null
  requested_start: string
  requested_end: string | null
  confirmed_start: string | null
  confirmed_end: string | null
  location: string
  guest_count: number | null
  requirements: string | null
  payment_slip_url?: string | null
  status: string
  admin_notes: string | null
  client: {
    full_name: string
    email: string
    phone: string | null
  }
  service_name: string
}

export interface ExistingQuotationData {
  id: string
  discount_amount: number
  deposit_required: number
  total_amount: number
  valid_until: string | null
  notes: string | null
  status: string
  items: {
    title: string
    description: string
    quantity: number
    unit_price: number
  }[]
}

export interface BookingPaymentItem {
  id: string
  amount: number
  payment_method: string
  reference_no: string | null
  notes: string | null
  paid_at: string
}

export interface BookingHistoryEntry {
  id: string
  old_status: string | null
  new_status: string
  note: string | null
  created_at: string
}

interface QuotationBuilderProps {
  booking: BookingDetailData
  quotation: ExistingQuotationData | null
  history: BookingHistoryEntry[]
  payments: BookingPaymentItem[]
}

interface LineItemDraft {
  id: string
  title: string
  description: string
  quantity: string
  unit_price: string
}

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function formatColomboDisplay(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function toColomboInputValue(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

function fromColomboInputValue(value: string): string {
  if (!value) return ''
  return `${value}:00+05:30`
}

function getStatusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    case 'pending':
      return 'border-amber-400/30 bg-amber-400/10 text-amber-300'
    case 'quoted':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-300'
    case 'completed':
      return 'border-neutral-600 bg-neutral-800/70 text-stone-800 dark:text-neutral-200'
    case 'cancelled':
    case 'rejected':
      return 'border-red-500/30 bg-red-500/10 text-red-300'
    default:
      return 'border-stone-300 dark:border-neutral-700 bg-neutral-800/60 text-stone-700 dark:text-neutral-300'
  }
}

export default function QuotationBuilder({
  booking,
  quotation,
  history,
  payments,
}: QuotationBuilderProps) {
  const router = useRouter()

  const initialStartIso = booking.confirmed_start ?? booking.requested_start
  const initialStartDate = new Date(initialStartIso)
  const fallbackEndIso = !Number.isNaN(initialStartDate.getTime())
    ? new Date(initialStartDate.getTime() + 2 * 60 * 60 * 1000).toISOString()
    : initialStartIso
  const initialEndIso =
    booking.confirmed_end ?? booking.requested_end ?? fallbackEndIso

  const [confirmedStart, setConfirmedStart] = useState(
    toColomboInputValue(initialStartIso)
  )
  const [confirmedEnd, setConfirmedEnd] = useState(
    toColomboInputValue(initialEndIso)
  )

  const [items, setItems] = useState<LineItemDraft[]>(() => {
    if (quotation && quotation.items.length > 0) {
      return quotation.items.map((item, idx) => ({
        id: `item-${idx}`,
        title: item.title,
        description: item.description,
        quantity: String(item.quantity),
        unit_price: String(item.unit_price),
      }))
    }
    return [
      {
        id: 'item-0',
        title: `${booking.service_name} Coverage`,
        description: '',
        quantity: '1',
        unit_price: '',
      },
    ]
  })

  const [discountAmount, setDiscountAmount] = useState(
    quotation ? String(quotation.discount_amount) : '0'
  )
  const [depositRequired, setDepositRequired] = useState(
    quotation ? String(quotation.deposit_required) : '0'
  )
  const [validUntil, setValidUntil] = useState(quotation?.valid_until ?? '')
  const [notes, setNotes] = useState(
    quotation?.notes ?? booking.admin_notes ?? ''
  )

  const [rejectReason, setRejectReason] = useState('')
  const [showRejectBox, setShowRejectBox] = useState(false)

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error'
    text: string
  } | null>(null)
  const [hasConflict, setHasConflict] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [nextItemSeq, setNextItemSeq] = useState(items.length)

  // Inline Payment Form state
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentType, setPaymentType] = useState<PaymentType>('deposit')
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('bank_transfer')
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentDate, setPaymentDate] = useState('')
  const [isRecordingPayment, setIsRecordingPayment] = useState(false)

  const totalQuoted = quotation ? quotation.total_amount : 0
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0)
  const remainingBalance = Math.max(0, totalQuoted - totalPaid)

  const subtotal = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0
    const price = Number(item.unit_price) || 0
    return sum + qty * price
  }, 0)
  const discountNum = Math.max(0, Number(discountAmount) || 0)
  const totalQuote = Math.max(0, subtotal - discountNum)

  function addLineItem() {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${nextItemSeq}`,
        title: '',
        description: '',
        quantity: '1',
        unit_price: '',
      },
    ])
    setNextItemSeq((n) => n + 1)
  }

  function removeLineItem(id: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((i) => i.id !== id) : prev))
  }

  function updateLineItem(
    id: string,
    field: keyof Omit<LineItemDraft, 'id'>,
    value: string
  ) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    )
  }

  async function handleConfirm(forceOverride = false) {
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await saveQuotationAndConfirm(booking.id, {
        items: items.map((item) => ({
          title: item.title,
          description: item.description,
          quantity: Number(item.quantity) || 0,
          unit_price: Number(item.unit_price) || 0,
        })),
        discount_amount: Number(discountAmount) || 0,
        deposit_required: Number(depositRequired) || 0,
        valid_until: validUntil || null,
        notes,
        confirmed_start: fromColomboInputValue(confirmedStart),
        confirmed_end: fromColomboInputValue(confirmedEnd),
        forceOverride,
      })

      if (!result.success) {
        if (result.conflict) {
          setHasConflict(true)
        }
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setHasConflict(false)
      if (result.emailWarning) {
        setFeedback({ type: 'warning', text: result.emailWarning })
      } else {
        setFeedback({ type: 'success', text: result.message })
      }
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred while saving the quotation.',
      })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleReject() {
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await rejectBooking(booking.id, rejectReason)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setShowRejectBox(false)
      setRejectReason('')
      if (result.emailWarning) {
        setFeedback({ type: 'warning', text: result.emailWarning })
      } else {
        setFeedback({ type: 'success', text: result.message })
      }
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred while rejecting the booking.',
      })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleStatusTransition(newStatus: 'completed' | 'cancelled') {
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await updateBookingStatus(
        booking.id,
        newStatus,
        newStatus === 'completed'
          ? 'Shoot marked as completed by admin.'
          : 'Shoot cancelled by admin.'
      )
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred while updating status.',
      })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleRecordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsRecordingPayment(true)

    try {
      const result = await recordPayment({
        booking_id: booking.id,
        amount: Number(paymentAmount),
        payment_type: paymentType,
        method: paymentMethod,
        reference_no: paymentRef,
        paid_at: paymentDate,
      })

      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setPaymentAmount('')
      setPaymentRef('')
      setPaymentDate('')
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred while recording payment.',
      })
    } finally {
      setIsRecordingPayment(false)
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
              : feedback.type === 'warning'
              ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          <p>{feedback.text}</p>
          {hasConflict && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleConfirm(true)}
              className="mt-3 inline-flex items-center rounded-lg border border-amber-400/50 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/25 transition-colors cursor-pointer disabled:opacity-60"
            >
              Override &amp; Confirm Anyway
            </button>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Booking Details & Audit Trail */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
                  {booking.service_name}
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                  {booking.event_title ?? 'Untitled Shoot'}
                </h2>
              </div>
              <span
                className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadgeClass(
                  booking.status
                )}`}
              >
                {booking.status}
              </span>
            </div>

            <div className="border-t border-stone-200 dark:border-neutral-800/80 pt-4 space-y-3 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                  Client
                </p>
                <p className="mt-0.5 font-medium text-stone-900 dark:text-neutral-100">
                  {booking.client.full_name}
                </p>
                <p className="text-stone-600 dark:text-neutral-400">{booking.client.email}</p>
                {booking.client.phone && (
                  <p className="text-stone-600 dark:text-neutral-400">{booking.client.phone}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                    Requested Date &amp; Time
                  </p>
                  <p className="mt-0.5 text-stone-800 dark:text-neutral-200">
                    {formatColomboDisplay(booking.requested_start)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                    Location
                  </p>
                  <p className="mt-0.5 text-stone-800 dark:text-neutral-200">{booking.location}</p>
                </div>
              </div>

              {booking.guest_count !== null && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                    Estimated Guests
                  </p>
                  <p className="mt-0.5 text-stone-800 dark:text-neutral-200">
                    {booking.guest_count}
                  </p>
                </div>
              )}

              <div className="pt-2">
                <p className="text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                  Structured Requirements
                </p>
                <div className="mt-1.5 rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-950/70 p-3.5 text-xs leading-relaxed text-stone-700 dark:text-neutral-300 whitespace-pre-wrap">
                  {booking.requirements || 'No additional notes provided.'}
                </div>
              </div>

              {booking.payment_slip_url && (
                <div className="pt-2">
                  <p className="text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-2">
                    Attached Payment Slip
                  </p>
                  <a
                    href={booking.payment_slip_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 transition-colors"
                  >
                    View / Download Payment Slip ↗
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* Status Controls when confirmed */}
          {booking.status === 'confirmed' && (
            <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                Shoot Status Controls
              </h3>
              <p className="text-xs text-stone-600 dark:text-neutral-400">
                Update the lifecycle status once this confirmed shoot finishes
                or if it needs to be cancelled.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleStatusTransition('completed')}
                  className="rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 transition-colors cursor-pointer disabled:opacity-60"
                >
                  Mark Completed
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleStatusTransition('cancelled')}
                  className="rounded-xl bg-red-500/15 border border-red-500/30 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25 transition-colors cursor-pointer disabled:opacity-60"
                >
                  Cancel Shoot
                </button>
              </div>
            </section>
          )}

          {/* Booking History Audit Trail */}
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 p-6">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100 mb-4">
              Booking History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-neutral-500">
                No history entries recorded yet.
              </p>
            ) : (
              <ol className="space-y-4">
                {history.map((entry) => (
                  <li
                    key={entry.id}
                    className="relative pl-4 border-l border-stone-200 dark:border-neutral-800"
                  >
                    <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full bg-amber-400/80" />
                    <p className="text-xs font-medium text-stone-800 dark:text-neutral-200 capitalize">
                      {entry.old_status
                        ? `${entry.old_status} → ${entry.new_status}`
                        : entry.new_status}
                    </p>
                    {entry.note && (
                      <p className="mt-0.5 text-xs text-stone-600 dark:text-neutral-400">
                        {entry.note}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-stone-500 dark:text-neutral-500">
                      {formatColomboDisplay(entry.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Right Column: Custom Quotation & Approval Form */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 dark:border-neutral-800/80 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 dark:text-neutral-100">
                  Custom Quotation &amp; Schedule Approval
                </h2>
                <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
                  Confirm the shoot window (Asia/Colombo, +05:30) and build an
                  itemized LKR quote.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                <Link
                  href={`/admin/bookings/${booking.id}/quote`}
                  className="rounded-lg border border-stone-300 dark:border-neutral-700 bg-stone-100 dark:bg-neutral-950/70 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
                >
                  Printable Quote Summary ↗
                </Link>
                <Link
                  href={`/admin/bookings/${booking.id}/invoice`}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
                >
                  Generate A5 Invoice ↗
                </Link>
              </div>
            </div>

            {/* Confirmed Start & End */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="confirmed_start"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-2"
                >
                  Confirmed Start
                </label>
                <input
                  id="confirmed_start"
                  type="datetime-local"
                  value={confirmedStart}
                  onChange={(e) => setConfirmedStart(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 [color-scheme:dark]"
                />
              </div>
              <div>
                <label
                  htmlFor="confirmed_end"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-2"
                >
                  Confirmed End
                </label>
                <input
                  id="confirmed_end"
                  type="datetime-local"
                  value={confirmedEnd}
                  onChange={(e) => setConfirmedEnd(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 [color-scheme:dark]"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                  Quotation Line Items (LKR)
                </h3>
                <button
                  type="button"
                  onClick={addLineItem}
                  className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-400/20 transition-colors cursor-pointer"
                >
                  + Add Line Item
                </button>
              </div>

              <div className="space-y-3">
                {items.map((item) => {
                  const lineTotal =
                    (Number(item.quantity) || 0) *
                    (Number(item.unit_price) || 0)
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-950/60 p-4 space-y-3"
                    >
                      <div className="grid gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1">
                            Title
                          </label>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              updateLineItem(item.id, 'title', e.target.value)
                            }
                            placeholder="e.g. 4-Hour Event Coverage"
                            className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1">
                            Qty
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(
                                item.id,
                                'quantity',
                                e.target.value
                              )
                            }
                            className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1">
                            Unit Price (LKR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={item.unit_price}
                            onChange={(e) =>
                              updateLineItem(
                                item.id,
                                'unit_price',
                                e.target.value
                              )
                            }
                            placeholder="0"
                            className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 sm:items-end justify-between">
                        <div className="flex-1">
                          <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1">
                            Description (optional)
                          </label>
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) =>
                              updateLineItem(
                                item.id,
                                'description',
                                e.target.value
                              )
                            }
                            placeholder="Includes edited high-resolution gallery..."
                            className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-xs text-stone-800 dark:text-neutral-200 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4 pt-1">
                          <span className="text-xs font-semibold text-stone-800 dark:text-neutral-200 whitespace-nowrap">
                            {formatLkr(lineTotal)}
                          </span>
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeLineItem(item.id)}
                              className="text-xs text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Discount, Deposit, Valid Until */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="discount_amount"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-2"
                >
                  Discount (LKR)
                </label>
                <input
                  id="discount_amount"
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="deposit_required"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-2"
                >
                  Required Deposit (LKR)
                </label>
                <input
                  id="deposit_required"
                  type="number"
                  min={0}
                  value={depositRequired}
                  onChange={(e) => setDepositRequired(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="valid_until"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-2"
                >
                  Quote Valid Until
                </label>
                <input
                  id="valid_until"
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none [color-scheme:dark]"
                />
              </div>
            </div>

            {/* Client Notes */}
            <div>
              <label
                htmlFor="notes"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-2"
              >
                Client Notes
              </label>
              <textarea
                id="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Payment instructions, deliverables timeline, or notes included in the client email..."
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none resize-y"
              />
            </div>

            {/* Live Totals Summary */}
            <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-950/70 p-4 space-y-2 text-sm">
              <div className="flex justify-between text-stone-600 dark:text-neutral-400">
                <span>Subtotal</span>
                <span>{formatLkr(subtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600 dark:text-neutral-400">
                <span>Discount</span>
                <span>- {formatLkr(discountNum)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 dark:border-neutral-800 pt-2.5 text-base font-semibold text-amber-400">
                <span>Total Quote (LKR)</span>
                <span>{formatLkr(totalQuote)}</span>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleConfirm(false)}
                className="rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isBusy ? 'Saving...' : 'Save Quotation & Confirm Shoot'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => setShowRejectBox((prev) => !prev)}
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer disabled:opacity-60"
              >
                Reject Request
              </button>
            </div>

            {showRejectBox && (
              <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 space-y-3">
                <label
                  htmlFor="reject_reason"
                  className="block text-xs font-medium uppercase tracking-wider text-red-300"
                >
                  Reason for Rejection
                </label>
                <textarea
                  id="reject_reason"
                  rows={2}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Unavailable on the requested date due to a prior booking."
                  className="w-full rounded-lg border border-red-500/30 bg-stone-50 dark:bg-neutral-950/80 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-red-400 focus:outline-none"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleReject}
                    className="rounded-lg bg-red-500 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-red-400 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Confirm Rejection
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRejectBox(false)}
                    className="text-xs text-stone-600 dark:text-neutral-400 hover:text-neutral-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Inline Payment Summary & Record Payment Form */}
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 sm:p-7 space-y-5">
            <div className="border-b border-stone-200 dark:border-neutral-800/80 pb-4">
              <h2 className="text-lg font-semibold text-stone-900 dark:text-neutral-100">
                Payments &amp; Balance
              </h2>
              <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
                Track deposits and final balance payments for this booking.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-950/60 p-4">
                <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                  Total Quoted
                </p>
                <p className="mt-1 text-base font-semibold text-stone-900 dark:text-neutral-100">
                  {formatLkr(totalQuoted)}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-950/60 p-4">
                <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                  Total Paid
                </p>
                <p className="mt-1 text-base font-semibold text-emerald-300">
                  {formatLkr(totalPaid)}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-950/60 p-4">
                <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500">
                  Balance Due
                </p>
                <p className="mt-1 text-base font-semibold text-amber-400">
                  {formatLkr(remainingBalance)}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleRecordPayment}
              className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100/80 dark:bg-neutral-950/40 p-4 space-y-4"
            >
              <h3 className="text-xs font-medium uppercase tracking-wider text-stone-700 dark:text-neutral-300">
                Record Payment (LKR)
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pay_amount"
                    className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1"
                  >
                    Amount (LKR) <span className="text-amber-400">*</span>
                  </label>
                  <input
                    id="pay_amount"
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="e.g. 15000"
                    className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pay_type"
                    className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1"
                  >
                    Payment Type
                  </label>
                  <select
                    id="pay_type"
                    value={paymentType}
                    onChange={(e) =>
                      setPaymentType(e.target.value as PaymentType)
                    }
                    className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                  >
                    <option value="deposit">Deposit</option>
                    <option value="balance">Balance</option>
                    <option value="full">Full</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pay_method"
                    className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1"
                  >
                    Method
                  </label>
                  <select
                    id="pay_method"
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="online">Online</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pay_ref"
                    className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1"
                  >
                    Reference No (optional)
                  </label>
                  <input
                    id="pay_ref"
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. TXN-98421"
                    className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="pay_date"
                    className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-500 mb-1"
                  >
                    Paid At (optional, defaults to now)
                  </label>
                  <input
                    id="pay_date"
                    type="datetime-local"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none [color-scheme:dark]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isRecordingPayment}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isRecordingPayment ? 'Recording...' : 'Record Payment (LKR)'}
              </button>
            </form>

            {payments.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                  Payment History
                </h3>
                <ul className="divide-y divide-stone-200 dark:divide-neutral-800/80 rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-100/80 dark:bg-neutral-950/40">
                  {payments.map((payment) => (
                    <li
                      key={payment.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-stone-800 dark:text-neutral-200 capitalize">
                          {payment.notes
                            ? payment.notes.replace('Payment type: ', '')
                            : 'Payment'}{' '}
                          &bull; {payment.payment_method.replaceAll('_', ' ')}
                        </p>
                        <p className="text-stone-500 dark:text-neutral-500">
                          {formatColomboDisplay(payment.paid_at)}
                          {payment.reference_no
                            ? ` • Ref: ${payment.reference_no}`
                            : ''}
                        </p>
                      </div>
                      <span className="font-semibold text-emerald-300 whitespace-nowrap">
                        {formatLkr(payment.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
