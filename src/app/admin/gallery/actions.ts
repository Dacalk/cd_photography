'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export interface CreateCategoryInput {
  name: string
  headline: string
  description?: string
  sort_order?: number
}

export interface UpdateCategoryInput {
  name: string
  headline: string
  description?: string
  sort_order: number
  is_active: boolean
}

export type GalleryActionResult =
  | { success: true; message: string }
  | { success: false; error: string }

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])
const MAX_PHOTO_BYTES = 10 * 1024 * 1024

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replaceAll('&', ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function requireAuthenticatedAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

function revalidateGalleryPaths() {
  revalidatePath('/')
  revalidatePath('/gallery')
  revalidatePath('/admin/gallery')
}

export async function createGalleryCategory(
  input: CreateCategoryInput
): Promise<GalleryActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const name = input.name.trim()
  const headline = input.headline.trim()
  const description = (input.description ?? '').trim()
  const sortOrder = Number.isFinite(Number(input.sort_order))
    ? Number(input.sort_order)
    : 0

  if (!name || !headline) {
    return {
      success: false,
      error: 'Category label and card headline are required.',
    }
  }

  const slug = slugify(name)
  if (!slug) {
    return {
      success: false,
      error: 'Category label must contain at least one letter or number.',
    }
  }

  const admin = createAdminClient()
  const { error } = await admin.from('gallery_categories').insert({
    name,
    slug,
    headline,
    description: description || null,
    sort_order: sortOrder,
    is_active: true,
  })

  if (error) {
    console.error('Create gallery category error:', error)
    return {
      success: false,
      error: `Could not create category: ${error.message}`,
    }
  }

  revalidateGalleryPaths()
  return { success: true, message: `Category "${name}" created.` }
}

export async function updateGalleryCategory(
  id: string,
  input: UpdateCategoryInput
): Promise<GalleryActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const name = input.name.trim()
  const headline = input.headline.trim()
  const description = (input.description ?? '').trim()
  const sortOrder = Number.isFinite(Number(input.sort_order))
    ? Number(input.sort_order)
    : 0

  if (!id || !name || !headline) {
    return {
      success: false,
      error: 'Category ID, label, and headline are required.',
    }
  }

  const slug = slugify(name)
  if (!slug) {
    return {
      success: false,
      error: 'Category label must contain at least one letter or number.',
    }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('gallery_categories')
    .update({
      name,
      slug,
      headline,
      description: description || null,
      sort_order: sortOrder,
      is_active: Boolean(input.is_active),
    })
    .eq('id', id)

  if (error) {
    console.error('Update gallery category error:', error)
    return {
      success: false,
      error: `Could not update category: ${error.message}`,
    }
  }

  revalidateGalleryPaths()
  return { success: true, message: `Category "${name}" updated.` }
}

export async function deleteGalleryCategory(
  id: string
): Promise<GalleryActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid category ID.' }
  }

  const admin = createAdminClient()

  // Clean up any associated storage files before cascade-deleting the category
  const { data: photos } = await admin
    .from('gallery_photos')
    .select('storage_path')
    .eq('category_id', id)

  const pathsToRemove = (photos ?? [])
    .map((p) => p.storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0)

  if (pathsToRemove.length > 0) {
    await admin.storage.from('gallery').remove(pathsToRemove)
  }

  const { error } = await admin
    .from('gallery_categories')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Delete gallery category error:', error)
    return {
      success: false,
      error: `Could not delete category: ${error.message}`,
    }
  }

  revalidateGalleryPaths()
  return { success: true, message: 'Category deleted.' }
}

export async function uploadGalleryPhotos(
  formData: FormData
): Promise<GalleryActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  const categoryIdRaw = formData.get('category_id')
  const categoryId = typeof categoryIdRaw === 'string' ? categoryIdRaw.trim() : ''
  const titleRaw = formData.get('title')
  const title = typeof titleRaw === 'string' ? titleRaw.trim() : ''
  const captionRaw = formData.get('caption')
  const caption = typeof captionRaw === 'string' ? captionRaw.trim() : ''

  if (!categoryId) {
    return { success: false, error: 'Please select a shoot category.' }
  }

  const rawFiles = formData.getAll('files')
  const files = rawFiles.filter(
    (entry): entry is File => entry instanceof File && entry.size > 0
  )

  if (files.length === 0) {
    return {
      success: false,
      error: 'Please select at least one image (JPG, PNG, or WEBP).',
    }
  }

  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      return {
        success: false,
        error: `Unsupported file type for "${file.name}". Allowed: JPG, PNG, WEBP.`,
      }
    }
    if (file.size > MAX_PHOTO_BYTES) {
      return {
        success: false,
        error: `"${file.name}" exceeds the 10 MB per-photo limit.`,
      }
    }
  }

  const admin = createAdminClient()

  // Ensure public 'gallery' bucket exists
  const { data: existingBucket } = await admin.storage.getBucket('gallery')
  if (!existingBucket) {
    const { error: createBucketError } = await admin.storage.createBucket(
      'gallery',
      { public: true }
    )
    if (createBucketError) {
      console.error('Create gallery bucket error:', createBucketError)
      return {
        success: false,
        error: `Could not initialize gallery storage: ${createBucketError.message}`,
      }
    }
  }

  const insertedRows: {
    category_id: string
    title: string | null
    caption: string | null
    image_url: string
    storage_path: string
    is_cover: boolean
  }[] = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const storagePath = `${categoryId}/${Date.now()}-${i}-${safeName}`
    const buffer = Buffer.from(await file.arrayBuffer())

    const { error: uploadError } = await admin.storage
      .from('gallery')
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      console.error('Upload gallery photo error:', uploadError)
      return {
        success: false,
        error: `Failed uploading "${file.name}": ${uploadError.message}`,
      }
    }

    const { data: publicUrlData } = admin.storage
      .from('gallery')
      .getPublicUrl(storagePath)

    insertedRows.push({
      category_id: categoryId,
      title: title || null,
      caption: caption || null,
      image_url: publicUrlData.publicUrl,
      storage_path: storagePath,
      is_cover: false,
    })
  }

  const { error: insertError } = await admin
    .from('gallery_photos')
    .insert(insertedRows)

  if (insertError) {
    console.error('Insert gallery_photos error:', insertError)
    return {
      success: false,
      error: `Uploaded files, but failed saving photo records: ${insertError.message}`,
    }
  }

  revalidateGalleryPaths()
  return {
    success: true,
    message: `Uploaded ${insertedRows.length} ${
      insertedRows.length === 1 ? 'photo' : 'photos'
    } successfully.`,
  }
}

export async function setCategoryCover(
  photoId: string,
  categoryId: string
): Promise<GalleryActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!photoId || !categoryId) {
    return { success: false, error: 'Invalid photo or category ID.' }
  }

  const admin = createAdminClient()

  const { error: resetError } = await admin
    .from('gallery_photos')
    .update({ is_cover: false })
    .eq('category_id', categoryId)

  if (resetError) {
    console.error('Reset cover error:', resetError)
    return {
      success: false,
      error: `Could not update cover photo: ${resetError.message}`,
    }
  }

  const { error: setError } = await admin
    .from('gallery_photos')
    .update({ is_cover: true })
    .eq('id', photoId)

  if (setError) {
    console.error('Set cover error:', setError)
    return {
      success: false,
      error: `Could not set cover photo: ${setError.message}`,
    }
  }

  revalidateGalleryPaths()
  return { success: true, message: 'Category cover photo updated.' }
}

export async function deleteGalleryPhoto(
  id: string,
  storagePath?: string | null
): Promise<GalleryActionResult> {
  const user = await requireAuthenticatedAdmin()
  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in again.' }
  }

  if (!id) {
    return { success: false, error: 'Invalid photo ID.' }
  }

  const admin = createAdminClient()

  if (storagePath) {
    await admin.storage.from('gallery').remove([storagePath])
  }

  const { error } = await admin.from('gallery_photos').delete().eq('id', id)

  if (error) {
    console.error('Delete gallery photo error:', error)
    return {
      success: false,
      error: `Could not delete photo: ${error.message}`,
    }
  }

  revalidateGalleryPaths()
  return { success: true, message: 'Photo deleted.' }
}
