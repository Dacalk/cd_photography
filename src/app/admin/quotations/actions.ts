'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export interface StandaloneQuoteLineItem {
  id: string
  qty: number
  description: string
  amount: number
}

export interface SaveStandaloneQuotationInput {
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

export type StandaloneQuoteActionResult =
  | { success: true; message: string; id?: string }
  | { success: false; error: string }

const DEFAULT_NOTES =
  'Thank you for choosing Charitha Dissanayaka Photography! Edited digital photos will be delivered via Google Drive within 7–10 working days. Please settle the balance upon photo delivery or print collection.'

function formatDdMmYyyy(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('day')}-${get('month')}-${get('year')}`
}

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

export async function createBlankQuotation() {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()
  const shortCode = Math.floor(100 + Math.random() * 900)
  const year = new Date().getFullYear()

  const { data, error } = await admin
    .from('standalone_quotations')
    .insert({
      quotation_number: `QT-${year}-${shortCode}`,
      quote_date: formatDdMmYyyy(new Date()),
      session_date: '',
      valid_until: '',
      client_name: 'New Client',
      client_location: '',
      client_phone: '',
      client_email: '',
      items: [
        {
          id: 'item-0',
          qty: 1,
          description: 'INDIVIDUAL PACKAGE',
          amount: 6500,
        },
      ],
      subtotal: 6500,
      advance_amount: 0,
      balance_due: 6500,
      total_package: 1,
      notes: DEFAULT_NOTES,
      status: 'Draft',
    })
    .select('id')
    .single()

  if (error || !data) {
    throw new Error(error?.message || 'Could not create quotation.')
  }

  revalidatePath('/admin/quotations')
  redirect(`/admin/quotations/${data.id}`)
}

export async function updateStandaloneQuotation(
  id: string,
  input: SaveStandaloneQuotationInput
): Promise<StandaloneQuoteActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const clientName = input.client_name.trim()
  const quoteNumber = input.quotation_number.trim()
  if (!id || !clientName || !quoteNumber) {
    return {
      success: false,
      error: 'Quote # and Client Name are required.',
    }
  }

  const cleanItems = input.items
    .map((item, idx) => ({
      id: item.id || `item-${idx}`,
      qty: Math.max(1, Math.round(Number(item.qty) || 1)),
      description: item.description.trim() || 'Photography Service',
      amount: Math.max(0, Number(item.amount) || 0),
    }))
    .filter((item) => item.description.length > 0)

  if (cleanItems.length === 0) {
    return {
      success: false,
      error: 'Please add at least one line item.',
    }
  }

  const subtotal = cleanItems.reduce((sum, item) => sum + item.amount, 0)
  const advanceAmount = Math.max(0, Number(input.advance_amount) || 0)
  const balanceDue = Math.max(0, subtotal - advanceAmount)
  const totalPackage = cleanItems.reduce((sum, item) => sum + item.qty, 0)

  const admin = createAdminClient()
  const { error } = await admin
    .from('standalone_quotations')
    .update({
      quotation_number: quoteNumber,
      quote_date: input.quote_date.trim(),
      session_date: input.session_date.trim() || null,
      valid_until: input.valid_until.trim() || null,
      client_name: clientName,
      client_location: input.client_location.trim() || null,
      client_phone: input.client_phone.trim() || null,
      client_email: input.client_email.trim() || null,
      items: cleanItems,
      subtotal,
      advance_amount: advanceAmount,
      balance_due: balanceDue,
      total_package: totalPackage,
      notes: input.notes.trim() || DEFAULT_NOTES,
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) {
    console.error('Update standalone quotation error:', error)
    return {
      success: false,
      error: `Could not save quotation: ${error.message}`,
    }
  }

  revalidatePath('/admin/quotations')
  revalidatePath(`/admin/quotations/${id}`)
  revalidatePath(`/admin/quotations/${id}/print`)

  return { success: true, message: 'Quotation saved.', id }
}

export async function deleteStandaloneQuotation(
  id: string
): Promise<StandaloneQuoteActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('standalone_quotations')
    .delete()
    .eq('id', id)

  if (error) {
    return {
      success: false,
      error: `Could not delete quotation: ${error.message}`,
    }
  }

  revalidatePath('/admin/quotations')
  return { success: true, message: 'Quotation deleted.' }
}
