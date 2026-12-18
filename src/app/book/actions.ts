'use server'

import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'
import { createAdminClient } from '@/app/lib/supabase/admin'

export type BookingActionResult =
  | { success: true; bookingId: string }
  | { success: false; error: string }

type ServiceCategory =
  | 'graduation'
  | 'birthday'
  | 'events'
  | 'portrait'
  | 'custom'

function getServiceCategory(serviceName: string): ServiceCategory {
  const name = serviceName.toLowerCase()
  if (name.includes('graduation')) return 'graduation'
  if (name.includes('birthday')) return 'birthday'
  if (name.includes('event') || name.includes('function')) return 'events'
  if (name.includes('portrait')) return 'portrait'
  return 'custom'
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export async function submitBookingRequest(
  formData: FormData
): Promise<BookingActionResult> {
  const fullName = getStringField(formData, 'full_name')
  const email = getStringField(formData, 'email').toLowerCase()
  const phone = getStringField(formData, 'phone')
  const serviceId = getStringField(formData, 'service_id')
  const requestedDate = getStringField(formData, 'requested_date')
  const requestedTime = getStringField(formData, 'requested_time')
  const location = getStringField(formData, 'location')
  const guestCountRaw = getStringField(formData, 'guest_count')
  const rawRequirements = getStringField(formData, 'requirements')

  // Service-specific fields
  const rawEventTitle = getStringField(formData, 'event_title')
  const graduationType = getStringField(formData, 'graduation_type')
  const universityName = getStringField(formData, 'university_name')
  const graduateCountRaw = getStringField(formData, 'graduate_count')
  const coverageDuration = getStringField(formData, 'coverage_duration')
  const portraitStyle = getStringField(formData, 'portrait_style')

  if (
    !fullName ||
    !email ||
    !phone ||
    !serviceId ||
    !requestedDate ||
    !requestedTime ||
    !location
  ) {
    return {
      success: false,
      error: 'Please fill in all required fields before submitting.',
    }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      success: false,
      error: 'Please enter a valid email address.',
    }
  }

  let guestCount: number | null = null
  if (guestCountRaw !== '') {
    const parsed = Number.parseInt(guestCountRaw, 10)
    if (!Number.isFinite(parsed) || parsed < 1) {
      return {
        success: false,
        error: 'Guest count must be a positive number.',
      }
    }
    guestCount = parsed
  }

  let graduateCount: number | null = null
  if (graduateCountRaw !== '') {
    const parsed = Number.parseInt(graduateCountRaw, 10)
    if (!Number.isFinite(parsed) || parsed < 1) {
      return {
        success: false,
        error: 'Number of graduates must be a positive number.',
      }
    }
    graduateCount = parsed
  }

  const normalizedTime =
    requestedTime.length === 5 ? `${requestedTime}:00` : requestedTime
  const eventDatetime = `${requestedDate}T${normalizedTime}+05:30`
  if (Number.isNaN(new Date(eventDatetime).getTime())) {
    return {
      success: false,
      error: 'Please provide a valid event date and time.',
    }
  }

  const rawSlip = formData.get('payment_slip')
  const paymentSlip =
    rawSlip instanceof File && rawSlip.size > 0 ? rawSlip : null

  if (paymentSlip) {
    const isAllowedType =
      paymentSlip.type === 'application/pdf' ||
      paymentSlip.type.startsWith('image/')
    if (!isAllowedType) {
      return {
        success: false,
        error: 'Payment slip must be an image (JPG, PNG, WEBP) or PDF file.',
      }
    }
    if (paymentSlip.size > 5 * 1024 * 1024) {
      return {
        success: false,
        error: 'Payment slip file size must be 5 MB or less.',
      }
    }
  }

  if (!process.env.SUPABASE_SECRET_KEY) {
    return {
      success: false,
      error: 'Server configuration error: SUPABASE_SECRET_KEY is missing.',
    }
  }

  const supabase = createAdminClient()

  try {
    // 0. Server-side availability validation against confirmed bookings & manual blocks
    const requestedStartDate = new Date(eventDatetime)
    const requestedStartIso = requestedStartDate.toISOString()
    const requestedEndIso = new Date(
      requestedStartDate.getTime() + 2 * 60 * 60 * 1000
    ).toISOString()

    const [confirmedConflictResult, blockConflictResult] = await Promise.all([
      supabase
        .from('bookings')
        .select('id')
        .eq('status', 'confirmed')
        .lt('requested_start', requestedEndIso)
        .gt('requested_end', requestedStartIso)
        .limit(1),
      supabase
        .from('availability_blocks')
        .select('id')
        .lt('starts_at', requestedEndIso)
        .gt('ends_at', requestedStartIso)
        .limit(1),
    ])

    if (
      (confirmedConflictResult.data?.length ?? 0) > 0 ||
      (blockConflictResult.data?.length ?? 0) > 0
    ) {
      return {
        success: false,
        error:
          'Sorry, that date and time slot was just booked or marked unavailable. Please select another slot.',
      }
    }

    // 1. Resolve service name for validation, notifications, and email
    const { data: service, error: serviceError } = await supabase
      .from('services')
      .select('id, name')
      .eq('id', serviceId)
      .maybeSingle()

    if (serviceError) {
      console.error('Supabase service lookup error:', serviceError)
      return {
        success: false,
        error: `Database error: ${serviceError.message}`,
      }
    }

    if (!service) {
      return {
        success: false,
        error: 'The selected service could not be found. Please choose another service.',
      }
    }

    // Determine category & validate/build event_title and structured requirements
    const category = getServiceCategory(service.name)
    let eventTitle = rawEventTitle
    const structuredDetails: string[] = []

    if (category === 'graduation') {
      const packageLabel = graduationType || 'Individual'
      eventTitle = `Graduation (${packageLabel})${
        universityName ? ` - ${universityName}` : ''
      }`
      structuredDetails.push(`Package: ${packageLabel}`)
      if (universityName) {
        structuredDetails.push(`University: ${universityName}`)
      }
      if (packageLabel === 'Group' && graduateCount !== null) {
        structuredDetails.push(`Graduates: ${graduateCount}`)
      }
    } else if (category === 'birthday') {
      eventTitle = `Birthday Shoot - ${fullName}`
    } else if (category === 'portrait') {
      const styleLabel = portraitStyle || 'Outdoor / Lifestyle'
      eventTitle = `Portrait Session (${styleLabel}) - ${fullName}`
      structuredDetails.push(`Portrait Style: ${styleLabel}`)
    } else if (category === 'events') {
      if (!eventTitle) {
        return {
          success: false,
          error: 'Please enter the event / function name.',
        }
      }
      if (coverageDuration) {
        structuredDetails.push(`Duration: ${coverageDuration}`)
      }
    } else {
      if (!eventTitle) {
        return {
          success: false,
          error: 'Please enter the project / shoot title.',
        }
      }
    }

    const notesText = rawRequirements || 'No additional notes'
    const formattedRequirements =
      structuredDetails.length > 0
        ? `[${structuredDetails.join(' | ')}]\n\n${notesText}`
        : notesText

    // 2. Look up or insert client in public.clients by email
    const { data: existingClient, error: clientLookupError } = await supabase
      .from('clients')
      .select('id')
      .eq('email', email)
      .maybeSingle()

    if (clientLookupError) {
      console.error('Supabase client lookup error:', clientLookupError)
      return {
        success: false,
        error: `Client lookup error: ${clientLookupError.message}`,
      }
    }

    let clientId: string
    if (existingClient) {
      clientId = existingClient.id
    } else {
      const { data: newClient, error: clientInsertError } = await supabase
        .from('clients')
        .insert({
          full_name: fullName,
          email,
          phone,
        })
        .select('id')
        .single()

      if (clientInsertError) {
        console.error('Supabase client insert error:', clientInsertError)
        return {
          success: false,
          error: `Client error: ${clientInsertError.message}`,
        }
      }

      if (!newClient) {
        return {
          success: false,
          error: 'Could not save your contact details. Please try again.',
        }
      }
      clientId = newClient.id
    }

    // 3. Insert new booking with status 'pending'
    const { data: bookingRow, error: bookingInsertError } = await supabase
      .from('bookings')
      .insert({
        client_id: clientId,
        service_id: serviceId,
        event_title: eventTitle,
        requested_start: eventDatetime,
        location,
        guest_count: guestCount,
        requirements: formattedRequirements,
        status: 'pending',
      })
      .select('id')
      .single()

    if (bookingInsertError) {
      console.error('Supabase booking insert error:', bookingInsertError)
      return {
        success: false,
        error: `Booking error: ${bookingInsertError.message}`,
      }
    }

    if (!bookingRow) {
      return {
        success: false,
        error: 'Could not create your booking request. Please try again.',
      }
    }

    const bookingId: string = bookingRow.id

    // 3b. Upload optional payment slip to private Supabase Storage bucket
    let slipSignedUrl: string | null = null
    let finalRequirements = formattedRequirements

    if (paymentSlip) {
      const bucketName = 'payment-slips'
      const { error: bucketCheckError } =
        await supabase.storage.getBucket(bucketName)

      if (bucketCheckError) {
        await supabase.storage.createBucket(bucketName, {
          public: false,
          fileSizeLimit: 5 * 1024 * 1024,
          allowedMimeTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/gif',
            'application/pdf',
          ],
        })
      }

      const safeName = paymentSlip.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const storagePath = `${bookingId}/${Date.now()}-${safeName}`
      const fileBuffer = Buffer.from(await paymentSlip.arrayBuffer())

      const { error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(storagePath, fileBuffer, {
          contentType: paymentSlip.type || 'application/octet-stream',
          upsert: false,
        })

      if (uploadError) {
        console.error('Payment slip upload error:', uploadError)
      } else {
        finalRequirements = `${formattedRequirements}\n\nPayment Slip Path: ${storagePath}`
        await supabase
          .from('bookings')
          .update({ requirements: finalRequirements })
          .eq('id', bookingId)

        const { data: signedData } = await supabase.storage
          .from(bucketName)
          .createSignedUrl(storagePath, 60 * 60 * 24 * 7)
        slipSignedUrl = signedData?.signedUrl ?? null
      }
    }

    // 4. Insert initial audit log into public.booking_history
    await supabase.from('booking_history').insert({
      booking_id: bookingId,
      old_status: null,
      new_status: 'pending',
      note: paymentSlip
        ? 'Client submitted booking request with payment slip'
        : 'Client submitted booking request',
    })

    // 5. Insert dashboard notification into public.notifications
    await supabase.from('notifications').insert({
      event_type: 'new_booking',
      title: `New booking request: ${eventTitle}`,
      message: `${fullName} requested ${service.name} on ${requestedDate} at ${requestedTime} (${location}).`,
      booking_id: bookingId,
      is_read: false,
    })

    // 6. Insert email job into public.notification_outbox
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL ?? ''
    const { data: outboxRow } = await supabase
      .from('notification_outbox')
      .insert({
        booking_id: bookingId,
        event_type: 'new_booking',
        recipient_email: adminEmail,
        delivery_status: 'pending',
      })
      .select('id, attempts')
      .maybeSingle()

    // 7. Attempt to send email via Resend without failing the booking submission
    const resendApiKey = process.env.RESEND_API_KEY
    const currentAttempts =
      typeof outboxRow?.attempts === 'number' ? outboxRow.attempts : 0

    if (!resendApiKey || !adminEmail) {
      if (outboxRow?.id) {
        await supabase
          .from('notification_outbox')
          .update({
            delivery_status: 'failed',
            attempts: currentAttempts + 1,
            last_error: !resendApiKey
              ? 'RESEND_API_KEY is missing'
              : 'ADMIN_NOTIFICATION_EMAIL is missing',
          })
          .eq('id', outboxRow.id)
      }
    } else {
      try {
        const resend = new Resend(resendApiKey)
        const { error: resendError } = await resend.emails.send({
          from: 'Studio Bookings <onboarding@resend.dev>',
          to: adminEmail,
          subject: `New Booking Request: ${eventTitle} (${service.name})`,
          html: `
            <div style="font-family: sans-serif; color: #171717; max-width: 600px;">
              <h2 style="margin-bottom: 12px;">New Photography Booking Request</h2>
              <p style="margin: 0 0 16px; color: #525252;">Reference ID: <strong>${escapeHtml(bookingId)}</strong></p>
              <table style="width: 100%; border-collapse: collapse;">
                <tr><td style="padding: 6px 0; font-weight: 600; width: 140px;">Client Name</td><td style="padding: 6px 0;">${escapeHtml(fullName)}</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Email</td><td style="padding: 6px 0;">${escapeHtml(email)}</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Phone</td><td style="padding: 6px 0;">${escapeHtml(phone)}</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Service</td><td style="padding: 6px 0;">${escapeHtml(service.name)}</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Event Title</td><td style="padding: 6px 0;">${escapeHtml(eventTitle)}</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Date &amp; Time</td><td style="padding: 6px 0;">${escapeHtml(requestedDate)} at ${escapeHtml(requestedTime)} (Asia/Colombo, +05:30)</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Location</td><td style="padding: 6px 0;">${escapeHtml(location)}</td></tr>
                <tr><td style="padding: 6px 0; font-weight: 600;">Guest Count</td><td style="padding: 6px 0;">${guestCount !== null ? escapeHtml(String(guestCount)) : 'Not specified'}</td></tr>
              </table>
              <h3 style="margin-top: 20px; margin-bottom: 8px;">Requirements</h3>
              <p style="margin: 0; white-space: pre-wrap; color: #262626;">${escapeHtml(finalRequirements)}</p>
              ${
                slipSignedUrl
                  ? `<p style="margin-top: 16px;"><a href="${escapeHtml(slipSignedUrl)}" style="color: #d97706; font-weight: 600;">View Attached Payment Slip (7-day link) &rarr;</a></p>`
                  : ''
              }
            </div>
          `,
        })

        if (resendError) {
          if (outboxRow?.id) {
            await supabase
              .from('notification_outbox')
              .update({
                delivery_status: 'failed',
                attempts: currentAttempts + 1,
                last_error: resendError.message,
              })
              .eq('id', outboxRow.id)
          }
        } else if (outboxRow?.id) {
          await supabase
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
        if (outboxRow?.id) {
          await supabase
            .from('notification_outbox')
            .update({
              delivery_status: 'failed',
              attempts: currentAttempts + 1,
              last_error:
                emailErr instanceof Error
                  ? emailErr.message
                  : 'Unknown email delivery error',
            })
            .eq('id', outboxRow.id)
        }
      }
    }

    revalidatePath('/admin')

    return { success: true, bookingId }
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred. Please try again.',
    }
  }
}
