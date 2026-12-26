'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Printer, Search } from 'lucide-react'

export interface QuotationListRow {
  id: string
  quotation_number: string
  quote_date: string
  client_name: string
  client_location: string | null
  subtotal: number
  balance_due: number
  status: string
}

type StatusFilter = 'all' | 'draft' | 'sent' | 'accepted' | 'expired'

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'expired', label: 'Expired' },
]

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function getStatusBadge(status: string): string {
  switch (status.toLowerCase()) {
    case 'accepted':
      return 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
    case 'sent':
      return 'border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]'
    case 'expired':
      return 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
    default:
      return 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8]'
  }
}

export default function QuotationsDirectoryClient({
  rows,
}: {
  rows: QuotationListRow[]
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (
        statusFilter !== 'all' &&
        row.status.toLowerCase() !== statusFilter
      ) {
        return false
      }
      if (q) {
        const hay = `${row.quotation_number} ${row.client_name} ${row.client_location ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [rows, query, statusFilter])

  const counts = useMemo(() => {
    return {
      all: rows.length,
      draft: rows.filter((r) => r.status.toLowerCase() === 'draft').length,
      sent: rows.filter((r) => r.status.toLowerCase() === 'sent').length,
      accepted: rows.filter((r) => r.status.toLowerCase() === 'accepted')
        .length,
      expired: rows.filter((r) => r.status.toLowerCase() === 'expired').length,
    }
  }, [rows])

  return (
    <div className="space-y-4">
      {/* Search + Status Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E9EA8]"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by quote #, client, or location..."
            aria-label="Search quotations"
            className="w-full rounded-xl border border-[#2A2A32] bg-[#1C1C21] py-2 pl-9 pr-4 text-xs text-[#EAE6DF] placeholder:text-[#9E9EA8]/70 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/40"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 ${
                  active
                    ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#E5B94C]'
                    : 'border-[#2A2A32] bg-[#1C1C21] text-[#9E9EA8] hover:border-[#D4AF37]/40 hover:text-[#EAE6DF]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    active
                      ? 'bg-[#D4AF37]/20 text-[#E5B94C]'
                      : 'bg-[#141416] text-[#9E9EA8]'
                  }`}
                >
                  {counts[tab.key]}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Table Card */}
      {filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-12 text-center space-y-2">
          <p className="text-base font-medium text-[#EAE6DF]">
            No quotations match your filter.
          </p>
          <p className="text-xs text-[#9E9EA8]">
            Try a different search term or status filter.
          </p>
        </div>
      ) : (
        <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[#2A2A32] bg-[#141416]/60 text-xs uppercase tracking-wider text-[#9E9EA8]">
                <tr>
                  <th className="px-6 py-3 font-medium">Quote #</th>
                  <th className="px-6 py-3 font-medium">Prepared For</th>
                  <th className="px-6 py-3 font-medium">Quote Date</th>
                  <th className="px-6 py-3 font-medium text-right">Total</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A32]">
                {filteredRows.map((q) => (
                  <tr
                    key={q.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-[#EAE6DF] whitespace-nowrap">
                      {q.quotation_number}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-[#EAE6DF]">
                        {q.client_name}
                      </p>
                      {q.client_location && (
                        <p className="text-xs text-[#9E9EA8]">
                          {q.client_location}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-[#9E9EA8] whitespace-nowrap">
                      {q.quote_date}
                    </td>
                    <td className="px-6 py-4 text-right font-mono tabular-nums font-medium text-[#EAE6DF] whitespace-nowrap">
                      {formatLkr(Number(q.subtotal ?? 0))}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadge(
                          q.status
                        )}`}
                      >
                        {q.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right space-x-2">
                      <Link
                        href={`/admin/quotations/${q.id}`}
                        className="inline-flex min-h-9 items-center rounded-lg border border-[#2A2A32] bg-[#141416] px-3 py-1.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                      >
                        Edit
                      </Link>
                      <Link
                        href={`/admin/quotations/${q.id}/print`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                      >
                        <Printer className="h-3.5 w-3.5" strokeWidth={2} />
                        Print / PDF
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
