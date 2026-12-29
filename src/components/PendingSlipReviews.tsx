'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, ExternalLink, Eye, FileText, Loader2, X, XCircle } from 'lucide-react'
import {
  approvePendingPayment,
  getSignedPaymentSlipUrl,
  rejectPendingPayment,
} from '@/app/admin/finance/actions'

export interface PendingSlipItem {
  id: string
  booking_id: string
  booking_label: string
  client_name: string
  amount: number
  payment_type: 'Deposit' | 'Balance'
  reference_no: string | null
  slip_path: string | null
  paid_at: string
}

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(amount)}`
}

export default function PendingSlipReviews({
  items,
}: {
  items: PendingSlipItem[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [verifiedAmounts, setVerifiedAmounts] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(items.map((item) => [item.id, String(item.amount)]))
  )
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({})
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [loadingSlipId, setLoadingSlipId] = useState<string | null>(null)

  if (items.length === 0) return null

  async function handleViewSlip(item: PendingSlipItem) {
    if (!item.slip_path) return
    setLoadingSlipId(item.id)
    setFeedback(null)
    try {
      const cleaned = item.slip_path
        .replace(/^\/+/, '')
        .replace(/^booking-slips\//, '')
      const res = await getSignedPaymentSlipUrl(cleaned)
      if (!res.url) {
        setFeedback({
          type: 'error',
          text: res.error || 'Could not load signed slip URL.',
        })
        return
      }
      if (cleaned.toLowerCase().endsWith('.pdf')) {
        window.open(res.url, '_blank', 'noopener,noreferrer')
      } else {
        setLightboxUrl(res.url)
      }
    } finally {
      setLoadingSlipId(null)
    }
  }

  function handleApprove(item: PendingSlipItem) {
    const raw = verifiedAmounts[item.id] ?? String(item.amount)
    const parsed = Number(raw)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedback({
        type: 'error',
        text: 'Verified amount must be a positive number.',
      })
      return
    }
    setBusyId(item.id)
    setFeedback(null)
    startTransition(async () => {
      const res = await approvePendingPayment(item.id, parsed)
      setBusyId(null)
      if (res.success) {
        setFeedback({ type: 'success', text: res.message })
        router.refresh()
      } else {
        setFeedback({ type: 'error', text: res.error })
      }
    })
  }

  function handleReject(item: PendingSlipItem) {
    const reason = (rejectReasons[item.id] ?? '').trim() || 'Slip could not be verified'
    setBusyId(item.id)
    setFeedback(null)
    startTransition(async () => {
      const res = await rejectPendingPayment(item.id, reason)
      setBusyId(null)
      if (res.success) {
        setRejectingId(null)
        setFeedback({ type: 'success', text: res.message })
        router.refresh()
      } else {
        setFeedback({ type: 'error', text: res.error })
      }
    })
  }

  return (
    <section className="rounded-2xl border border-[#D4AF37]/40 bg-white dark:bg-[#1B1B1F] p-5 sm:p-6 space-y-4 shadow-sm dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-base font-semibold text-[#141416] dark:text-[#EAE6DF]">
            Pending Slip Reviews
          </h2>
          <span className="inline-flex items-center rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#B08D1E] dark:text-[#D4AF37]">
            {items.length} awaiting verification
          </span>
        </div>
        <p className="text-xs text-[#5E5E68] dark:text-[#9E9EA8]">
          Unverified slips are excluded from Paid Total &amp; Remaining Balance until approved.
        </p>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const isPdf = (item.slip_path ?? '').toLowerCase().endsWith('.pdf')
          const isBusy = isPending && busyId === item.id
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#E0DDD5] dark:border-white/10 bg-[#F5F3EE] dark:bg-[#141417] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/bookings/${item.booking_id}`}
                    className="text-sm font-semibold text-[#141416] dark:text-white hover:text-[#D4AF37] transition-colors"
                  >
                    {item.client_name}
                  </Link>
                  <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#B08D1E] dark:text-[#D4AF37]">
                    {item.payment_type}
                  </span>
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-700 dark:text-amber-300">
                    Pending Verification
                  </span>
                </div>
                <p className="text-xs text-[#5E5E68] dark:text-[#9E9EA8] truncate">
                  {item.booking_label}
                  {item.reference_no ? ` · Ref: ${item.reference_no}` : ''}
                </p>
                <p className="text-xs font-medium text-[#141416] dark:text-neutral-200 tabular-nums">
                  Client-Claimed: <span className="font-semibold text-[#B08D1E] dark:text-[#D4AF37]">{formatLkr(item.amount)}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {item.slip_path && (
                  <button
                    type="button"
                    disabled={loadingSlipId === item.id}
                    onClick={() => handleViewSlip(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0DDD5] dark:border-white/15 bg-white dark:bg-[#1B1B1F] px-3 py-2 text-xs font-medium text-[#141416] dark:text-white hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loadingSlipId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isPdf ? (
                      <FileText className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    {isPdf ? 'Open PDF' : 'View Slip'}
                    {isPdf && <ExternalLink className="h-3 w-3" />}
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <label htmlFor={`verify-amt-${item.id}`} className="sr-only">
                    Verified Amount (LKR)
                  </label>
                  <input
                    id={`verify-amt-${item.id}`}
                    type="number"
                    min="1"
                    step="1"
                    value={verifiedAmounts[item.id] ?? String(item.amount)}
                    onChange={(e) =>
                      setVerifiedAmounts((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    className="w-28 rounded-lg border border-[#E0DDD5] dark:border-white/15 bg-white dark:bg-[#1B1B1F] px-2.5 py-1.5 text-xs text-[#141416] dark:text-white tabular-nums focus:border-[#D4AF37] focus:outline-none"
                    placeholder="Verified LKR"
                  />
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleApprove(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-bold text-[#141416] hover:bg-[#e1be4d] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Approve &amp; Deduct
                </button>

                {rejectingId === item.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={rejectReasons[item.id] ?? ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Rejection reason..."
                      className="w-36 rounded-lg border border-red-500/40 bg-white dark:bg-[#1B1B1F] px-2.5 py-1.5 text-xs text-[#141416] dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(item)}
                      className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer disabled:opacity-60"
                    >
                      Confirm
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setRejectingId(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Fullscreen Always-Dark Slip Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Payment slip preview"
          className="always-dark fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8 backdrop-blur-sm"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="self-end inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Uploaded bank transfer slip"
              className="max-h-[80vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </section>
  )
}
