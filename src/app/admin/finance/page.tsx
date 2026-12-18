import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import BrandLogo from '../../components/BrandLogo'
import AdminNav from '../AdminNav'
import PageLoader from '../../components/PageLoader'
import FinanceManager, {
  type ExpenseLedgerRow,
  type PaymentLedgerRow,
} from './FinanceManager'

function extractFirst<T>(rel: T | T[] | null): T | null {
  if (!rel) return null
  return Array.isArray(rel) ? rel[0] ?? null : rel
}

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(amount)}`
}

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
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
      paidByBooking.set(
        row.booking_id,
        (paidByBooking.get(row.booking_id) ?? 0) + amountNum
      )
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

  const totalIncome = payments.reduce((sum, p) => sum + p.amount, 0)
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
      accent: 'text-emerald-300',
    },
    {
      label: 'Total Expenses (LKR)',
      value: formatLkr(totalExpenses),
      accent: 'text-stone-900 dark:text-neutral-100',
    },
    {
      label: 'Net Profit (LKR)',
      value: formatLkr(netProfit),
      accent: netProfit >= 0 ? 'text-amber-400' : 'text-red-300',
    },
    {
      label: 'Outstanding Balance on Confirmed Shoots (LKR)',
      value: formatLkr(outstandingBalance),
      accent: 'text-sky-300',
    },
  ]

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-stone-200 dark:border-neutral-800/80 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              aria-label="Charitha Dissanayaka Photography Home"
            >
              <BrandLogo />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                Studio Command Center
              </h1>
              <p className="truncate text-xs text-stone-600 dark:text-neutral-400">
                Signed in as{' '}
                <span className="text-stone-800 dark:text-neutral-200">{user.email}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-flex rounded-lg border border-stone-200 dark:border-neutral-800 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-neutral-300 hover:border-neutral-700 hover:text-neutral-100 transition-colors"
            >
              View Site
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-400 transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <AdminNav />

      <main className="mx-auto max-w-6xl px-6 py-10 space-y-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
            Finance Ledger
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Payments &amp; Expenses
          </h2>
        </div>

        <section
          aria-label="Financial Summary"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                {card.label}
              </p>
              <p
                className={`mt-3 text-2xl sm:text-3xl font-semibold tracking-tight ${card.accent}`}
              >
                {card.value}
              </p>
            </div>
          ))}
        </section>

        <FinanceManager expenses={expenses} payments={payments} />
      </main>
    </>
  )
}

export default function FinancePage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading finance ledger..." />}>
        <FinanceContent />
      </Suspense>
    </div>
  )
}
