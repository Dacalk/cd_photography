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
