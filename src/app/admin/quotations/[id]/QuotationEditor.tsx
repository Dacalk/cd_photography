'use client'

import { useState, useTransition, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, Plus, Printer, Save, Trash2, X } from 'lucide-react'
import {
  updateStandaloneQuotation,
  deleteStandaloneQuotation,
  type StandaloneQuoteLineItem,
} from '../actions'

export interface StandaloneQuotationRecord {
  id: string
  quotation_number: string
  quote_date: string
  session_date: string
  valid_until: string
  client_name: string
  client_location: string
  client_phone: string
  client_email: string
  items: StandaloneQuoteLineItem[]
  advance_amount: number
  notes: string
  status: 'Draft' | 'Sent' | 'Accepted'
}

function formatAmount(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(2)
}

function formatTwoDigit(value: number): string {
  return String(Math.max(0, Math.round(value))).padStart(2, '0')
}

export default function QuotationEditor({
  initialData,
}: {
  initialData: StandaloneQuotationRecord
}) {
  const router = useRouter()
  const [isDeleting, startDelete] = useTransition()

  const [quotationNumber, setQuotationNumber] = useState(
    initialData.quotation_number
  )
  const [quoteDate, setQuoteDate] = useState(initialData.quote_date)
  const [sessionDate, setSessionDate] = useState(initialData.session_date)
  const [validUntil, setValidUntil] = useState(initialData.valid_until)
  const [status, setStatus] = useState<'Draft' | 'Sent' | 'Accepted'>(
    initialData.status
  )

  const [clientName, setClientName] = useState(initialData.client_name)
  const [clientLocation, setClientLocation] = useState(
    initialData.client_location
  )
  const [clientPhone, setClientPhone] = useState(initialData.client_phone)
  const [clientEmail, setClientEmail] = useState(initialData.client_email)

  const [items, setItems] = useState<StandaloneQuoteLineItem[]>(
    initialData.items
  )
  const [advanceAmount, setAdvanceAmount] = useState(
    String(initialData.advance_amount)
  )
  const [notes, setNotes] = useState(initialData.notes)
  const [seq, setSeq] = useState(initialData.items.length)

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  )
  const advanceNum = Math.max(0, Number(advanceAmount) || 0)
  const balanceDue = Math.max(0, subtotal - advanceNum)
  const totalPackage = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0),
    0
  )

  function addItem() {
    setItems((prev) => [
      ...prev,
      { id: `item-${seq}`, qty: 1, description: '', amount: 0 },
    ])
    setSeq((n) => n + 1)
  }

  function removeItem(id: string) {
    setItems((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev
    )
  }

  function updateItem(
    id: string,
    field: keyof Omit<StandaloneQuoteLineItem, 'id'>,
    value: string
  ) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        if (field === 'qty' || field === 'amount') {
          return { ...item, [field]: Number(value) || 0 }
        }
        return { ...item, description: value }
      })
    )
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await updateStandaloneQuotation(initialData.id, {
        quotation_number: quotationNumber,
        quote_date: quoteDate,
        session_date: sessionDate,
        valid_until: validUntil,
        client_name: clientName,
        client_location: clientLocation,
        client_phone: clientPhone,
        client_email: clientEmail,
        items,
        advance_amount: advanceNum,
        notes,
        status,
      })

      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to save quotation.' })
    } finally {
      setIsBusy(false)
    }
  }

  function handleDelete() {
    if (!window.confirm('Delete this quotation?')) return
    startDelete(async () => {
      const result = await deleteStandaloneQuotation(initialData.id)
      if (result.success) {
        router.push('/admin/quotations')
        router.refresh()
      } else {
        setFeedback({ type: 'error', text: result.error })
      }
    })
  }

  const inputClass =
    'w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/40'

  return (
    <form onSubmit={handleSave} className="space-y-6">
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

      {/* Clean Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            Standalone Proposal
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#EAE6DF]">
            Quotation Builder &bull;{' '}
            <span className="font-mono text-[#E5B94C]">{quotationNumber}</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/quotations/${initialData.id}/print`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2 text-xs font-semibold text-[#E5B94C] hover:bg-[#D4AF37] hover:text-[#141416] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
          >
            <Printer className="h-3.5 w-3.5" strokeWidth={2} />
            Print / Save A5 PDF &#8599;
          </Link>
          <button
            type="submit"
            disabled={isBusy || isDeleting}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={2} />
            )}
            {isBusy ? 'Saving...' : 'Save Quotation'}
          </button>
          <button
            type="button"
            disabled={isBusy || isDeleting}
            onClick={handleDelete}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-3.5 py-2 text-xs font-medium text-[#FB7185] hover:bg-[#FB7185]/20 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB7185]/60"
          >
            {isDeleting ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Quote Metadata & Prepared For */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
              Quote Metadata
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Quote # *
                </label>
                <input
                  type="text"
                  required
                  value={quotationNumber}
                  onChange={(e) => setQuotationNumber(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'Draft' | 'Sent' | 'Accepted')
                  }
                  className={inputClass}
                >
                  <option value="Draft">Draft</option>
                  <option value="Sent">Sent</option>
                  <option value="Accepted">Accepted</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Quote Date
                </label>
                <input
                  type="text"
                  value={quoteDate}
                  onChange={(e) => setQuoteDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Session Date
                </label>
                <input
                  type="text"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Valid Until
                </label>
                <input
                  type="text"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  placeholder="e.g. 30-12-2026"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
              Prepared For
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Location / University
                </label>
                <input
                  type="text"
                  value={clientLocation}
                  onChange={(e) => setClientLocation(e.target.value)}
                  placeholder="e.g. NSBM Green University"
                  className={inputClass}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Line Items, Totals & Notes */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#EAE6DF]">
                Line Items (LKR)
              </h2>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-semibold text-[#E5B94C] hover:bg-[#D4AF37]/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                Add Item
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2.5 items-center rounded-xl border border-[#2A2A32] bg-[#141416] p-3"
                >
                  <div className="col-span-3 sm:col-span-2">
                    <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                      QTY
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) =>
                        updateItem(item.id, 'qty', e.target.value)
                      }
                      className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-9 sm:col-span-6">
                    <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.id, 'description', e.target.value)
                      }
                      className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-2.5 py-1.5 text-xs text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-10 sm:col-span-3">
                    <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                      Amount (LKR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.amount}
                      onChange={(e) =>
                        updateItem(item.id, 'amount', e.target.value)
                      }
                      className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-2.5 py-1.5 text-xs font-mono tabular-nums text-right text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 pt-4 text-center">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove item"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#FB7185] hover:bg-[#FB7185]/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB7185]/60"
                    >
                      <X className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                  Advance / Deposit (LKR)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div className="rounded-xl border border-[#2A2A32] bg-[#141416] p-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#9E9EA8]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#EAE6DF]">
                    LKR {formatAmount(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#9E9EA8]">
                  <span>Advance / Deposit</span>
                  <span className="font-mono tabular-nums text-[#EAE6DF]">
                    LKR {formatAmount(advanceNum)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#2A2A32] pt-1.5 text-sm font-semibold text-[#D4AF37]">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">
                    LKR {formatAmount(balanceDue)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-[#9E9EA8]">
                  <span>Total Package</span>
                  <span className="font-mono tabular-nums">
                    {formatTwoDigit(totalPackage)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1">
                Notes &amp; Payment Information
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputClass}
              />
            </div>
          </section>
        </div>
      </div>
    </form>
  )
}
