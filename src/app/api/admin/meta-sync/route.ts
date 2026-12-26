import { NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

const GRAPH_VERSION = 'v21.0'

export async function POST() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = process.env.META_PAGE_ACCESS_TOKEN
    const pageId = process.env.META_PAGE_ID
    const igUserId = process.env.META_IG_USER_ID

    if (!token || (!pageId && !igUserId)) {
      return NextResponse.json(
        {
          error:
            'Missing META_PAGE_ACCESS_TOKEN or META_PAGE_ID / META_IG_USER_ID.',
        },
        { status: 500 }
      )
    }

    const warnings: string[] = []
    let fbMetrics: Record<string, unknown> | null = null
    let igMetrics: Record<string, unknown> | null = null

    if (pageId) {
      const fbUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/${pageId}`)
      fbUrl.searchParams.set('fields', 'id,name,followers_count,fan_count')
      fbUrl.searchParams.set('access_token', token)

      const fbRes = await fetch(fbUrl.toString(), { cache: 'no-store' })
      if (fbRes.ok) {
        fbMetrics = (await fbRes.json()) as Record<string, unknown>
      } else {
        const body = await fbRes.text()
        warnings.push(`Facebook Page sync failed (${fbRes.status}): ${body}`)
      }
    }

    if (igUserId) {
      const igUrl = new URL(
        `https://graph.facebook.com/${GRAPH_VERSION}/${igUserId}`
      )
      igUrl.searchParams.set(
        'fields',
        'id,username,followers_count,media_count'
      )
      igUrl.searchParams.set('access_token', token)

      const igRes = await fetch(igUrl.toString(), { cache: 'no-store' })
      if (igRes.ok) {
        igMetrics = (await igRes.json()) as Record<string, unknown>
      } else {
        const body = await igRes.text()
        warnings.push(`Instagram sync failed (${igRes.status}): ${body}`)
      }
    }

    const syncedAt = new Date().toISOString()
    const status =
      warnings.length === 0
        ? 'connected'
        : fbMetrics || igMetrics
          ? 'partial'
          : 'error'

    const admin = createAdminClient()

    await admin
      .from('studio_settings')
      .update({
        meta_last_synced_at: syncedAt,
        meta_sync_status: status,
      })
      .eq('id', 1)

    const summary = `Meta Graph sync (${status})${
      warnings.length > 0 ? `: ${warnings.join(' | ')}` : ''
    }`

    await admin.from('settings_audit_log').insert({
      section: 'meta_sync',
      summary,
      changed_by: user.email ?? user.id,
    })

    return NextResponse.json({
      ok: status !== 'error',
      status,
      syncedAt,
      facebook: fbMetrics,
      instagram: igMetrics,
      warnings,
    })
  } catch (err) {
    console.error('Meta sync route error:', err)
    return NextResponse.json(
      { error: 'Unexpected error during Meta Graph sync.' },
      { status: 500 }
    )
  }
}
