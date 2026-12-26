import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import { resolveGalleryImageUrl } from '@/app/lib/gallery'
import {
  canAccessSection,
  getFirstAllowedRoute,
  isOwnerUser,
} from '@/lib/admin-rbac'
import PageLoader from '../../components/PageLoader'
import { STUDIO_DEFAULTS } from '@/lib/studio-defaults'
import SettingsShell, {
  type PackageRow,
  type SettingsInitialData,
} from './SettingsShell'

export const dynamic = 'force-dynamic'

async function SettingsContent() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  if (!canAccessSection(user, 'settings')) {
    redirect(getFirstAllowedRoute(user))
  }

  const isOwner = isOwnerUser(user)

  const admin = createAdminClient()
  const [
    { data: settingsRow },
    { data: pkgRows, error: pkgError },
    { data: galleryPhotoRows },
  ] = await Promise.all([
    admin.from('studio_settings').select('*').eq('id', 1).maybeSingle(),
    admin
      .from('session_packages')
      .select(
        'id, slug, title, subtitle, description, category, tier_label, index_badge, corner_badge, cover_image_url, modal_section_label, modal_delivery_tag, modal_helper_text, scope_options, location_label, location_region_tag, location_placeholder, quick_pick_locations, deliverables, quotation_label, quotation_subtext, cta_label, price_lkr, show_price, unlimited_edited_photos, is_active, sort_order'
      )
      .order('sort_order', { ascending: true }),
    admin
      .from('gallery_photos')
      .select('id, title, image_url, storage_path')
      .order('is_cover', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(80),
  ])

  const galleryPhotos = (galleryPhotoRows ?? [])
    .map((p) => {
      const url = resolveGalleryImageUrl(
        supabase,
        p.image_url,
        p.storage_path
      )
      if (!url) return null
      return {
        id: String(p.id),
        title: String(p.title ?? 'Gallery photo'),
        url,
      }
    })
    .filter((item): item is { id: string; title: string; url: string } => item !== null)

  if (pkgError) {
    console.error('Error fetching session_packages:', pkgError.message)
  }

  const row = (settingsRow ?? {}) as Record<string, unknown>

  const rawSocialLinks = Array.isArray(row.social_links)
    ? (row.social_links as { id?: string; label?: string; url?: string }[])
        .filter((item) => item && typeof item.url === 'string' && item.url.trim())
        .map((item, idx) => ({
          id: item.id || `social-${idx}`,
          label: item.label || 'Social',
          url: item.url || '',
        }))
    : []

  const sectionVis = (
    row.section_visibility && typeof row.section_visibility === 'object'
      ? row.section_visibility
      : {}
  ) as Record<string, boolean>

  const rawMode = String(row.marquee_mode ?? 'ltr')
  const marqueeMode: 'ltr' | 'rtl' | 'typewriter' =
    rawMode === 'rtl' || rawMode === 'typewriter' ? rawMode : 'ltr'

  const rawSpeed = String(row.ticker_speed ?? 'normal')
  const tickerSpeed: 'slow' | 'normal' | 'fast' =
    rawSpeed === 'slow' || rawSpeed === 'fast' ? rawSpeed : 'normal'

  const initialData: SettingsInitialData = {
    bank_name: typeof row.bank_name === 'string' ? row.bank_name : '',
    account_name: typeof row.account_name === 'string' ? row.account_name : '',
    account_number:
      typeof row.account_number === 'string' ? row.account_number : '',
    branch_name: typeof row.branch_name === 'string' ? row.branch_name : '',
    payment_instructions:
      typeof row.payment_instructions === 'string'
        ? row.payment_instructions
        : '',
    contact_phone: typeof row.studio_phone === 'string' ? row.studio_phone : '',
    contact_email:
      typeof row.studio_email === 'string' && row.studio_email
        ? row.studio_email
        : 'charithadissanayaka5290@gmail.com',
    contact_address:
      typeof row.contact_address === 'string' ? row.contact_address : '',
    google_maps_url:
      typeof row.google_maps_url === 'string' ? row.google_maps_url : '',
    social_links: rawSocialLinks,
    hero_eyebrow:
      typeof row.hero_eyebrow === 'string' && row.hero_eyebrow.trim()
        ? row.hero_eyebrow
        : STUDIO_DEFAULTS.hero_eyebrow,
    hero_headline:
      typeof row.hero_headline === 'string' && row.hero_headline.trim()
        ? row.hero_headline
        : STUDIO_DEFAULTS.hero_headline,
    hero_subtitle:
      typeof row.hero_subtitle === 'string' && row.hero_subtitle.trim()
        ? row.hero_subtitle
        : STUDIO_DEFAULTS.hero_subtitle,
    hero_primary_cta:
      typeof row.hero_primary_cta === 'string' && row.hero_primary_cta.trim()
        ? row.hero_primary_cta
        : STUDIO_DEFAULTS.hero_primary_cta,
    hero_secondary_cta:
      typeof row.hero_secondary_cta === 'string' &&
      row.hero_secondary_cta.trim()
        ? row.hero_secondary_cta
        : STUDIO_DEFAULTS.hero_secondary_cta,
    about_heading:
      typeof row.about_heading === 'string' && row.about_heading.trim()
        ? row.about_heading
        : STUDIO_DEFAULTS.about_heading,
    about_bio:
      typeof row.about_bio === 'string' && row.about_bio.trim()
        ? row.about_bio
        : STUDIO_DEFAULTS.about_bio,
    portfolio_heading:
      typeof row.portfolio_heading === 'string' && row.portfolio_heading.trim()
        ? row.portfolio_heading
        : STUDIO_DEFAULTS.portfolio_heading,
    closing_cta_headline:
      typeof row.closing_cta_headline === 'string' &&
      row.closing_cta_headline.trim()
        ? row.closing_cta_headline
        : STUDIO_DEFAULTS.closing_cta_headline,
    section_visibility: {
      announcement_bar: sectionVis.announcement_bar !== false,
      client_reviews: sectionVis.client_reviews !== false,
      pay_balance_button: sectionVis.pay_balance_button !== false,
      stats_ticker: sectionVis.stats_ticker !== false,
    },
    marquee_enabled:
      typeof row.marquee_enabled === 'boolean' ? row.marquee_enabled : true,
    marquee_mode: marqueeMode,
    marquee_phrases:
      Array.isArray(row.marquee_phrases) && row.marquee_phrases.length > 0
        ? row.marquee_phrases.map((p) => String(p ?? '').trim()).filter(Boolean)
        : [...STUDIO_DEFAULTS.marquee_phrases],
    ticker_speed: tickerSpeed,
    ticker_items:
      Array.isArray(row.ticker_items) && row.ticker_items.length > 0
        ? row.ticker_items.map((p) => String(p ?? '').trim()).filter(Boolean)
        : [...STUDIO_DEFAULTS.ticker_items],
    email_from_name:
      typeof row.email_from_name === 'string' && row.email_from_name.trim()
        ? row.email_from_name
        : STUDIO_DEFAULTS.studio_name,
    email_from_address:
      typeof row.email_from_address === 'string' && row.email_from_address.trim()
        ? row.email_from_address
        : 'onboarding@resend.dev',
    email_reply_to:
      typeof row.email_reply_to === 'string' ? row.email_reply_to : '',
    email_triggers:
      row.email_triggers && typeof row.email_triggers === 'object'
        ? (row.email_triggers as Record<string, boolean>)
        : {},
    email_templates: {
      ...STUDIO_DEFAULTS.email_templates,
      ...(row.email_templates && typeof row.email_templates === 'object'
        ? (row.email_templates as Record<
            string,
            { subject: string; body: string }
          >)
        : {}),
    },
    invoice_prefix:
      typeof row.invoice_prefix === 'string' && row.invoice_prefix.trim()
        ? row.invoice_prefix
        : 'CDP-INV',
    quotation_prefix:
      typeof row.quotation_prefix === 'string' && row.quotation_prefix.trim()
        ? row.quotation_prefix
        : 'CDP-QT',
    quotation_validity_days: Number(row.quotation_validity_days ?? 14),
    a5_footer_notes:
      typeof row.a5_footer_notes === 'string' && row.a5_footer_notes.trim()
        ? row.a5_footer_notes
        : STUDIO_DEFAULTS.a5_footer_notes,
    studio_logo_url:
      typeof row.studio_logo_url === 'string' ? row.studio_logo_url : '',
    site_title:
      typeof row.site_title === 'string' && row.site_title.trim()
        ? row.site_title
        : STUDIO_DEFAULTS.site_title,
    meta_description:
      typeof row.meta_description === 'string' && row.meta_description.trim()
        ? row.meta_description
        : STUDIO_DEFAULTS.meta_description,
    ga_id: typeof row.ga_id === 'string' ? row.ga_id : '',
    meta_pixel_id:
      typeof row.meta_pixel_id === 'string' ? row.meta_pixel_id : '',
    og_image_url:
      typeof row.og_image_url === 'string' ? row.og_image_url : '',
    maintenance_mode: Boolean(row.maintenance_mode),
    meta_last_synced_at:
      typeof row.meta_last_synced_at === 'string'
        ? row.meta_last_synced_at
        : null,
    meta_sync_status:
      typeof row.meta_sync_status === 'string' ? row.meta_sync_status : null,
    display_name:
      (user.user_metadata?.full_name as string | undefined) || 'Charitha D.',
    admin_email: user.email ?? '',
    avatar_url: (user.user_metadata?.avatar_url as string | undefined) || '',
  }

  const initialPackages: PackageRow[] = (pkgRows ?? []).map((p) => {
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
      index_badge: typeof pkg.index_badge === 'string' ? pkg.index_badge : null,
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

  const envStatus = {
    supabase: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
        process.env.SUPABASE_SECRET_KEY
    ),
    resend: Boolean(process.env.RESEND_API_KEY),
    meta: Boolean(
      process.env.META_PAGE_ACCESS_TOKEN &&
        (process.env.META_PAGE_ID || process.env.META_IG_USER_ID)
    ),
    vercel: Boolean(process.env.VERCEL),
  }

  return (
    <SettingsShell
      initialData={initialData}
      initialPackages={initialPackages}
      packagesError={pkgError ? pkgError.message : null}
      envStatus={envStatus}
      galleryPhotos={galleryPhotos}
      isOwner={isOwner}
    />
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading studio settings..." />}>
      <SettingsContent />
    </Suspense>
  )
}
