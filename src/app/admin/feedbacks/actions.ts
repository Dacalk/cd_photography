'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export interface TestimonialInput {
  client_name: string
  shoot_type: string
  rating: number
  feedback: string
  event_location?: string
  is_featured: boolean
}

export type FeedbackActionResult =
  | { success: true; message: string }
  | { success: false; error: string }

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

function revalidateFeedbackPaths() {
  revalidatePath('/')
  revalidatePath('/reviews')
  revalidatePath('/admin/feedbacks')
}

export async function createTestimonial(
  input: TestimonialInput
): Promise<FeedbackActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const clientName = input.client_name.trim()
  const shootType = input.shoot_type.trim()
  const feedback = input.feedback.trim()
  const eventLocation = (input.event_location ?? '').trim()
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)))

  if (!clientName || !shootType || !feedback) {
    return {
      success: false,
      error: 'Client name, shoot type, and feedback quote are required.',
    }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('testimonials').insert({
    client_name: clientName,
    shoot_type: shootType,
    rating,
    feedback,
    event_location: eventLocation || null,
    is_featured: Boolean(input.is_featured),
  })

  if (error) {
    console.error('Create testimonial error:', error)
    return {
      success: false,
      error: `Could not save feedback: ${error.message}`,
    }
  }

  revalidateFeedbackPaths()
  return { success: true, message: 'Client feedback added.' }
}

export async function updateTestimonial(
  id: string,
  input: TestimonialInput
): Promise<FeedbackActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const clientName = input.client_name.trim()
  const shootType = input.shoot_type.trim()
  const feedback = input.feedback.trim()
  const eventLocation = (input.event_location ?? '').trim()
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)))

  if (!id || !clientName || !shootType || !feedback) {
    return {
      success: false,
      error: 'ID, client name, shoot type, and feedback quote are required.',
    }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('testimonials')
    .update({
      client_name: clientName,
      shoot_type: shootType,
      rating,
      feedback,
      event_location: eventLocation || null,
      is_featured: Boolean(input.is_featured),
    })
    .eq('id', id)

  if (error) {
    console.error('Update testimonial error:', error)
    return {
      success: false,
      error: `Could not update feedback: ${error.message}`,
    }
  }

  revalidateFeedbackPaths()
  return { success: true, message: 'Client feedback updated.' }
}

export async function toggleTestimonialFeatured(
  id: string,
  isFeatured: boolean
): Promise<FeedbackActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid feedback ID.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('testimonials')
    .update({ is_featured: isFeatured })
    .eq('id', id)

  if (error) {
    console.error('Toggle testimonial featured error:', error)
    return {
      success: false,
      error: `Could not update visibility: ${error.message}`,
    }
  }

  revalidateFeedbackPaths()
  return {
    success: true,
    message: isFeatured
      ? 'Feedback is now featured on the homepage.'
      : 'Feedback hidden from the homepage.',
  }
}

export async function deleteTestimonial(
  id: string
): Promise<FeedbackActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid feedback ID.' }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('testimonials').delete().eq('id', id)

  if (error) {
    console.error('Delete testimonial error:', error)
    return {
      success: false,
      error: `Could not delete feedback: ${error.message}`,
    }
  }

  revalidateFeedbackPaths()
  return { success: true, message: 'Client feedback deleted.' }
}

