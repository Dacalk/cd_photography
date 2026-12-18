'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export type SocialMetricActionResult =
  | { success: true; message: string }
  | { success: false; error: string }

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

function parseNonNegInt(raw: FormDataEntryValue | null): number {
  if (typeof raw !== 'string' || !raw.trim()) return 0
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export async function upsertSocialMetric(
  formData: FormData
): Promise<SocialMetricActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const platformRaw = formData.get('platform')
  const platform =
    typeof platformRaw === 'string' ? platformRaw.trim().toLowerCase() : ''
  const metricDateRaw = formData.get('metric_date')
  const metricDate =
    typeof metricDateRaw === 'string' ? metricDateRaw.trim() : ''

  if (platform !== 'facebook' && platform !== 'instagram') {
    return {
      success: false,
      error: 'Platform must be either Facebook or Instagram.',
    }
  }
  if (!metricDate) {
    return { success: false, error: 'Please select a metric date.' }
  }

  const reach = parseNonNegInt(formData.get('reach'))
  const impressions = parseNonNegInt(formData.get('impressions'))
  const engagements = parseNonNegInt(formData.get('engagements'))
  const followers = parseNonNegInt(formData.get('followers'))
  const profileVisits = parseNonNegInt(formData.get('profile_visits'))

  const admin = createAdminClient()
  const { error } = await admin.from('social_metrics').upsert(
    {
      platform,
      metric_date: metricDate,
      reach,
      impressions,
      engagements,
      followers,
      profile_visits: profileVisits,
    },
    { onConflict: 'platform,metric_date' }
  )

  if (error) {
    console.error('Upsert social_metrics error:', error)
    return {
      success: false,
      error: `Could not save social metric: ${error.message}`,
    }
  }

  revalidatePath('/admin')
  return {
    success: true,
    message: `Saved ${platform} stats for ${metricDate}.`,
  }
}

export async function deleteSocialMetric(
  id: string
): Promise<SocialMetricActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid metric ID.' }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('social_metrics').delete().eq('id', id)

  if (error) {
    console.error('Delete social_metrics error:', error)
    return {
      success: false,
      error: `Could not delete entry: ${error.message}`,
    }
  }

  revalidatePath('/admin')
  return { success: true, message: 'Entry deleted.' }
}

export type SyncMetaResult =
  | { ok: true; syncedDays: number }
  | { ok: false; error: string }

interface MetaInsightValue {
  value?: number
  end_time?: string
}

interface MetaInsightMetric {
  name?: string
  values?: MetaInsightValue[]
}

interface SocialMetricRow {
  platform: 'facebook' | 'instagram'
  metric_date: string
  reach: number
  impressions: number
  engagements: number
  followers: number
  profile_visits: number
}

async function fetchInsightMetric(params: {
  base: string
  objectId: string
  metric: string
  sinceUnix: number
  untilUnix: number
  accessToken: string
  label: string
  warnings: string[]
}): Promise<MetaInsightValue[]> {
  const {
    base,
    objectId,
    metric,
    sinceUnix,
    untilUnix,
    accessToken,
    label,
    warnings,
  } = params

  const url =
    `${base}/${encodeURIComponent(objectId)}/insights` +
    `?metric=${encodeURIComponent(metric)}` +
    `&period=day&since=${sinceUnix}&until=${untilUnix}` +
    `&access_token=${encodeURIComponent(accessToken)}`

  try {
    const res = await fetch(url, { cache: 'no-store' })
    const json = (await res.json()) as {
      data?: MetaInsightMetric[]
      error?: { message?: string; code?: number }
    }

    if (!res.ok || json.error) {
      const msg = json.error?.message ?? `HTTP ${res.status}`
      warnings.push(`${label} (${metric}): ${msg}`)
      return []
    }

    const first = json.data?.[0]
    return Array.isArray(first?.values) ? first.values : []
  } catch (err) {
    warnings.push(
      `${label} (${metric}): ${err instanceof Error ? err.message : 'fetch failed'}`
    )
    return []
  }
}

async function fetchProfileFollowers(params: {
  base: string
  objectId: string
  fields: string
  accessToken: string
  label: string
  warnings: string[]
}): Promise<number> {
  const { base, objectId, fields, accessToken, label, warnings } = params
  const url =
    `${base}/${encodeURIComponent(objectId)}` +
    `?fields=${encodeURIComponent(fields)}` +
    `&access_token=${encodeURIComponent(accessToken)}`

  try {
    const res = await fetch(url, { cache: 'no-store' })
    const json = (await res.json()) as {
      followers_count?: number
      fan_count?: number
      error?: { message?: string }
    }

    if (!res.ok || json.error) {
      warnings.push(
        `${label} followers: ${json.error?.message ?? `HTTP ${res.status}`}`
      )
      return 0
    }

    return Number(json.followers_count ?? json.fan_count ?? 0)
  } catch {
    return 0
  }
}

export async function syncMetaSocialMetrics(
  days = 30
): Promise<SyncMetaResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { ok: false, error: 'Unauthorized. Please sign in again.' }
  }

  const pageId = process.env.META_PAGE_ID?.trim()
  const igUserId = process.env.META_IG_USER_ID?.trim()
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN?.trim()

  if (!pageId || !igUserId || !accessToken) {
    return {
      ok: false,
      error:
        'Missing META_PAGE_ID, META_IG_USER_ID, or META_PAGE_ACCESS_TOKEN in .env.local',
    }
  }

  const clampedDays = Math.min(30, Math.max(1, Math.round(days)))
  const untilDate = new Date()
  const sinceDate = new Date(untilDate.getTime() - clampedDays * 86400000)
  const sinceUnix = Math.floor(sinceDate.getTime() / 1000)
  const untilUnix = Math.floor(untilDate.getTime() / 1000)

  const base = 'https://graph.facebook.com/v21.0'
  const warnings: string[] = []

  try {
    const [
      fbFollowers,
      igFollowers,
      fbReachNew,
      fbReachLegacy,
      fbViewsNew,
      fbViewsLegacy,
      fbEngagements,
      fbPageViews,
      igReach,
      igViews,
      igImpressionsLegacy,
      igProfileViews,
    ] = await Promise.all([
      fetchProfileFollowers({
        base,
        objectId: pageId,
        fields: 'followers_count,fan_count',
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchProfileFollowers({
        base,
        objectId: igUserId,
        fields: 'followers_count',
        accessToken,
        label: 'IG',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: pageId,
        metric: 'page_total_media_view_unique',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: pageId,
        metric: 'page_impressions_unique',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: pageId,
        metric: 'page_media_view',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: pageId,
        metric: 'page_impressions',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: pageId,
        metric: 'page_post_engagements',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: pageId,
        metric: 'page_views_total',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'FB',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: igUserId,
        metric: 'reach',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'IG',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: igUserId,
        metric: 'views',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'IG',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: igUserId,
        metric: 'impressions',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'IG',
        warnings,
      }),
      fetchInsightMetric({
        base,
        objectId: igUserId,
        metric: 'profile_views',
        sinceUnix,
        untilUnix,
        accessToken,
        label: 'IG',
        warnings,
      }),
    ])

    const upsertMap = new Map<string, SocialMetricRow>()

    const ensureRow = (
      platform: 'facebook' | 'instagram',
      dateStr: string
    ): SocialMetricRow => {
      const key = `${platform}:${dateStr}`
      let row = upsertMap.get(key)
      if (!row) {
        row = {
          platform,
          metric_date: dateStr,
          reach: 0,
          impressions: 0,
          engagements: 0,
          followers: platform === 'facebook' ? fbFollowers : igFollowers,
          profile_visits: 0,
        }
        upsertMap.set(key, row)
      }
      return row
    }

    const applySeries = (
      platform: 'facebook' | 'instagram',
      values: MetaInsightValue[],
      field: 'reach' | 'impressions' | 'engagements' | 'profile_visits',
      overwriteIfNonZero = false
    ) => {
      for (const v of values) {
        const dateStr = v.end_time ? v.end_time.slice(0, 10) : ''
        if (!dateStr) continue
        const row = ensureRow(platform, dateStr)
        const num = Number(v.value ?? 0)
        if (overwriteIfNonZero || row[field] === 0) {
          row[field] = num
        }
      }
    }

    // Facebook Page mapping (prefer newer metrics, fall back to legacy if supported)
    applySeries('facebook', fbReachLegacy, 'reach')
    applySeries('facebook', fbReachNew, 'reach', true)
    applySeries('facebook', fbViewsLegacy, 'impressions')
    applySeries('facebook', fbViewsNew, 'impressions', true)
    applySeries('facebook', fbEngagements, 'engagements', true)
    applySeries('facebook', fbPageViews, 'profile_visits', true)

    // Instagram Business mapping
    applySeries('instagram', igReach, 'reach', true)
    applySeries('instagram', igImpressionsLegacy, 'impressions')
    applySeries('instagram', igViews, 'impressions', true)
    applySeries('instagram', igProfileViews, 'profile_visits', true)

    const rows = Array.from(upsertMap.values())

    if (rows.length === 0) {
      const detail = warnings[0] ?? 'No insight rows returned by Meta.'
      return {
        ok: false,
        error: `Meta API returned no daily insights (${detail}).`,
      }
    }

    const admin = createAdminClient()
    const { error: upsertError } = await admin
      .from('social_metrics')
      .upsert(rows, { onConflict: 'platform,metric_date' })

    if (upsertError) {
      return {
        ok: false,
        error: `Database error: ${upsertError.message}`,
      }
    }

    if (warnings.length > 0) {
      console.warn('Meta sync skipped unsupported metrics:', warnings)
    }

    const uniqueDates = new Set(rows.map((r) => r.metric_date))
    revalidatePath('/admin')
    return { ok: true, syncedDays: uniqueDates.size }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to sync Meta Graph API metrics.',
    }
  }
}
