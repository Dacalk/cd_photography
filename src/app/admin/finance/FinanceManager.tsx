'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  recordExpense,
  deleteExpense,
  type ExpenseCategory,
} from './actions'

export interface ExpenseLedgerRow {
  id: string
  description: string
  category: string
  amount: number
  expense_date: string
  notes: string | null
}

export interface PaymentLedgerRow {
  id: string
  booking_id: string
  booking_label: string
  client_name: string
  amount: number
  payment_method: string
  reference_no: string | null
  notes: string | null
  paid_at: string
}

interface FinanceManagerProps {
  expenses: ExpenseLedgerRow[]
  payments: PaymentLedgerRow[]
}

const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'travel', label: 'Travel' },
  { value: 'gear', label: 'Gear' },
  { value: 'editing', label: 'Editing' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'other', label: 'Other' },
]

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function formatColomboDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function formatMethodLabel(method: string): string {
  return method.replaceAll('_', ' ')
}

function parsePaymentTypeLabel(notes: string | null): string {
  if (!notes) return 'Payment'
  const match = notes.match(/Payment type:\s*(\w+)/i)
  return match ? match[1] : 'Payment'
}

function getPaymentTypeBadge(type: string): string {
  switch (type.toLowerCase()) {
    case 'full':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    case 'deposit':
      return 'border-amber-400/30 bg-amber-400/10 text-amber-300'
    case 'balance':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-300'
    default:
      return 'border-stone-300 dark:border-neutral-700 bg-neutral-800/60 text-stone-700 dark:text-neutral-300'
  }
}

export default function FinanceManager({
  expenses,
  payments,
}: FinanceManagerProps) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('travel')
  const [amount, setAmount] = useState('')
  const [expenseDate, setExpenseDate] = useState('')
  const [notes, setNotes] = useState('')
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleAddExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsSubmitting(true)

    try {
      const result = await recordExpense({
        title,
        category,
        amount: Number(amount),
        expense_date: expenseDate,
        notes,
      })

      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setTitle('')
      setAmount('')
      setExpenseDate('')
      setNotes('')
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred. Please try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteExpense(id: string) {
    setFeedback(null)
    setDeletingId(id)

    try {
      const result = await deleteExpense(id)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to delete expense.' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Record Expense Form + Expense Ledger */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <section className="lg:col-span-4 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6">
          <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
            Record Expense
          </h3>
          <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
            Log travel, gear, editing, or studio costs in LKR.
          </p>

          <form onSubmit={handleAddExpense} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="expense_title"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Title <span className="text-amber-400">*</span>
              </label>
              <input
                id="expense_title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Fuel to BMICH shoot"
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label
                  htmlFor="expense_category"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Category <span className="text-amber-400">*</span>
                </label>
                <select
                  id="expense_category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ExpenseCategory)
                  }
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="expense_amount"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Amount (LKR) <span className="text-amber-400">*</span>
                </label>
                <input
                  id="expense_amount"
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="expense_date"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Date <span className="text-amber-400">*</span>
              </label>
              <input
                id="expense_date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none [color-scheme:dark]"
              />
            </div>

            <div>
              <label
                htmlFor="expense_notes"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Notes{' '}
                <span className="text-stone-500 dark:text-neutral-500 font-normal">(optional)</span>
              </label>
              <input
                id="expense_notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Receipt # or details"
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Saving expense...' : 'Add Expense'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800/80 px-6 py-4">
            <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
              Expense Ledger
            </h3>
            <span className="text-xs text-stone-500 dark:text-neutral-500">
              {expenses.length} entries
            </span>
          </div>

          {expenses.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-stone-500 dark:text-neutral-500">
              No expenses recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 dark:border-neutral-800/80 bg-stone-100/80 dark:bg-neutral-950/40 text-xs uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Expense</th>
                    <th className="px-5 py-3 font-medium">Category</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium text-right">Amount</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/70">
                  {expenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="hover:bg-neutral-800/25 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-stone-900 dark:text-neutral-100">
                          {expense.description}
                        </p>
                        {expense.notes && (
                          <p className="text-xs text-stone-500 dark:text-neutral-500">
                            {expense.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full border border-stone-300 dark:border-neutral-700 bg-neutral-800/70 px-2.5 py-0.5 text-xs capitalize text-stone-700 dark:text-neutral-300">
                          {expense.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-stone-600 dark:text-neutral-400 whitespace-nowrap">
                        {expense.expense_date}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium text-stone-900 dark:text-neutral-100 whitespace-nowrap">
                        {formatLkr(expense.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={deletingId === expense.id}
                          onClick={() => handleDeleteExpense(expense.id)}
                          className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === expense.id ? '...' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Recent Payments Table */}
      <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800/80 px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
              Recent Payments
            </h3>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-neutral-400">
              Record new payments directly inside any booking detail page.
            </p>
          </div>
          <span className="text-xs text-stone-500 dark:text-neutral-500">
            {payments.length} received
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-stone-500 dark:text-neutral-500">
            No payments recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-neutral-800/80 bg-stone-100/80 dark:bg-neutral-950/40 text-xs uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Client / Booking</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">Method</th>
                  <th className="px-6 py-3 font-medium">Reference</th>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/70">
                {payments.map((payment) => {
                  const typeLabel = parsePaymentTypeLabel(payment.notes)
                  return (
                  <tr
                    key={payment.id}
                    className="hover:bg-neutral-800/25 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <Link
                        href={`/admin/bookings/${payment.booking_id}`}
                        className="font-medium text-stone-900 dark:text-neutral-100 hover:text-amber-300 transition-colors"
                      >
                        {payment.client_name}
                      </Link>
                      <p className="text-xs text-stone-500 dark:text-neutral-500">
                        {payment.booking_label}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getPaymentTypeBadge(
                          typeLabel
                        )}`}
                      >
                        {typeLabel}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-stone-700 dark:text-neutral-300 capitalize whitespace-nowrap">
                      {formatMethodLabel(payment.payment_method)}
                    </td>
                    <td className="px-6 py-4 text-stone-600 dark:text-neutral-400 whitespace-nowrap font-mono text-xs">
                      {payment.reference_no || '—'}
                    </td>
                    <td className="px-6 py-4 text-stone-600 dark:text-neutral-400 whitespace-nowrap">
                      {formatColomboDate(payment.paid_at)}
                    </td>
                    <td className="px-6 py-4 text-right font-semibold text-emerald-300 whitespace-nowrap">
                      {formatLkr(payment.amount)}
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
