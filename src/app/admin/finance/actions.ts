'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import { replacePaymentStatusInNotes } from '@/app/lib/payment-status'

export type PaymentType = 'deposit' | 'balance' | 'full'
export type PaymentMethod = 'bank_transfer' | 'cash' | 'card' | 'online'
export type ExpenseCategory =
  | 'travel'
  | 'gear'
  | 'editing'
  | 'marketing'
  | 'other'

export interface RecordPaymentInput {
  booking_id: string
  amount: number
  payment_type: PaymentType
  method: PaymentMethod
  reference_no?: string
  paid_at?: string
}

export interface RecordExpenseInput {
  title: string
  category: ExpenseCategory
  amount: number
  expense_date: string
  notes?: string
}

export type FinanceActionResult =
  | { success: true; message: string }
  | { success: false; error: string }

const VALID_PAYMENT_TYPES = new Set<string>(['deposit', 'balance', 'full'])
const VALID_PAYMENT_METHODS = new Set<string>([
  'bank_transfer',
  'cash',
  'card',
  'online',
])
const VALID_EXPENSE_CATEGORIES = new Set<string>([
  'travel',
  'gear',
  'editing',
  'marketing',
  'other',
])

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

export async function recordPayment(
  input: RecordPaymentInput
): Promise<FinanceActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const bookingId = input.booking_id.trim()
  const amount = Number(input.amount)
  const paymentType = input.payment_type
  const method = input.method
  const referenceNo = (input.reference_no ?? '').trim()

  if (!bookingId) {
    return { success: false, error: 'Invalid booking ID.' }
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: 'Payment amount must be greater than 0.' }
  }
  if (!VALID_PAYMENT_TYPES.has(paymentType)) {
    return { success: false, error: 'Invalid payment type.' }
  }
  if (!VALID_PAYMENT_METHODS.has(method)) {
    return { success: false, error: 'Invalid payment method.' }
  }

  let paidAtIso = new Date().toISOString()
  if (input.paid_at && input.paid_at.trim()) {
    const raw = input.paid_at.trim()
    const normalized =
      raw.includes('T') && !raw.includes('+') && !raw.endsWith('Z')
        ? `${raw.length === 16 ? `${raw}:00` : raw}+05:30`
        : !raw.includes('T')
        ? `${raw}T12:00:00+05:30`
        : raw
    const parsed = new Date(normalized)
    if (Number.isNaN(parsed.getTime())) {
      return { success: false, error: 'Invalid payment date.' }
    }
    paidAtIso = parsed.toISOString()
  }

  const admin = createAdminClient()
  const { error } = await admin.from('payments').insert({
    booking_id: bookingId,
    amount,
    payment_method: method,
    reference_no: referenceNo || null,
    notes: `Payment type: ${paymentType}`,
    paid_at: paidAtIso,
  })

  if (error) {
    console.error('Record payment error:', error)
    return {
      success: false,
      error: `Could not record payment: ${error.message}`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/finance')
  revalidatePath(`/admin/bookings/${bookingId}`)

  return {
    success: true,
    message: 'Payment recorded successfully.',
  }
}

export async function recordExpense(
  input: RecordExpenseInput
): Promise<FinanceActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const title = input.title.trim()
  const category = input.category
  const amount = Number(input.amount)
  const expenseDate = input.expense_date.trim()
  const notes = (input.notes ?? '').trim()

  if (!title) {
    return { success: false, error: 'Please enter an expense title.' }
  }
  if (!VALID_EXPENSE_CATEGORIES.has(category)) {
    return { success: false, error: 'Invalid expense category.' }
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: 'Expense amount must be greater than 0.' }
  }
  if (!expenseDate) {
    return { success: false, error: 'Please select an expense date.' }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('expenses').insert({
    description: title,
    category,
    amount,
    expense_date: expenseDate,
    notes: notes || null,
  })

  if (error) {
    console.error('Record expense error:', error)
    return {
      success: false,
      error: `Could not record expense: ${error.message}`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/finance')

  return {
    success: true,
    message: 'Expense recorded successfully.',
  }
}

export async function deleteExpense(id: string): Promise<FinanceActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid expense ID.' }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('expenses').delete().eq('id', id)

  if (error) {
    console.error('Delete expense error:', error)
    return {
      success: false,
      error: `Could not delete expense: ${error.message}`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/finance')

  return {
    success: true,
    message: 'Expense deleted.',
  }
}

export async function approvePendingPayment(
  paymentId: string,
  verifiedAmount?: number
): Promise<FinanceActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!paymentId) {
    return { success: false, error: 'Invalid payment ID.' }
  }

  const admin = createAdminClient()
  const { data: existing, error: fetchError } = await admin
    .from('payments')
    .select('id, booking_id, amount, notes')
    .eq('id', paymentId)
    .maybeSingle()

  if (fetchError || !existing) {
    return {
      success: false,
      error: fetchError?.message ?? 'Payment record not found.',
    }
  }

  const claimedAmount = Number(existing.amount ?? 0)
  const finalAmount =
    verifiedAmount !== undefined && Number.isFinite(Number(verifiedAmount))
      ? Number(verifiedAmount)
      : claimedAmount

  if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
    return {
      success: false,
      error: 'Verified amount must be a positive number.',
    }
  }

  const updatedNotes = replacePaymentStatusInNotes(existing.notes, 'verified', {
    'Claimed': claimedAmount !== finalAmount ? `LKR ${claimedAmount}` : null,
    'Verified Amount': `LKR ${finalAmount}`,
    'Verified By': user.email ?? 'admin',
    'Verified At': new Date().toISOString(),
  })

  const { error: updateError } = await admin
    .from('payments')
    .update({
      amount: finalAmount,
      notes: updatedNotes,
    })
    .eq('id', paymentId)

  if (updateError) {
    return {
      success: false,
      error: `Could not verify payment: ${updateError.message}`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/finance')
  revalidatePath('/admin/bookings')
  if (existing.booking_id) {
    revalidatePath(`/admin/bookings/${existing.booking_id}`)
  }

  return {
    success: true,
    message: `Payment verified and deducted (LKR ${finalAmount.toLocaleString('en-LK')}).`,
  }
}

export async function rejectPendingPayment(
  paymentId: string,
  reason: string
): Promise<FinanceActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!paymentId) {
    return { success: false, error: 'Invalid payment ID.' }
  }

  const cleanReason = reason.trim() || 'Slip could not be verified'

  const admin = createAdminClient()
  const { data: existing, error: fetchError } = await admin
    .from('payments')
    .select('id, booking_id, notes')
    .eq('id', paymentId)
    .maybeSingle()

  if (fetchError || !existing) {
    return {
      success: false,
      error: fetchError?.message ?? 'Payment record not found.',
    }
  }

  const updatedNotes = replacePaymentStatusInNotes(existing.notes, 'rejected', {
    'Rejection Reason': cleanReason,
    'Reviewed By': user.email ?? 'admin',
    'Reviewed At': new Date().toISOString(),
  })

  const { error: updateError } = await admin
    .from('payments')
    .update({ notes: updatedNotes })
    .eq('id', paymentId)

  if (updateError) {
    return {
      success: false,
      error: `Could not reject payment: ${updateError.message}`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/finance')
  revalidatePath('/admin/bookings')
  if (existing.booking_id) {
    revalidatePath(`/admin/bookings/${existing.booking_id}`)
  }

  return {
    success: true,
    message: 'Payment rejected. It remains excluded from paid balance and revenue.',
  }
}

export async function getSignedPaymentSlipUrl(
  storagePath: string
): Promise<{ url: string | null; error?: string }> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { url: null, error: 'Unauthorized.' }
  }

  const cleanPath = storagePath.trim().replace(/^\/+/, '')
  if (!cleanPath) {
    return { url: null, error: 'Missing slip path.' }
  }

  const admin = createAdminClient()
  const { data, error } = await admin.storage
    .from('booking-slips')
    .createSignedUrl(cleanPath, 60 * 15)

  if (error || !data?.signedUrl) {
    return { url: null, error: error?.message ?? 'Could not sign slip URL.' }
  }

  return { url: data.signedUrl }
}
