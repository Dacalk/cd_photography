import { createClient } from '@supabase/supabase-js'

export type MarqueeMode = 'ltr' | 'rtl' | 'typewriter'

export interface PublicSessionPackage {
  id: string
  slug: string
  name: string
  subtitle: string | null
  category: string
  description: string | null
  index_badge: string | null
  corner_badge: string | null
  cover_image_url: string | null
  modal_section_label: string
  modal_delivery_tag: string
  modal_helper_text: string
  scope_options: string[]
  location_label: string
  location_region_tag: string
  location_placeholder: string
  quick_pick_locations: string[]
  quotation_label: string
  quotation_subtext: string
  cta_label: string
  price_lkr: number | null
  show_price: boolean
  unlimited_edited_photos: boolean
  features: string[]
  is_active: boolean
  sort_order: number
}

export interface PublicStudioConfig {
  id: number
  studio_name: string
  studio_phone: string
  studio_email: string
  instagram_url: string
  facebook_url: string
  marquee_enabled: boolean
  marquee_mode: MarqueeMode
  marquee_phrases: string[]
  meta_last_synced_at: string | null
  meta_sync_status: string | null
  packages: PublicSessionPackage[]
}

const DEFAULT_CONFIG: PublicStudioConfig = {
  id: 1,
  studio_name: 'Charitha Dissanayaka Photography',
  studio_phone: '',
  studio_email: 'charithadissanayaka5290@gmail.com',
  instagram_url: '',
  facebook_url: '',
  marquee_enabled: true,
  marquee_mode: 'ltr',
  marquee_phrases: [
    'Graduation Sessions',
    'Editorial Portraits',
    'Events & Functions',
    'Birthday Celebrations',
  ],
  meta_last_synced_at: null,
  meta_sync_status: null,
  packages: [],
}

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

export async function getPublicStudioConfig(): Promise<PublicStudioConfig> {
  const supabase = getPublicClient()
  if (!supabase) return DEFAULT_CONFIG

  try {
    const [{ data: settingsRow }, { data: packageRows }] = await Promise.all([
      supabase
        .from('studio_settings')
        .select(
          'id, studio_name, studio_phone, studio_email, instagram_url, facebook_url, marquee_enabled, marquee_mode, marquee_phrases, meta_last_synced_at, meta_sync_status'
        )
        .eq('id', 1)
        .maybeSingle(),
      supabase
        .from('session_packages')
        .select(
          'id, slug, title, subtitle, description, category, tier_label, index_badge, corner_badge, cover_image_url, modal_section_label, modal_delivery_tag, modal_helper_text, scope_options, location_label, location_region_tag, location_placeholder, quick_pick_locations, deliverables, quotation_label, quotation_subtext, cta_label, price_lkr, show_price, unlimited_edited_photos, is_active, sort_order'
        )
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ])

    const row = (settingsRow ?? {}) as Record<string, unknown>
    const rawMode = String(row.marquee_mode ?? 'ltr')
    const marqueeMode: MarqueeMode =
      rawMode === 'rtl' || rawMode === 'typewriter' ? rawMode : 'ltr'

    const marqueePhrases = Array.isArray(row.marquee_phrases)
      ? row.marquee_phrases
          .map((p) => String(p ?? '').trim())
          .filter(Boolean)
      : DEFAULT_CONFIG.marquee_phrases

    const packages: PublicSessionPackage[] = (packageRows ?? []).map((p) => {
      const pkg = p as Record<string, unknown>
      return {
        id: String(pkg.id ?? ''),
        slug: String(pkg.slug ?? ''),
        name: String(pkg.title ?? ''),
        subtitle: typeof pkg.subtitle === 'string' ? pkg.subtitle : null,
        category: String(pkg.category ?? 'graduation'),
        description:
          typeof pkg.description === 'string'
            ? pkg.description
            : typeof pkg.tier_label === 'string'
              ? pkg.tier_label
              : null,
        index_badge:
          typeof pkg.index_badge === 'string' ? pkg.index_badge : null,
        corner_badge:
          typeof pkg.corner_badge === 'string' ? pkg.corner_badge : null,
        cover_image_url:
          typeof pkg.cover_image_url === 'string' ? pkg.cover_image_url : null,
        modal_section_label:
          typeof pkg.modal_section_label === 'string'
            ? pkg.modal_section_label
            : '01. PACKAGE FORMAT',
        modal_delivery_tag:
          typeof pkg.modal_delivery_tag === 'string'
            ? pkg.modal_delivery_tag
            : 'Full Coverage • Digital Delivery',
        modal_helper_text:
          typeof pkg.modal_helper_text === 'string'
            ? pkg.modal_helper_text
            : "Dial in your format & location right here—we'll tailor the quote to match.",
        scope_options: Array.isArray(pkg.scope_options)
          ? pkg.scope_options.map((s) => String(s ?? '').trim()).filter(Boolean)
          : [],
        location_label:
          typeof pkg.location_label === 'string'
            ? pkg.location_label
            : '02. SHOOT LOCATION',
        location_region_tag:
          typeof pkg.location_region_tag === 'string'
            ? pkg.location_region_tag
            : 'Anywhere in Sri Lanka • +05:30',
        location_placeholder:
          typeof pkg.location_placeholder === 'string'
            ? pkg.location_placeholder
            : 'Type any venue, campus, or city in Sri Lanka...',
        quick_pick_locations: Array.isArray(pkg.quick_pick_locations)
          ? pkg.quick_pick_locations
              .map((s) => String(s ?? '').trim())
              .filter(Boolean)
          : ['BMICH', 'NSBM', 'Galle Face', 'Kandy', 'Ella'],
        quotation_label:
          typeof pkg.quotation_label === 'string'
            ? pkg.quotation_label
            : 'Custom Quote',
        quotation_subtext:
          typeof pkg.quotation_subtext === 'string'
            ? pkg.quotation_subtext
            : 'Continue to pre-fill your booking request',
        cta_label:
          typeof pkg.cta_label === 'string' ? pkg.cta_label : 'Request a Shoot',
        price_lkr:
          typeof pkg.price_lkr === 'number'
            ? pkg.price_lkr
            : pkg.price_lkr != null && !Number.isNaN(Number(pkg.price_lkr))
              ? Number(pkg.price_lkr)
              : null,
        show_price: Boolean(pkg.show_price),
        unlimited_edited_photos: Boolean(pkg.unlimited_edited_photos),
        features: Array.isArray(pkg.deliverables)
          ? pkg.deliverables.map((f) => String(f ?? '').trim()).filter(Boolean)
          : [],
        is_active: Boolean(pkg.is_active),
        sort_order: Number(pkg.sort_order ?? 0),
      }
    })

    return {
      id: 1,
      studio_name:
        typeof row.studio_name === 'string' && row.studio_name.trim()
          ? row.studio_name.trim()
          : DEFAULT_CONFIG.studio_name,
      studio_phone:
        typeof row.studio_phone === 'string' ? row.studio_phone : '',
      studio_email:
        typeof row.studio_email === 'string' && row.studio_email.trim()
          ? row.studio_email.trim()
          : DEFAULT_CONFIG.studio_email,
      instagram_url:
        typeof row.instagram_url === 'string' ? row.instagram_url : '',
      facebook_url:
        typeof row.facebook_url === 'string' ? row.facebook_url : '',
      marquee_enabled:
        typeof row.marquee_enabled === 'boolean'
          ? row.marquee_enabled
          : DEFAULT_CONFIG.marquee_enabled,
      marquee_mode: marqueeMode,
      marquee_phrases:
        marqueePhrases.length > 0
          ? marqueePhrases
          : DEFAULT_CONFIG.marquee_phrases,
      meta_last_synced_at:
        typeof row.meta_last_synced_at === 'string'
          ? row.meta_last_synced_at
          : null,
      meta_sync_status:
        typeof row.meta_sync_status === 'string' ? row.meta_sync_status : null,
      packages,
    }
  } catch (err) {
    console.error('Error loading public studio config:', err)
    return DEFAULT_CONFIG
  }
}

export function formatPackagePrice(pkg: PublicSessionPackage): string {
  if (!pkg.show_price || pkg.price_lkr == null) {
    return 'Custom quote on request'
  }
  return `LKR ${pkg.price_lkr.toLocaleString('en-LK')}`
}
