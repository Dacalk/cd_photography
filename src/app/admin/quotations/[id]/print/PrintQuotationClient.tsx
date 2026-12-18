'use client'

import Link from 'next/link'
import type { StandaloneQuotationRecord } from '../QuotationEditor'

function formatAmount(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(2)
}

function formatTwoDigit(value: number): string {
  return String(Math.max(0, Math.round(value))).padStart(2, '0')
}

export default function PrintQuotationClient({
  quotation,
  studioPhone,
  studioEmail,
}: {
  quotation: StandaloneQuotationRecord
  studioPhone: string
  studioEmail: string
}) {
  const subtotal = quotation.items.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  )
  const advanceNum = Math.max(0, Number(quotation.advance_amount) || 0)
  const balanceDue = Math.max(0, subtotal - advanceNum)
  const totalPackage = quotation.items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0),
    0
  )

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 py-6 px-4 print:bg-white print:text-black print:p-0 print:m-0 print:min-h-0 print:w-full print:max-w-none">
      <style jsx global>{`
        @page {
          size: 148mm 210mm;
          margin: 8mm;
        }
        @media print {
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            width: 148mm !important;
            min-height: 210mm !important;
            background: #ffffff !important;
            color: #111827 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Top Action Bar (Hidden on Print) */}
      <div className="mx-auto max-w-[148mm] mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/quotations/${quotation.id}`}
          className="rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-neutral-200 hover:border-amber-500/50 transition-colors"
        >
          &larr; Back to Editor
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer"
        >
          Print / Save A5 PDF
        </button>
      </div>

      {/* A5 Printable Quotation Sheet (148mm x 210mm, crisp white paper) */}
      <article
        className="w-full max-w-[148mm] mx-auto bg-white text-[#111827] p-5 sm:p-6 shadow-2xl border border-stone-200 flex flex-col justify-between min-h-[186mm] print:min-h-0 print:h-[192mm] overflow-hidden print:p-0 print:w-[132mm] print:max-w-none print:shadow-none print:border-0 print:break-inside-avoid"
        style={{
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        <div className="flex-1">
          {/* Header: Logo + Contact Left, QUOTATION Right */}
          <header className="flex items-start justify-between gap-4 pb-3 border-b border-neutral-200">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Charitha Dissanayaka Photography"
                className="h-11 w-auto object-contain invert"
              />
              <div className="mt-2 space-y-0.5 text-[11px] leading-snug text-neutral-700">
                {studioPhone && <p>Tel: {studioPhone}</p>}
                <p>Email: {studioEmail}</p>
              </div>
            </div>

            <div className="text-right">
              <h1 className="text-lg sm:text-xl tracking-[0.2em] font-semibold text-neutral-900 uppercase">
                QUOTATION
              </h1>
            </div>
          </header>

          {/* Two-Column Meta Row */}
          <section className="grid grid-cols-2 gap-6 py-4 text-[11px] leading-relaxed">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Prepared For
              </p>
              <p className="font-semibold text-neutral-900">
                {quotation.client_name}
              </p>
              {quotation.client_location && (
                <p className="text-neutral-600">{quotation.client_location}</p>
              )}
              {quotation.client_phone && (
                <p className="text-neutral-600">{quotation.client_phone}</p>
              )}
            </div>

            <div className="space-y-0.5 text-right tabular-nums">
              <p>
                <span className="font-semibold text-neutral-700">Quote #:</span>{' '}
                <span className="font-mono text-neutral-900">
                  {quotation.quotation_number}
                </span>
              </p>
              <p>
                <span className="font-semibold text-neutral-700">
                  Quote Date:
                </span>{' '}
                <span className="text-neutral-900">{quotation.quote_date}</span>
              </p>
              {quotation.session_date && (
                <p>
                  <span className="font-semibold text-neutral-700">
                    Session Date:
                  </span>{' '}
                  <span className="text-neutral-900">
                    {quotation.session_date}
                  </span>
                </p>
              )}
              {quotation.valid_until && (
                <p>
                  <span className="font-semibold text-neutral-700">
                    Valid Until:
                  </span>{' '}
                  <span className="text-neutral-900">
                    {quotation.valid_until}
                  </span>
                </p>
              )}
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
                {quotation.items.map((item) => (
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
                <span>Advance / Deposit</span>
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
                  {formatTwoDigit(totalPackage)}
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
          <p className="whitespace-pre-wrap">{quotation.notes}</p>
        </footer>
      </article>
    </div>
  )
}
