import { NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

interface TestEmailRequest {
  to?: string
  trigger?: string
  subject?: string
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const resendKey = (process.env.RESEND_API_KEY ?? '')
      .trim()
      .replace(/^["']|["']$/g, '')
    if (!resendKey) {
      return NextResponse.json(
        { error: 'RESEND_API_KEY is not configured.' },
        { status: 500 }
      )
    }

    const body = (await req.json().catch(() => ({}))) as TestEmailRequest
    const trigger = (body.trigger ?? 'test').trim() || 'test'

    const admin = createAdminClient()
    const { data: settingsRow } = await admin
      .from('studio_settings')
      .select(
        'email_from_name, email_from_address, email_reply_to, email_triggers'
      )
      .eq('id', 1)
      .maybeSingle()

    const row = (settingsRow ?? {}) as Record<string, unknown>
    const triggers = (
      row.email_triggers && typeof row.email_triggers === 'object'
        ? row.email_triggers
        : {}
    ) as Record<string, boolean>

    if (trigger !== 'test' && triggers[trigger] === false) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: `Email trigger "${trigger}" is disabled in studio_settings.`,
      })
    }

    const recipient =
      (body.to ?? '').trim() ||
      (process.env.ADMIN_NOTIFICATION_EMAIL ?? '').trim()

    if (!recipient) {
      return NextResponse.json(
        { error: 'No recipient provided and ADMIN_NOTIFICATION_EMAIL is unset.' },
        { status: 400 }
      )
    }

    const fromName =
      typeof row.email_from_name === 'string' && row.email_from_name.trim()
        ? row.email_from_name.trim()
        : 'Charitha Dissanayaka Photography'
    const fromAddress =
      typeof row.email_from_address === 'string' &&
      row.email_from_address.trim()
        ? row.email_from_address.trim()
        : 'onboarding@resend.dev'
    const replyTo =
      typeof row.email_reply_to === 'string' && row.email_reply_to.trim()
        ? row.email_reply_to.trim()
        : undefined

    const subject =
      (body.subject ?? '').trim() ||
      'Charitha Dissanayaka Photography — Test Email'

    const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#141416;color:#EAE6DF;font-family:Inter,Arial,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background-color:#1C1C21;border:1px solid #2A2A32;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #2A2A32;">
        <p style="margin:0;font-size:11px;font-weight:600;letter-spacing:0.2em;text-transform:uppercase;color:#D4AF37;">
          ${fromName}
        </p>
        <h1 style="margin:8px 0 0;font-size:20px;font-weight:600;color:#EAE6DF;">
          Email Delivery Verified
        </h1>
      </div>
      <div style="padding:24px 28px;font-size:14px;line-height:1.6;color:#C8C4BC;">
        <p style="margin:0 0 12px;">
          This is a live test notification sent via <strong style="color:#EAE6DF;">Resend</strong> using your studio settings (<code style="color:#E5B94C;">id = 1</code>).
        </p>
        <p style="margin:0;font-size:12px;color:#9E9EA8;">
          Trigger: <strong style="color:#EAE6DF;">${trigger}</strong> &bull; Recipient: <strong style="color:#EAE6DF;">${recipient}</strong>
        </p>
      </div>
    </div>
  </body>
</html>`.trim()

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `"${fromName.replace(/"/g, '')}" <${fromAddress}>`,
        to: [recipient],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject,
        html,
      }),
    })

    const resendPayload = (await resendRes.json().catch(() => ({}))) as {
      id?: string
      name?: string
      message?: string
      statusCode?: number
    }
    if (!resendRes.ok) {
      console.error('Resend test-email failed:', {
        statusCode: resendRes.status,
        name: resendPayload.name,
        message: resendPayload.message,
        from: `${fromName} <${fromAddress}>`,
        to: recipient,
      })
      return NextResponse.json(
        {
          error: `Resend rejected (${resendRes.status}${
            resendPayload.name ? ` ${resendPayload.name}` : ''
          }): ${resendPayload.message || 'Unknown error'} [from=${fromAddress}, to=${recipient}]`,
          statusCode: resendRes.status,
          details: resendPayload,
          from: `${fromName} <${fromAddress}>`,
          to: recipient,
        },
        { status: resendRes.status }
      )
    }

    await admin.from('settings_audit_log').insert({
      section: 'email',
      summary: `Sent "${trigger}" email to ${recipient}`,
      changed_by: user.email ?? user.id,
    })

    return NextResponse.json({
      ok: true,
      id: (resendPayload as { id?: string }).id ?? null,
      to: recipient,
      trigger,
    })
  } catch (err) {
    console.error('Test email route error:', err)
    return NextResponse.json(
      { error: 'Unexpected error while sending test email.' },
      { status: 500 }
    )
  }
}
