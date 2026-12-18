'use client'

import { useState } from 'react'
import Link from 'next/link'

export interface InvoiceLineItem {
  id: string
  qty: number
  description: string
  amount: number
}

export interface InvoiceInitialData {
  bookingId: string
  invoiceNumber: string
  invoiceDate: string
  sessionDate: string
  clientName: string
  clientLocation: string
  clientPhone: string
  studioPhone: string
  studioEmail: string
  items: InvoiceLineItem[]
  advancePaid: number
  notes: string
}

const DEFAULT_NOTES =
  'Thank you for choosing Charitha Dissanayaka Photography! Edited digital photos will be delivered via Google Drive within 7–10 working days. Please settle the balance upon photo delivery or print collection.'

function formatAmount(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(2)
}

function formatTwoDigit(value: number): string {
  const n = Math.max(0, Math.round(Number.isFinite(value) ? value : 0))
  return String(n).padStart(2, '0')
}

export default function InvoiceClient({
  initialData,
}: {
  initialData: InvoiceInitialData
}) {
  const [invoiceNumber, setInvoiceNumber] = useState(initialData.invoiceNumber)
  const [invoiceDate, setInvoiceDate] = useState(initialData.invoiceDate)
  const [sessionDate, setSessionDate] = useState(initialData.sessionDate)
  const [clientName, setClientName] = useState(initialData.clientName)
  const [clientLocation, setClientLocation] = useState(
    initialData.clientLocation
  )
  const [clientPhone, setClientPhone] = useState(initialData.clientPhone)
  const [items, setItems] = useState<InvoiceLineItem[]>(initialData.items)
  const [advancePaid, setAdvancePaid] = useState(
    String(initialData.advancePaid)
  )
  const [notes, setNotes] = useState(initialData.notes || DEFAULT_NOTES)
  const [seq, setSeq] = useState(initialData.items.length)

  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  )
  const advanceNum = Math.max(0, Number(advancePaid) || 0)
  const balanceDue = Math.max(0, subtotal - advanceNum)
  const totalPackageQty = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0),
    0
  )

  function addItem() {
    setItems((prev) => [
      ...prev,
      { id: `inv-${seq}`, qty: 1, description: '', amount: 0 },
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
    field: keyof Omit<InvoiceLineItem, 'id'>,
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

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 py-6 px-4 print:bg-white print:text-black print:p-0 print:m-0 print:min-h-0 print:w-full print:max-w-none">
      <style jsx global>{`
        @page {
          size: A5 portrait;
          margin: 9mm;
        }
        @media print {
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #111827 !important;
            width: 148mm !important;
            min-height: auto !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>

      {/* Top Action Bar (Hidden on Print) */}
      <div className="mx-auto max-w-[148mm] mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/bookings/${initialData.bookingId}`}
          className="rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-neutral-200 hover:border-amber-500/50 transition-colors"
        >
          &larr; Back to Booking
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer"
        >
          Print / Save A5 PDF
        </button>
      </div>

      {/* Editable Mini Toolbar (Hidden on Print) */}
      <section className="mx-auto max-w-[148mm] mb-6 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 p-4 sm:p-5 space-y-4 print:hidden">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          Customize A5 Bill Before Printing
        </p>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Invoice #
            </label>
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Invoice Date
            </label>
            <input
              type="text"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Session Date
            </label>
            <input
              type="text"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Client Name
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              University / Location
            </label>
            <input
              type="text"
              value={clientLocation}
              onChange={(e) => setClientLocation(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Client Phone
            </label>
            <input
              type="text"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-neutral-400">
              Line Items
            </span>
            <button
              type="button"
              onClick={addItem}
              className="rounded-md border border-amber-500/40 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 cursor-pointer"
            >
              + Add Row
            </button>
          </div>
          {items.map((item) => (
            <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
              <input
                type="number"
                min={1}
                value={item.qty}
                onChange={(e) => updateItem(item.id, 'qty', e.target.value)}
                className="col-span-2 rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
              />
              <input
                type="text"
                value={item.description}
                onChange={(e) =>
                  updateItem(item.id, 'description', e.target.value)
                }
                placeholder="Description"
                className="col-span-6 rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={item.amount}
                onChange={(e) => updateItem(item.id, 'amount', e.target.value)}
                className="col-span-3 rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2 py-1.5 text-xs text-right text-stone-900 dark:text-neutral-100"
              />
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="col-span-1 text-center text-xs text-red-500 hover:text-red-400 cursor-pointer"
                title="Remove row"
              >
                &times;
              </button>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Advance Paid (LKR)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={advancePaid}
              onChange={(e) => setAdvancePaid(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase text-stone-500 dark:text-neutral-400 mb-1">
              Notes &amp; Payment Information
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100"
            />
          </div>
        </div>
      </section>

      {/* A5 Printable Invoice Sheet (148mm x 210mm, always crisp white paper) */}
      <article
        className="w-full max-w-[148mm] mx-auto bg-white text-[#111827] p-5 sm:p-6 shadow-2xl border border-stone-200 flex flex-col justify-between min-h-[186mm] print:min-h-0 print:h-[190mm] overflow-hidden print:p-0 print:w-[130mm] print:max-w-none print:shadow-none print:border-0 print:break-inside-avoid"
        style={{
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        <div className="flex-1">
          {/* Header: Logo + Contact Left, INVOICE Right */}
          <header className="flex items-start justify-between gap-4 pb-3 border-b border-neutral-200">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Charitha Dissanayaka Photography"
                className="h-11 w-auto object-contain invert"
              />
              <div className="mt-2 space-y-0.5 text-[11px] leading-snug text-neutral-700">
                {initialData.studioPhone && (
                  <p>Tel: {initialData.studioPhone}</p>
                )}
                <p>Email: {initialData.studioEmail}</p>
              </div>
            </div>

            <div className="text-right">
              <h1 className="text-xl tracking-[0.22em] font-semibold text-neutral-900 uppercase">
                INVOICE
              </h1>
            </div>
          </header>

          {/* Two-Column Meta Row */}
          <section className="grid grid-cols-2 gap-6 py-4 text-[11px] leading-relaxed">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Billed To
              </p>
              <p className="font-semibold text-neutral-900">{clientName}</p>
              {clientLocation && (
                <p className="text-neutral-600">{clientLocation}</p>
              )}
              {clientPhone && <p className="text-neutral-600">{clientPhone}</p>}
            </div>

            <div className="space-y-0.5 text-right tabular-nums">
              <p>
                <span className="font-semibold text-neutral-700">
                  Invoice #:
                </span>{' '}
                <span className="font-mono text-neutral-900">
                  {invoiceNumber}
                </span>
              </p>
              <p>
                <span className="font-semibold text-neutral-700">
                  Invoice Date:
                </span>{' '}
                <span className="text-neutral-900">{invoiceDate}</span>
              </p>
              <p>
                <span className="font-semibold text-neutral-700">
                  Session Date:
                </span>{' '}
                <span className="text-neutral-900">{sessionDate}</span>
              </p>
            </div>
          </section>

          {/* Line Items Table */}
          <section>
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#2d3238] text-white">
                  <th className="px-3 py-2 text-left font-semibold uppercase tracking-wider w-12">
                    QTY
                  </th>
                  <th className="px-3 py-2 text-left font-semibold uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-3 py-2 text-right font-semibold uppercase tracking-wider w-28">
                    Amount (LKR)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 border-b border-neutral-300">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 font-mono tabular-nums text-neutral-800">
                      {formatTwoDigit(item.qty)}
                    </td>
                    <td className="px-3 py-2 font-medium text-neutral-900 uppercase">
                      {item.description || 'Photography Service'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-900">
                      {formatAmount(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Totals Block (Right-Aligned) */}
          <section className="flex justify-end mt-5">
            <div className="w-56 space-y-1 text-[11px]">
              <div className="flex justify-between text-neutral-700">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatAmount(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-neutral-700">
                <span>Advance Paid</span>
                <span className="font-mono tabular-nums">
                  {formatAmount(advanceNum)}
                </span>
              </div>
              <div className="flex justify-between border-y-2 border-[#2d3238] py-1.5 text-xs font-bold text-neutral-900">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums">
                  {formatAmount(balanceDue)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-neutral-500 pt-0.5">
                <span>Total Package</span>
                <span className="font-mono tabular-nums">
                  {formatTwoDigit(totalPackageQty)}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Footer */}
        <footer className="mt-auto pt-3 pb-1 border-t border-neutral-200 text-[10.5px] leading-snug text-neutral-600 space-y-1 break-inside-avoid">
          <p className="font-bold text-neutral-900 uppercase tracking-wider">
            Notes &amp; Payment Information
          </p>
          <p className="whitespace-pre-wrap">{notes}</p>
        </footer>
      </article>
    </div>
  )
}
