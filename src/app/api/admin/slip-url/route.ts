import { NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase/server'

function extractRelativeSlipPath(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  // Handle legacy full public URLs (e.g. https://.../storage/v1/object/public/payment-slips/foo/bar.jpg)
  const paymentSlipsMarker = '/payment-slips/'
  const paymentIdx = trimmed.indexOf(paymentSlipsMarker)
  if (paymentIdx !== -1) {
    return trimmed
      .slice(paymentIdx + paymentSlipsMarker.length)
      .split('?')[0]
      .replace(/^\/+/, '')
  }

  return trimmed.replace(/^\/+/, '').replace(/^payment-slips\//, '')
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      )
    }

    const body = (await req.json().catch(() => null)) as {
      slipPath?: string
    } | null
    const rawSlipPath = typeof body?.slipPath === 'string' ? body.slipPath : ''
    const slipPath = extractRelativeSlipPath(rawSlipPath)

    if (!slipPath) {
      return NextResponse.json(
        { error: 'Missing slipPath.' },
        { status: 400 }
      )
    }

    const { data, error } = await supabase.storage
      .from('payment-slips')
      .createSignedUrl(slipPath, 60)

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: error?.message ?? 'Could not create signed slip URL.' },
        { status: 404 }
      )
    }

    return NextResponse.json({ previewUrl: data.signedUrl })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate slip preview URL.',
      },
      { status: 500 }
    )
  }
}
