'use server'

import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export interface QuotationLineItemInput {
  title: string
  description: string
  quantity: number
  unit_price: number
}

export interface SaveQuotationPayload {
  items: QuotationLineItemInput[]
  discount_amount: number
  deposit_required: number
  valid_until: string | null
  notes: string
  confirmed_start: string
  confirmed_end: string
  forceOverride?: boolean
}

export type ActionResponse =
  | {
      success: true
      message: string
      emailWarning?: string
    }
  | {
      success: false
      conflict?: boolean
      error: string
    }

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function formatColomboDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function extractFirst<T>(rel: T | T[] | null): T | null {
  if (!rel) return null
  return Array.isArray(rel) ? rel[0] ?? null : rel
}

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return null
  }
  return user
}

export async function saveQuotationAndConfirm(
  bookingId: string,
  payload: SaveQuotationPayload
): Promise<ActionResponse> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!bookingId) {
    return { success: false, error: 'Invalid booking ID.' }
  }

  const startDate = new Date(payload.confirmed_start)
  const endDate = new Date(payload.confirmed_end)
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return {
      success: false,
      error: 'Please provide valid confirmed start and end dates/times.',
    }
  }
  if (endDate.getTime() <= startDate.getTime()) {
    return {
      success: false,
      error: 'Confirmed end time must be after the start time.',
    }
  }

  const cleanItems = payload.items
    .map((item) => ({
      title: item.title.trim(),
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
    }))
    .filter((item) => item.title.length > 0)

  if (cleanItems.length === 0) {
    return {
      success: false,
      error: 'Please add at least one quotation line item with a title.',
    }
  }

  for (const item of cleanItems) {
    if (
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0 ||
      !Number.isFinite(item.unit_price) ||
      item.unit_price < 0
    ) {
      return {
        success: false,
        error: 'Each line item must have a positive quantity and non-negative unit price.',
      }
    }
  }

  const discountAmount = Number.isFinite(Number(payload.discount_amount))
    ? Math.max(0, Number(payload.discount_amount))
    : 0
  const depositRequired = Number.isFinite(Number(payload.deposit_required))
    ? Math.max(0, Number(payload.deposit_required))
    : 0

  const subtotal = cleanItems.reduce(
    (sum, item) => sum + item.quantity * item.unit_price,
    0
  )
  const totalAmount = Math.max(0, subtotal - discountAmount)

  const confirmedStartIso = startDate.toISOString()
  const confirmedEndIso = endDate.toISOString()

  const admin = createAdminClient()

  // Fetch current booking with client & service info
  const { data: booking, error: bookingFetchError } = await admin
    .from('bookings')
    .select(
      'id, status, event_title, location, clients(full_name, email), services(name)'
    )
    .eq('id', bookingId)
    .maybeSingle()

  if (bookingFetchError) {
    console.error('Fetch booking error:', bookingFetchError)
    return { success: false, error: `Database error: ${bookingFetchError.message}` }
  }
  if (!booking) {
    return { success: false, error: 'Booking not found.' }
  }

  // Conflict check against other confirmed bookings and availability_blocks
  if (!payload.forceOverride) {
    const { data: conflictingBookings, error: conflictBookingError } = await admin
      .from('bookings')
      .select('id, event_title, requested_start, requested_end')
      .eq('status', 'confirmed')
      .neq('id', bookingId)
      .lt('requested_start', confirmedEndIso)
      .gt('requested_end', confirmedStartIso)

    if (conflictBookingError) {
      console.error('Booking conflict check error:', conflictBookingError)
    }

    const { data: conflictingBlocks, error: conflictBlockError } = await admin
      .from('availability_blocks')
      .select('id, starts_at, ends_at, reason')
      .lt('starts_at', confirmedEndIso)
      .gt('ends_at', confirmedStartIso)

    if (conflictBlockError) {
      console.error('Availability block check error:', conflictBlockError)
    }

    const hasBookingConflict = (conflictingBookings?.length ?? 0) > 0
    const hasBlockConflict = (conflictingBlocks?.length ?? 0) > 0

    if (hasBookingConflict || hasBlockConflict) {
      return {
        success: false,
        conflict: true,
        error:
          'Schedule conflict detected with an existing confirmed shoot or blocked date.',
      }
    }
  }

  const { data: existingQuote, error: quoteLookupError } = await admin
    .from('quotations')
    .select('id')
    .eq('booking_id', bookingId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (quoteLookupError) {
    console.error('Quotation lookup error:', quoteLookupError)
    return {
      success: false,
      error: `Quotation lookup error: ${quoteLookupError.message}`,
    }
  }

  const quotationNumber = `QT-${bookingId.slice(0, 8).toUpperCase()}`

  const quotationFields = {
    booking_id: bookingId,
    quotation_number: quotationNumber,
    subtotal,
    discount: discountAmount,
    total: totalAmount,
    deposit_required: depositRequired,
    valid_until: payload.valid_until || null,
    status: 'sent',
  }

  let quotationId: string
  if (existingQuote) {
    const { data: updatedQuote, error: updateQuoteError } = await admin
      .from('quotations')
      .update(quotationFields)
      .eq('id', existingQuote.id)
      .select('id')
      .single()

    if (updateQuoteError || !updatedQuote) {
      console.error('Quotation update error:', updateQuoteError)
      return {
        success: false,
        error: `Could not update quotation: ${updateQuoteError?.message ?? 'Unknown error'}`,
      }
    }
    quotationId = updatedQuote.id

    const { error: deleteItemsError } = await admin
      .from('quotation_items')
      .delete()
      .eq('quotation_id', quotationId)

    if (deleteItemsError) {
      console.error('Delete old quotation items error:', deleteItemsError)
      return {
        success: false,
        error: `Could not replace quotation items: ${deleteItemsError.message}`,
      }
    }
  } else {
    const { data: insertedQuote, error: insertQuoteError } = await admin
      .from('quotations')
      .insert(quotationFields)
      .select('id')
      .single()

    if (insertQuoteError || !insertedQuote) {
      console.error('Quotation insert error:', insertQuoteError)
      return {
        success: false,
        error: `Could not create quotation: ${insertQuoteError?.message ?? 'Unknown error'}`,
      }
    }
    quotationId = insertedQuote.id
  }

  const itemsToInsert = cleanItems.map((item) => ({
    quotation_id: quotationId,
    description: item.description
      ? `${item.title} — ${item.description}`
      : item.title,
    quantity: item.quantity,
    unit_price: item.unit_price,
    line_total: item.quantity * item.unit_price,
  }))

  const { error: insertItemsError } = await admin
    .from('quotation_items')
    .insert(itemsToInsert)

  if (insertItemsError) {
    console.error('Quotation items insert error:', insertItemsError)
    return {
      success: false,
      error: `Could not save quotation items: ${insertItemsError.message}`,
    }
  }

  // Update public.bookings
  const oldStatus = booking.status
  const { error: updateBookingError } = await admin
    .from('bookings')
    .update({
      status: 'confirmed',
      requested_start: confirmedStartIso,
      requested_end: confirmedEndIso,
    })
    .eq('id', bookingId)

  if (updateBookingError) {
    console.error('Booking confirm update error:', updateBookingError)
    return {
      success: false,
      error: `Could not confirm booking: ${updateBookingError.message}`,
    }
  }

  // Log transition in public.booking_history
  await admin.from('booking_history').insert({
    booking_id: bookingId,
    old_status: oldStatus,
    new_status: 'confirmed',
    note: payload.forceOverride
      ? `Quotation sent (${formatLkr(totalAmount)}) and shoot confirmed (schedule override applied).${
          payload.notes.trim() ? ` Note: ${payload.notes.trim()}` : ''
        }`
      : `Quotation sent (${formatLkr(totalAmount)}) and shoot confirmed.${
          payload.notes.trim() ? ` Note: ${payload.notes.trim()}` : ''
        }`,
  })

  // Queue notification_outbox and attempt Resend email gracefully
  const client = extractFirst(
    booking.clients as { full_name: string; email: string } | { full_name: string; email: string }[] | null
  )
  const service = extractFirst(
    booking.services as { name: string } | { name: string }[] | null
  )
  const recipientEmail = client?.email ?? ''

  const { data: outboxRow } = await admin
    .from('notification_outbox')
    .insert({
      booking_id: bookingId,
      event_type: 'booking_confirmed',
      recipient_email: recipientEmail,
      delivery_status: 'pending',
    })
    .select('id, attempts')
    .maybeSingle()

  let emailWarning: string | undefined
  const resendApiKey = process.env.RESEND_API_KEY
  const currentAttempts =
    typeof outboxRow?.attempts === 'number' ? outboxRow.attempts : 0

  if (!resendApiKey || !recipientEmail) {
    const reason = !resendApiKey
      ? 'RESEND_API_KEY is missing'
      : 'Client email address is missing'
    emailWarning = `Quotation saved and shoot confirmed, but email was not sent (${reason}).`
    if (outboxRow?.id) {
      await admin
        .from('notification_outbox')
        .update({
          delivery_status: 'failed',
          attempts: currentAttempts + 1,
          last_error: reason,
        })
        .eq('id', outboxRow.id)
    }
  } else {
    try {
      const resend = new Resend(resendApiKey)
      const itemsHtml = cleanItems
        .map(
          (item) => `
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #e5e5e5;">
                <strong>${escapeHtml(item.title)}</strong>
                ${
                  item.description
                    ? `<div style="color: #525252; font-size: 12px; margin-top: 2px;">${escapeHtml(item.description)}</div>`
                    : ''
                }
              </td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; text-align: center;">${escapeHtml(String(item.quantity))}</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; text-align: right;">${escapeHtml(formatLkr(item.unit_price))}</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; text-align: right;">${escapeHtml(formatLkr(item.quantity * item.unit_price))}</td>
            </tr>
          `
        )
        .join('')

      const { error: resendError } = await resend.emails.send({
        from: 'Charitha Dissanayaka Photography <onboarding@resend.dev>',
        to: recipientEmail,
        subject: `Booking Confirmed & Quotation: ${booking.event_title ?? service?.name ?? 'Photography Shoot'}`,
        html: `
          <div style="font-family: sans-serif; color: #171717; max-width: 640px;">
            <h2 style="margin-bottom: 8px;">Your Photography Shoot Is Confirmed</h2>
            <p style="margin: 0 0 16px; color: #404040;">Hi ${escapeHtml(client?.full_name ?? 'there')},</p>
            <p style="margin: 0 0 16px; color: #404040;">We are excited to confirm your shoot! Here are your confirmed schedule and itemized quotation:</p>
            <div style="background: #f5f5f5; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;">
              <div><strong>Event:</strong> ${escapeHtml(booking.event_title ?? service?.name ?? 'Shoot')}</div>
              <div><strong>Start:</strong> ${escapeHtml(formatColomboDateTime(confirmedStartIso))} (Asia/Colombo)</div>
              <div><strong>End:</strong> ${escapeHtml(formatColomboDateTime(confirmedEndIso))} (Asia/Colombo)</div>
              <div><strong>Location:</strong> ${escapeHtml(booking.location)}</div>
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
              <thead>
                <tr style="background: #171717; color: #fafafa;">
                  <th style="padding: 8px; text-align: left;">Item</th>
                  <th style="padding: 8px; text-align: center;">Qty</th>
                  <th style="padding: 8px; text-align: right;">Unit Price</th>
                  <th style="padding: 8px; text-align: right;">Line Total</th>
                </tr>
              </thead>
              <tbody>${itemsHtml}</tbody>
            </table>
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 4px 8px; text-align: right; color: #525252;">Subtotal:</td><td style="padding: 4px 8px; text-align: right; width: 140px;">${escapeHtml(formatLkr(subtotal))}</td></tr>
              <tr><td style="padding: 4px 8px; text-align: right; color: #525252;">Discount:</td><td style="padding: 4px 8px; text-align: right;">- ${escapeHtml(formatLkr(discountAmount))}</td></tr>
              <tr><td style="padding: 6px 8px; text-align: right; font-weight: 700; font-size: 16px;">Total Quote:</td><td style="padding: 6px 8px; text-align: right; font-weight: 700; font-size: 16px;">${escapeHtml(formatLkr(totalAmount))}</td></tr>
              <tr><td style="padding: 4px 8px; text-align: right; color: #525252;">Required Deposit:</td><td style="padding: 4px 8px; text-align: right;">${escapeHtml(formatLkr(depositRequired))}</td></tr>
            </table>
            ${
              payload.valid_until
                ? `<p style="margin-top: 12px; color: #525252; font-size: 13px;">Quote valid until: <strong>${escapeHtml(payload.valid_until)}</strong></p>`
                : ''
            }
            ${
              payload.notes.trim()
                ? `<div style="margin-top: 16px;"><strong>Notes:</strong><p style="margin: 4px 0 0; white-space: pre-wrap; color: #404040;">${escapeHtml(payload.notes.trim())}</p></div>`
                : ''
            }
          </div>
        `,
      })

      if (resendError) {
        emailWarning = `Quotation saved and shoot confirmed, but email delivery failed: ${resendError.message}`
        if (outboxRow?.id) {
          await admin
            .from('notification_outbox')
            .update({
              delivery_status: 'failed',
              attempts: currentAttempts + 1,
              last_error: resendError.message,
            })
            .eq('id', outboxRow.id)
        }
      } else if (outboxRow?.id) {
        await admin
          .from('notification_outbox')
          .update({
            delivery_status: 'sent',
            attempts: currentAttempts + 1,
            sent_at: new Date().toISOString(),
            last_error: null,
          })
          .eq('id', outboxRow.id)
      }
    } catch (emailErr) {
      const errMsg =
        emailErr instanceof Error ? emailErr.message : 'Unknown email error'
      emailWarning = `Quotation saved and shoot confirmed, but email delivery failed: ${errMsg}`
      if (outboxRow?.id) {
        await admin
          .from('notification_outbox')
          .update({
            delivery_status: 'failed',
            attempts: currentAttempts + 1,
            last_error: errMsg,
          })
          .eq('id', outboxRow.id)
      }
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/bookings')
  revalidatePath('/admin/schedule')
  revalidatePath('/book')
  revalidatePath(`/admin/bookings/${bookingId}`)

  return {
    success: true,
    message: 'Quotation saved and shoot confirmed.',
    emailWarning,
  }
}

export async function rejectBooking(
  bookingId: string,
  reason: string
): Promise<ActionResponse> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const cleanReason = reason.trim()
  if (!cleanReason) {
    return {
      success: false,
      error: 'Please provide a reason before rejecting this request.',
    }
  }

  const admin = createAdminClient()

  const { data: booking, error: fetchError } = await admin
    .from('bookings')
    .select('id, status, event_title, clients(full_name, email)')
    .eq('id', bookingId)
    .maybeSingle()

  if (fetchError || !booking) {
    return {
      success: false,
      error: fetchError?.message ?? 'Booking not found.',
    }
  }

  const oldStatus = booking.status
  const { error: updateError } = await admin
    .from('bookings')
    .update({
      status: 'rejected',
    })
    .eq('id', bookingId)

  if (updateError) {
    console.error('Reject booking error:', updateError)
    return {
      success: false,
      error: `Could not reject booking: ${updateError.message}`,
    }
  }

  await admin.from('booking_history').insert({
    booking_id: bookingId,
    old_status: oldStatus,
    new_status: 'rejected',
    note: `Booking rejected: ${cleanReason}`,
  })

  const client = extractFirst(
    booking.clients as { full_name: string; email: string } | { full_name: string; email: string }[] | null
  )
  const recipientEmail = client?.email ?? ''

  const { data: outboxRow } = await admin
    .from('notification_outbox')
    .insert({
      booking_id: bookingId,
      event_type: 'booking_rejected',
      recipient_email: recipientEmail,
      delivery_status: 'pending',
    })
    .select('id, attempts')
    .maybeSingle()

  let emailWarning: string | undefined
  const resendApiKey = process.env.RESEND_API_KEY
  const currentAttempts =
    typeof outboxRow?.attempts === 'number' ? outboxRow.attempts : 0

  if (!resendApiKey || !recipientEmail) {
    const msg = !resendApiKey
      ? 'RESEND_API_KEY is missing'
      : 'Client email address is missing'
    emailWarning = `Booking rejected, but email was not sent (${msg}).`
    if (outboxRow?.id) {
      await admin
        .from('notification_outbox')
        .update({
          delivery_status: 'failed',
          attempts: currentAttempts + 1,
          last_error: msg,
        })
        .eq('id', outboxRow.id)
    }
  } else {
    try {
      const resend = new Resend(resendApiKey)
      const { error: resendError } = await resend.emails.send({
        from: 'Charitha Dissanayaka Photography <onboarding@resend.dev>',
        to: recipientEmail,
        subject: `Update on Your Photography Request: ${booking.event_title ?? 'Booking Request'}`,
        html: `
          <div style="font-family: sans-serif; color: #171717; max-width: 600px;">
            <h2 style="margin-bottom: 12px;">Update on Your Booking Request</h2>
            <p style="margin: 0 0 12px; color: #404040;">Hi ${escapeHtml(client?.full_name ?? 'there')},</p>
            <p style="margin: 0 0 12px; color: #404040;">Thank you for considering Charitha Dissanayaka Photography. Unfortunately, we are unable to accept your booking request for <strong>${escapeHtml(booking.event_title ?? 'your shoot')}</strong> at this time.</p>
            <p style="margin: 0 0 16px; color: #262626;"><strong>Note from the studio:</strong> ${escapeHtml(cleanReason)}</p>
            <p style="margin: 0; color: #525252;">Please feel free to reach out again if your dates are flexible.</p>
          </div>
        `,
      })

      if (resendError) {
        emailWarning = `Booking rejected, but email delivery failed: ${resendError.message}`
        if (outboxRow?.id) {
          await admin
            .from('notification_outbox')
            .update({
              delivery_status: 'failed',
              attempts: currentAttempts + 1,
              last_error: resendError.message,
            })
            .eq('id', outboxRow.id)
        }
      } else if (outboxRow?.id) {
        await admin
          .from('notification_outbox')
          .update({
            delivery_status: 'sent',
            attempts: currentAttempts + 1,
            sent_at: new Date().toISOString(),
            last_error: null,
          })
          .eq('id', outboxRow.id)
      }
    } catch (emailErr) {
      const errMsg =
        emailErr instanceof Error ? emailErr.message : 'Unknown email error'
      emailWarning = `Booking rejected, but email delivery failed: ${errMsg}`
      if (outboxRow?.id) {
        await admin
          .from('notification_outbox')
          .update({
            delivery_status: 'failed',
            attempts: currentAttempts + 1,
            last_error: errMsg,
          })
          .eq('id', outboxRow.id)
      }
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/bookings')
  revalidatePath(`/admin/bookings/${bookingId}`)

  return {
    success: true,
    message: 'Booking request rejected.',
    emailWarning,
  }
}

export async function updateBookingStatus(
  bookingId: string,
  newStatus: 'completed' | 'cancelled',
  note: string
): Promise<ActionResponse> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (newStatus !== 'completed' && newStatus !== 'cancelled') {
    return { success: false, error: 'Invalid status transition.' }
  }

  const admin = createAdminClient()

  const { data: booking, error: fetchError } = await admin
    .from('bookings')
    .select('id, status')
    .eq('id', bookingId)
    .maybeSingle()

  if (fetchError || !booking) {
    return {
      success: false,
      error: fetchError?.message ?? 'Booking not found.',
    }
  }

  const oldStatus = booking.status
  const cleanNote = note.trim() || `Marked as ${newStatus}`

  const { error: updateError } = await admin
    .from('bookings')
    .update({ status: newStatus })
    .eq('id', bookingId)

  if (updateError) {
    console.error('Status update error:', updateError)
    return {
      success: false,
      error: `Could not update status: ${updateError.message}`,
    }
  }

  await admin.from('booking_history').insert({
    booking_id: bookingId,
    old_status: oldStatus,
    new_status: newStatus,
    note: cleanNote,
  })

  revalidatePath('/admin')
  revalidatePath('/admin/bookings')
  revalidatePath('/admin/schedule')
  revalidatePath('/book')
  revalidatePath(`/admin/bookings/${bookingId}`)

  return {
    success: true,
    message: `Booking marked as ${newStatus}.`,
  }
}
