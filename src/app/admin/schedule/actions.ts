'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export interface AddAvailabilityBlockInput {
  title: string
  start_time: string
  end_time: string
  reason?: string
}

export type ScheduleActionResult =
  | { success: true; message: string }
  | { success: false; error: string }

function toColomboIso(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const withOffset =
    trimmed.includes('+') || trimmed.endsWith('Z')
      ? trimmed
      : trimmed.length === 16
      ? `${trimmed}:00+05:30`
      : `${trimmed}+05:30`
  const date = new Date(withOffset)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

export async function addAvailabilityBlock(
  input: AddAvailabilityBlockInput
): Promise<ScheduleActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const title = input.title.trim()
  const reason = (input.reason ?? '').trim()
  const startIso = toColomboIso(input.start_time)
  const endIso = toColomboIso(input.end_time)

  if (!title || !startIso || !endIso) {
    return {
      success: false,
      error: 'Please provide a title, start date/time, and end date/time.',
    }
  }

  if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
    return {
      success: false,
      error: 'End time must be after start time.',
    }
  }

  const combinedReason = reason ? `${title} — ${reason}` : title

  const admin = createAdminClient()
  const { error } = await admin.from('availability_blocks').insert({
    starts_at: startIso,
    ends_at: endIso,
    reason: combinedReason,
  })

  if (error) {
    console.error('Insert availability block error:', error)
    return {
      success: false,
      error: `Could not save block: ${error.message}`,
    }
  }

  revalidatePath('/admin/schedule')
  revalidatePath('/admin')
  revalidatePath('/book')

  return {
    success: true,
    message: 'Unavailable window blocked successfully.',
  }
}

export async function deleteAvailabilityBlock(
  id: string
): Promise<ScheduleActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid block ID.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('availability_blocks')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Delete availability block error:', error)
    return {
      success: false,
      error: `Could not delete block: ${error.message}`,
    }
  }

  revalidatePath('/admin/schedule')
  revalidatePath('/admin')
  revalidatePath('/book')

  return {
    success: true,
    message: 'Availability block removed.',
  }
}
