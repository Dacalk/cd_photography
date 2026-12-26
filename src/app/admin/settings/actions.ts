'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import type { SocialLinkItem } from '@/app/components/SocialIcon'

export interface BankDetailsPayload {
  bank_name: string
  account_name: string
  account_number: string
  branch_name: string
  payment_instructions: string
  studio_phone?: string
  studio_email?: string
  social_links?: SocialLinkItem[]
}

export type SettingsActionResult =
  | { success: true; message: string }
  | { success: false; error: string }

export async function updateBankDetails(
  payload: BankDetailsPayload
): Promise<SettingsActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const bankName = payload.bank_name.trim()
  const accountName = payload.account_name.trim()
  const accountNumber = payload.account_number.trim()
  const branchName = payload.branch_name.trim()
  const paymentInstructions = payload.payment_instructions.trim()
  const studioPhone = (payload.studio_phone ?? '').trim()
  const studioEmail = (payload.studio_email ?? '').trim()

  const sanitizedLinks: SocialLinkItem[] = (payload.social_links ?? [])
    .map((item) => {
      const rawUrl = item.url.trim()
      if (!rawUrl) return null
      const url = /^https?:\/\//i.test(rawUrl)
        ? rawUrl
        : `https://${rawUrl}`
      return {
        id: item.id || crypto.randomUUID(),
        label: item.label.trim() || 'Social',
        url,
      }
    })
    .filter((item): item is SocialLinkItem => item !== null)

  const instagramFallback =
    sanitizedLinks.find((l) => l.url.toLowerCase().includes('instagram'))?.url ??
    null
  const facebookFallback =
    sanitizedLinks.find((l) => l.url.toLowerCase().includes('facebook'))?.url ??
    null

  if (!bankName || !accountName || !accountNumber) {
    return {
      success: false,
      error: 'Bank Name, Account Holder Name, and Account Number are required.',
    }
  }

  const admin = createAdminClient()
  const baseFields = {
    id: 1,
    bank_name: bankName,
    account_name: accountName,
    account_number: accountNumber,
    branch_name: branchName || null,
    payment_instructions: paymentInstructions || null,
    updated_at: new Date().toISOString(),
  }

  const { error } = await admin.from('studio_settings').upsert(
    {
      ...baseFields,
      studio_phone: studioPhone || null,
      studio_email: studioEmail || null,
      instagram_url: instagramFallback,
      facebook_url: facebookFallback,
      social_links: sanitizedLinks,
    },
    { onConflict: 'id' }
  )

  if (error) {
    // Graceful fallback if studio_contact_settings.sql hasn't been executed yet
    if (error.message.includes('schema cache') || error.message.includes('column')) {
      const { error: fallbackError } = await admin
        .from('studio_settings')
        .upsert(baseFields, { onConflict: 'id' })

      if (fallbackError) {
        console.error('Update bank details error:', fallbackError)
        return {
          success: false,
          error: `Could not save settings: ${fallbackError.message}`,
        }
      }

      revalidatePath('/')
      revalidatePath('/book')
      revalidatePath('/gallery')
      revalidatePath('/admin/settings')
      revalidatePath('/admin/services')
      revalidatePath('/admin')

      return {
        success: true,
        message:
          'Bank details saved. Run supabase/studio_contact_settings.sql in Supabase to persist studio phone/email/social fields.',
      }
    }

    console.error('Update bank details error:', error)
    return {
      success: false,
      error: `Could not save bank details: ${error.message}`,
    }
  }

  revalidatePath('/')
  revalidatePath('/book')
  revalidatePath('/gallery')
  revalidatePath('/admin/settings')
  revalidatePath('/admin/services')
  revalidatePath('/admin')

  return {
    success: true,
    message: 'Studio bank & contact details saved and published.',
  }
}

export async function saveStudioSettingsSection(
  section: string,
  summary: string,
  fields: Record<string, unknown>
): Promise<SettingsActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('studio_settings')
    .update({
      ...fields,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)

  if (error) {
    console.error(`Save studio settings (${section}) error:`, error)
    return {
      success: false,
      error: `Could not save ${section}: ${error.message}`,
    }
  }

  await admin
    .from('settings_audit_log')
    .insert({
      section,
      summary,
      changed_by: user.email ?? user.id,
    })

  revalidatePath('/')
  revalidatePath('/admin/settings')
  return { success: true, message: `${summary}` }
}

export interface SessionPackageInput {
  id?: string
  slug: string
  name: string
  subtitle?: string | null
  category: string
  description?: string | null
  index_badge?: string | null
  corner_badge?: string | null
  cover_image_url?: string | null
  modal_section_label?: string | null
  modal_delivery_tag?: string | null
  modal_helper_text?: string | null
  scope_options?: string[]
  location_label?: string | null
  location_region_tag?: string | null
  location_placeholder?: string | null
  quick_pick_locations?: string[]
  quotation_label?: string | null
  quotation_subtext?: string | null
  cta_label?: string | null
  price_lkr?: number | null
  show_price: boolean
  unlimited_edited_photos: boolean
  features: string[]
  is_active: boolean
  sort_order: number
}

export async function saveSessionPackage(
  input: SessionPackageInput
): Promise<SettingsActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const name = input.name.trim()
  const slug =
    input.slug.trim() ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

  if (!name || !slug) {
    return { success: false, error: 'Package title and slug are required.' }
  }

  const admin = createAdminClient()
  const row = {
    slug,
    title: name,
    subtitle: (input.subtitle ?? '').trim() || null,
    description: (input.description ?? '').trim() || null,
    category: input.category.trim() || 'graduation',
    index_badge: (input.index_badge ?? '').trim() || null,
    corner_badge: (input.corner_badge ?? '').trim() || null,
    cover_image_url: (input.cover_image_url ?? '').trim() || null,
    modal_section_label:
      (input.modal_section_label ?? '').trim() || '01. PACKAGE FORMAT',
    modal_delivery_tag:
      (input.modal_delivery_tag ?? '').trim() || 'Full Coverage • Digital Delivery',
    modal_helper_text:
      (input.modal_helper_text ?? '').trim() ||
      "Dial in your format & location right here—we'll tailor the quote to match.",
    scope_options: (input.scope_options ?? [])
      .map((s) => s.trim())
      .filter(Boolean),
    location_label:
      (input.location_label ?? '').trim() || '02. SHOOT LOCATION',
    location_region_tag:
      (input.location_region_tag ?? '').trim() ||
      'Anywhere in Sri Lanka • +05:30',
    location_placeholder:
      (input.location_placeholder ?? '').trim() ||
      'Type any venue, campus, or city in Sri Lanka...',
    quick_pick_locations: (input.quick_pick_locations ?? [])
      .map((s) => s.trim())
      .filter(Boolean),
    quotation_label: (input.quotation_label ?? '').trim() || 'Custom Quote',
    quotation_subtext:
      (input.quotation_subtext ?? '').trim() ||
      'Continue to pre-fill your booking request',
    cta_label: (input.cta_label ?? '').trim() || 'Request a Shoot',
    price_lkr:
      typeof input.price_lkr === 'number' && !Number.isNaN(input.price_lkr)
        ? input.price_lkr
        : null,
    show_price: Boolean(input.show_price),
    unlimited_edited_photos: Boolean(input.unlimited_edited_photos),
    deliverables: input.features.map((f) => f.trim()).filter(Boolean),
    is_active: Boolean(input.is_active),
    sort_order: Number(input.sort_order ?? 0),
  }

  const { error } = input.id
    ? await admin.from('session_packages').update(row).eq('id', input.id)
    : await admin.from('session_packages').insert(row)

  if (error) {
    console.error('Save session package error:', error)
    return {
      success: false,
      error: `Could not save package: ${error.message}`,
    }
  }

  await admin.from('settings_audit_log').insert({
    section: 'session_packages',
    summary: input.id ? `Updated package "${name}"` : `Created package "${name}"`,
    changed_by: user.email ?? user.id,
  })

  revalidatePath('/')
  revalidatePath('/admin/settings')
  return {
    success: true,
    message: input.id
      ? `Package "${name}" updated.`
      : `Package "${name}" created.`,
  }
}

export async function uploadPackageCover(
  formData: FormData
): Promise<{ success: true; url: string } | { success: false; error: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: 'Please select a valid image file.' }
  }

  const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '')
  const path = `packages/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())

  const admin = createAdminClient()
  const { error: uploadError } = await admin.storage
    .from('gallery')
    .upload(path, buffer, {
      contentType: file.type || 'image/jpeg',
      upsert: true,
    })

  if (uploadError) {
    return {
      success: false,
      error: `Upload failed: ${uploadError.message}`,
    }
  }

  const { data: publicUrlData } = admin.storage
    .from('gallery')
    .getPublicUrl(path)

  return { success: true, url: publicUrlData.publicUrl }
}

export async function deleteSessionPackage(
  id: string,
  name: string
): Promise<SettingsActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('session_packages').delete().eq('id', id)

  if (error) {
    return { success: false, error: `Could not delete package: ${error.message}` }
  }

  await admin.from('settings_audit_log').insert({
    section: 'session_packages',
    summary: `Deleted package "${name}"`,
    changed_by: user.email ?? user.id,
  })

  revalidatePath('/')
  revalidatePath('/admin/settings')
  return { success: true, message: `Package "${name}" deleted.` }
}
