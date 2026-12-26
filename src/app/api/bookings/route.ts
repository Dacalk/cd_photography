import { NextResponse } from 'next/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

const FALLBACK_UNAVAILABLE_DATES = [
  '2026-12-25',
  '2026-12-31',
  '2027-01-01',
]

function generateBookingRef(): string {
  const num = Math.floor(100000 + Math.random() * 900000)
  return `CD-${num}`
}

export async function GET() {
  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('booking_requests')
      .select('preferred_date')
      .in('status', ['confirmed', 'blocked', 'approved'])

    if (error || !data) {
      return NextResponse.json({
        unavailableDates: FALLBACK_UNAVAILABLE_DATES,
        source: 'fallback',
      })
    }

    const dates = Array.from(
      new Set(
        data
          .map((row: { preferred_date?: string | null }) => row.preferred_date)
          .filter((d): d is string => Boolean(d))
      )
    )

    return NextResponse.json({
      unavailableDates: dates.length > 0 ? dates : FALLBACK_UNAVAILABLE_DATES,
      source: 'supabase',
    })
  } catch {
    return NextResponse.json({
      unavailableDates: FALLBACK_UNAVAILABLE_DATES,
      source: 'fallback',
    })
  }
}

interface BookingPayload {
  draftId?: string
  service?: string
  format?: string
  university?: string
  preferredDate?: string
  preferredTime?: string
  venue?: string
  details?: string
  clientName?: string
  clientEmail?: string
  clientPhone?: string
  notes?: string
  depositRef?: string
  slipFileName?: string
  slipDataUrl?: string
  slipMimeType?: string
}

const SANDBOX_ADMIN_EMAIL = 'charithadissanayaka5290@gmail.com'

async function sendResendEmail(params: {
  to: string
  subject: string
  html: string
  replyTo?: string
}) {
  const apiKey = (process.env.RESEND_API_KEY ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
  if (!apiKey) return { sent: false, reason: 'RESEND_API_KEY not configured' }

  const rawFrom = (process.env.RESEND_FROM_EMAIL ?? '').trim()
  const isPersonalDomain =
    !rawFrom || /@(gmail|yahoo|outlook)\.com>?$/i.test(rawFrom)
  const from = isPersonalDomain
    ? 'Charitha Dissanayaka Photography <onboarding@resend.dev>'
    : rawFrom

  const replyTo =
    params.replyTo ||
    (params.to && params.to.toLowerCase() !== SANDBOX_ADMIN_EMAIL
      ? params.to
      : undefined)

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [SANDBOX_ADMIN_EMAIL],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: params.subject,
      html: params.html,
    }),
  })

  if (!res.ok) {
    return { sent: false, reason: `Resend HTTP ${res.status}` }
  }
  return { sent: true }
}

export async function POST(request: Request) {
  let body: BookingPayload
  try {
    body = (await request.json()) as BookingPayload
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const clientName = (body.clientName ?? '').trim()
  const clientEmail = (body.clientEmail ?? '').trim()
  const clientPhone = (body.clientPhone ?? '').trim()
  const preferredDate = (body.preferredDate ?? '').trim()
  const venue = (body.venue ?? '').trim()
  const service = (body.service ?? 'graduation').trim()
  const format = (body.format ?? 'Individual').trim()

  if (!clientName || !clientEmail || !clientPhone) {
    return NextResponse.json(
      { error: 'Client name, email, and phone/WhatsApp are required.' },
      { status: 400 }
    )
  }

  if (!preferredDate || !venue) {
    return NextResponse.json(
      { error: 'Preferred date and venue are required.' },
      { status: 400 }
    )
  }

  const bookingRef = generateBookingRef()
  const draftId = (body.draftId ?? bookingRef).replace(/[^a-zA-Z0-9_-]/g, '')
  let slipPath: string | null = null
  let slipUrl: string | null = null

  try {
    const supabase = createAdminClient()

    // Upload advance payment slip to Supabase Storage if provided
    if (body.slipDataUrl && body.slipDataUrl.includes(',')) {
      const base64Data = body.slipDataUrl.split(',')[1]
      const buffer = Buffer.from(base64Data, 'base64')
      const safeName = (body.slipFileName || 'slip.png').replace(/[^a-zA-Z0-9._-]/g, '_')
      const objectPath = `${draftId}/${Date.now()}-${safeName}`

      const { error: uploadError } = await supabase.storage
        .from('booking-slips')
        .upload(objectPath, buffer, {
          contentType: body.slipMimeType || 'application/octet-stream',
          upsert: true,
        })

      if (!uploadError) {
        slipPath = objectPath
        const { data: publicData } = supabase.storage
          .from('booking-slips')
          .getPublicUrl(objectPath)
        slipUrl = publicData?.publicUrl ?? null
      }
    }

    // Insert into Supabase booking_requests
    const { error: insertError } = await supabase.from('booking_requests').insert({
      booking_ref: bookingRef,
      service,
      format,
      university: body.university?.trim() || null,
      preferred_date: preferredDate,
      preferred_time: body.preferredTime?.trim() || '09:00',
      venue,
      details: body.details?.trim() || null,
      client_name: clientName,
      client_email: clientEmail,
      client_phone: clientPhone,
      notes: body.notes?.trim() || null,
      deposit_ref: body.depositRef?.trim() || null,
      slip_path: slipPath,
      slip_url: slipUrl,
      status: 'pending_review',
    })

    if (insertError) {
      console.error('Supabase insert error:', insertError.message)
      return NextResponse.json(
        {
          bookingRef,
          slipPath,
          slipUrl,
          stored: false,
          warning: 'Inquiry recorded with fallback confirmation. Database sync pending.',
        },
        { status: 201 }
      )
    }

    // Send Resend confirmation + studio notification (non-blocking)
    const studioEmail = process.env.STUDIO_NOTIFICATION_EMAIL
    const summaryHtml = `
      <div style="font-family:Inter,Arial,sans-serif;color:#141416;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E0DDD5;border-radius:12px;">
        <p style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#D4AF37;font-weight:700;margin:0 0 8px;">Booking Reference: ${bookingRef}</p>
        <h2 style="margin:0 0 12px;">Thank you, ${clientName}</h2>
        <p style="margin:0 0 16px;color:#5E5E68;">Your photography request has been received and is currently <strong>pending review</strong>. Charitha will reply with a custom quotation within 24 hours.</p>
        <ul style="padding-left:18px;line-height:1.7;">
          <li><strong>Service:</strong> ${service} (${format})</li>
          <li><strong>Date &amp; Time:</strong> ${preferredDate} at ${body.preferredTime || '09:00'} (IST +05:30)</li>
          <li><strong>Venue:</strong> ${venue}</li>
          ${body.university ? `<li><strong>University:</strong> ${body.university}</li>` : ''}
          ${body.depositRef ? `<li><strong>Deposit Reference:</strong> ${body.depositRef}</li>` : ''}
        </ul>
      </div>
    `

    await sendResendEmail({
      to: clientEmail,
      subject: `Booking Request Received — ${bookingRef} | Charitha Dissanayaka Photography`,
      html: summaryHtml,
    })

    if (studioEmail) {
      await sendResendEmail({
        to: studioEmail,
        subject: `New Shoot Request ${bookingRef}: ${clientName} (${service})`,
        html: `${summaryHtml}<p style="margin-top:16px;font-size:13px;">Phone/WhatsApp: ${clientPhone}</p>`,
      })
    }

    return NextResponse.json(
      { bookingRef, slipPath, slipUrl, stored: true, status: 'pending_review' },
      { status: 201 }
    )
  } catch (err) {
    console.error('Booking submission error:', err)
    return NextResponse.json(
      { error: 'Unable to submit booking request right now. Please try again.' },
      { status: 500 }
    )
  }
}
