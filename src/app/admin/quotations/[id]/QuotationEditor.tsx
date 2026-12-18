'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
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

  async function handleDelete() {
    if (!window.confirm('Delete this quotation?')) return
    setIsBusy(true)
    const result = await deleteStandaloneQuotation(initialData.id)
    if (result.success) {
      router.push('/admin/quotations')
      router.refresh()
    } else {
      setFeedback({ type: 'error', text: result.error })
      setIsBusy(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/quotations"
          className="rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-neutral-200 hover:border-amber-500/50 transition-colors"
        >
          &larr; All Quotations
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/admin/quotations/${initialData.id}/print`}
            className="rounded-xl border border-amber-500/40 bg-amber-400/10 px-4 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-400 hover:text-neutral-950 transition-colors"
          >
            Print / Save A5 PDF ↗
          </Link>
          <button
            type="submit"
            disabled={isBusy}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isBusy ? 'Saving...' : 'Save Quotation'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleDelete}
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Client & Quote Metadata */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-4">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
              Quote Metadata
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Quote # *
                </label>
                <input
                  type="text"
                  required
                  value={quotationNumber}
                  onChange={(e) => setQuotationNumber(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm font-mono text-stone-900 dark:text-neutral-100"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'Draft' | 'Sent' | 'Accepted')
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                >
                  <option value="Draft">Draft</option>
                  <option value="Sent">Sent</option>
                  <option value="Accepted">Accepted</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Quote Date
                </label>
                <input
                  type="text"
                  value={quoteDate}
                  onChange={(e) => setQuoteDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Session Date
                </label>
                <input
                  type="text"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Valid Until
                </label>
                <input
                  type="text"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  placeholder="e.g. 30-12-2026"
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-4">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
              Prepared For
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Location / University
                </label>
                <input
                  type="text"
                  value={clientLocation}
                  onChange={(e) => setClientLocation(e.target.value)}
                  placeholder="e.g. NSBM Green University"
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm text-stone-900 dark:text-neutral-100"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Line Items, Totals & Notes */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                Line Items (LKR)
              </h3>
              <button
                type="button"
                onClick={addItem}
                className="rounded-lg border border-amber-500/40 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-400/20 cursor-pointer"
              >
                + Add Item
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2.5 items-center rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/60 p-3"
                >
                  <div className="col-span-2">
                    <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                      QTY
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) =>
                        updateItem(item.id, 'qty', e.target.value)
                      }
                      className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-mono text-stone-900 dark:text-neutral-100"
                    />
                  </div>
                  <div className="col-span-6">
                    <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.id, 'description', e.target.value)
                      }
                      className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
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
                      className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-mono text-right text-stone-900 dark:text-neutral-100"
                    />
                  </div>
                  <div className="col-span-1 pt-4 text-center">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-sm text-red-500 hover:text-red-400 cursor-pointer"
                      title="Remove item"
                    >
                      &times;
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                  Advance / Deposit (LKR)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3 py-2 text-sm font-mono text-stone-900 dark:text-neutral-100"
                />
              </div>
              <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/60 p-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-600 dark:text-neutral-400">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    LKR {formatAmount(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-stone-600 dark:text-neutral-400">
                  <span>Advance / Deposit</span>
                  <span className="font-mono tabular-nums">
                    LKR {formatAmount(advanceNum)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-stone-300 dark:border-neutral-800 pt-1.5 text-sm font-semibold text-amber-600 dark:text-amber-400">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">
                    LKR {formatAmount(balanceDue)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-stone-500 dark:text-neutral-500">
                  <span>Total Package</span>
                  <span className="font-mono tabular-nums">
                    {formatTwoDigit(totalPackage)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-stone-500 dark:text-neutral-400 mb-1">
                Notes &amp; Payment Information
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-3.5 py-2.5 text-xs text-stone-900 dark:text-neutral-100"
              />
            </div>
          </section>
        </div>
      </div>
    </form>
  )
}
