import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import {
  extractSlipPath,
  getPaymentVerificationStatus,
  isVerifiedPayment,
} from '@/app/lib/payment-status'
import PendingSlipReviews, {
  type PendingSlipItem,
} from '@/components/PendingSlipReviews'
import PageLoader from '../../components/PageLoader'
import FinanceManager, {
  type ExpenseLedgerRow,
  type PaymentLedgerRow,
} from './FinanceManager'

export const dynamic = 'force-dynamic'

function extractFirst<T>(rel: T | T[] | null): T | null {
  if (!rel) return null
  return Array.isArray(rel) ? rel[0] ?? null : rel
}

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(amount)}`
}

async function FinanceContent() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const [expensesResult, paymentsResult, confirmedBookingsResult] =
    await Promise.all([
      supabase
        .from('expenses')
        .select('id, description, category, amount, expense_date, notes')
        .order('expense_date', { ascending: false }),
      supabase
        .from('payments')
        .select(
          'id, booking_id, amount, payment_method, reference_no, notes, paid_at, bookings(event_title, clients(full_name))'
        )
        .order('paid_at', { ascending: false }),
      supabase
        .from('bookings')
        .select('id, quotations(total, created_at)')
        .eq('status', 'confirmed'),
    ])

  const expenses: ExpenseLedgerRow[] = (expensesResult.data ?? []).map(
    (row) => ({
      id: row.id,
      description: row.description,
      category: row.category,
      amount: Number(row.amount ?? 0),
      expense_date: row.expense_date,
      notes: row.notes,
    })
  )

  const paidByBooking = new Map<string, number>()
  const payments: PaymentLedgerRow[] = (paymentsResult.data ?? []).map(
    (row) => {
      const amountNum = Number(row.amount ?? 0)
      if (isVerifiedPayment(row.notes)) {
        paidByBooking.set(
          row.booking_id,
          (paidByBooking.get(row.booking_id) ?? 0) + amountNum
        )
      }
      const bookingRel = extractFirst(
        row.bookings as
          | {
              event_title: string | null
              clients:
                | { full_name: string }
                | { full_name: string }[]
                | null
            }
          | {
              event_title: string | null
              clients:
                | { full_name: string }
                | { full_name: string }[]
                | null
            }[]
          | null
      )
      const clientRel = bookingRel ? extractFirst(bookingRel.clients) : null
      return {
        id: row.id,
        booking_id: row.booking_id,
        booking_label: bookingRel?.event_title ?? 'Booking',
        client_name: clientRel?.full_name ?? 'Unknown client',
        amount: amountNum,
        payment_method: row.payment_method,
        reference_no: row.reference_no,
        notes: row.notes,
        paid_at: row.paid_at,
      }
    }
  )

  const totalIncome = payments
    .filter((p) => isVerifiedPayment(p.notes))
    .reduce((sum, p) => sum + p.amount, 0)
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0)
  const netProfit = totalIncome - totalExpenses

  const outstandingBalance = (confirmedBookingsResult.data ?? []).reduce(
    (sum, booking) => {
      const quotes = Array.isArray(booking.quotations)
        ? booking.quotations
        : []
      if (quotes.length === 0) return sum
      const sorted = [...quotes].sort((a, b) =>
        String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
      )
      const latestTotal = Number(sorted[0]?.total ?? 0)
      const paid = paidByBooking.get(booking.id) ?? 0
      return sum + Math.max(0, latestTotal - paid)
    },
    0
  )

  const kpiCards = [
    {
      label: 'Total Received Income (LKR)',
      value: formatLkr(totalIncome),
      accent: 'text-[#34D399]',
    },
    {
      label: 'Total Expenses (LKR)',
      value: formatLkr(totalExpenses),
      accent: 'text-[#EAE6DF]',
    },
    {
      label: 'Net Profit (LKR)',
      value: formatLkr(netProfit),
      accent: netProfit >= 0 ? 'text-[#D4AF37]' : 'text-[#FB7185]',
    },
    {
      label: 'Outstanding Balance on Confirmed Shoots (LKR)',
      value: formatLkr(outstandingBalance),
      accent: 'text-[#38BDF8]',
    },
  ]

  return (
    <main className="w-full max-w-none space-y-8 px-6 py-8 lg:px-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
          Finance Ledger
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#EAE6DF]">
          Payments &amp; Expenses
        </h1>
      </div>

      <section
        aria-label="Financial Summary"
        className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-[#9E9EA8]">
              {card.label}
            </p>
            <p
              className={`mt-3 font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight ${card.accent}`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <PendingSlipReviews
        items={payments
          .filter((p) => getPaymentVerificationStatus(p.notes) === 'pending_verification')
          .map(
            (p): PendingSlipItem => ({
              id: p.id,
              booking_id: p.booking_id,
              booking_label: p.booking_label,
              client_name: p.client_name,
              amount: p.amount,
              payment_type: String(p.notes ?? '').toLowerCase().includes('payment type: deposit')
                ? 'Deposit'
                : 'Balance',
              reference_no: p.reference_no,
              slip_path: extractSlipPath(p.notes),
              paid_at: p.paid_at,
            })
          )}
      />

      <FinanceManager expenses={expenses} payments={payments} />
    </main>
  )
}

export default function FinancePage() {
  return (
    <Suspense fallback={<PageLoader label="Loading finance ledger..." />}>
      <FinanceContent />
    </Suspense>
  )
}
