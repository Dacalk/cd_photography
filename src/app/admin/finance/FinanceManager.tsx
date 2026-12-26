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
      return 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
    case 'deposit':
      return 'border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]'
    case 'balance':
      return 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]'
    default:
      return 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8]'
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
              ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
              : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Record Expense Form + Expense Ledger */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <section className="lg:col-span-4 rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6">
          <h3 className="text-base font-semibold text-[#EAE6DF]">
            Record Expense
          </h3>
          <p className="mt-1 text-xs text-[#9E9EA8]">
            Log travel, gear, editing, or studio costs in LKR.
          </p>

          <form onSubmit={handleAddExpense} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="expense_title"
                className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
              >
                Title <span className="text-[#D4AF37]">*</span>
              </label>
              <input
                id="expense_title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Fuel to BMICH shoot"
                className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label
                  htmlFor="expense_category"
                  className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                >
                  Category <span className="text-[#D4AF37]">*</span>
                </label>
                <select
                  id="expense_category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ExpenseCategory)
                  }
                  className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none"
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
                  className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
                >
                  Amount (LKR) <span className="text-[#D4AF37]">*</span>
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
                  className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 font-mono tabular-nums text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="expense_date"
                className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
              >
                Date <span className="text-[#D4AF37]">*</span>
              </label>
              <input
                id="expense_date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] focus:border-[#D4AF37]/70 focus:outline-none [color-scheme:dark]"
              />
            </div>

            <div>
              <label
                htmlFor="expense_notes"
                className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
              >
                Notes{' '}
                <span className="text-[#9E9EA8]/70 font-normal">(optional)</span>
              </label>
              <input
                id="expense_notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Receipt # or details"
                className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/70 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Saving expense...' : 'Add Expense'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 rounded-2xl border border-[#2A2A32] bg-[#1C1C21] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#2A2A32] px-6 py-4">
            <h3 className="text-base font-semibold text-[#EAE6DF]">
              Expense Ledger
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#9E9EA8]">
              {expenses.length} entries
            </span>
          </div>

          {expenses.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#9E9EA8]">
              No expenses recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#2A2A32] bg-[#141416]/60 text-xs uppercase tracking-wider text-[#9E9EA8]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Expense</th>
                    <th className="px-5 py-3 font-medium">Category</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium text-right">Amount</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2A32]">
                  {expenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#EAE6DF]">
                          {expense.description}
                        </p>
                        {expense.notes && (
                          <p className="text-xs text-[#9E9EA8]">
                            {expense.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full border border-[#2A2A32] bg-[#141416] px-2.5 py-0.5 text-xs capitalize text-[#EAE6DF]">
                          {expense.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#9E9EA8] whitespace-nowrap">
                        {expense.expense_date}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-medium text-[#EAE6DF] whitespace-nowrap">
                        {formatLkr(expense.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={deletingId === expense.id}
                          onClick={() => handleDeleteExpense(expense.id)}
                          className="rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/10 px-2.5 py-1 text-xs font-medium text-[#FB7185] hover:bg-[#FB7185]/20 transition-colors cursor-pointer disabled:opacity-50"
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
      <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#2A2A32] px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-[#EAE6DF]">
              Recent Payments
            </h3>
            <p className="mt-0.5 text-xs text-[#9E9EA8]">
              Record new payments directly inside any booking detail page.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#9E9EA8]">
            {payments.length} received
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#9E9EA8]">
            No payments recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#2A2A32] bg-[#141416]/60 text-xs uppercase tracking-wider text-[#9E9EA8]">
                <tr>
                  <th className="px-6 py-3 font-medium">Client / Booking</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">Method</th>
                  <th className="px-6 py-3 font-medium">Reference</th>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A32]">
                {payments.map((payment) => {
                  const typeLabel = parsePaymentTypeLabel(payment.notes)
                  return (
                  <tr
                    key={payment.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <Link
                        href={`/admin/bookings/${payment.booking_id}`}
                        className="font-medium text-[#EAE6DF] hover:text-[#E5B94C] transition-colors"
                      >
                        {payment.client_name}
                      </Link>
                      <p className="text-xs text-[#9E9EA8]">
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
                    <td className="px-6 py-4 text-[#EAE6DF] capitalize whitespace-nowrap">
                      {formatMethodLabel(payment.payment_method)}
                    </td>
                    <td className="px-6 py-4 text-[#9E9EA8] whitespace-nowrap font-mono text-xs">
                      {payment.reference_no || '—'}
                    </td>
                    <td className="px-6 py-4 text-[#9E9EA8] whitespace-nowrap">
                      {formatColomboDate(payment.paid_at)}
                    </td>
                    <td className="px-6 py-4 text-right font-mono tabular-nums font-semibold text-[#34D399] whitespace-nowrap">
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
