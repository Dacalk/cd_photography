import type { SupabaseClient } from '@supabase/supabase-js'

export function resolveGalleryImageUrl(
  supabase: SupabaseClient,
  imageUrl: string | null | undefined,
  storagePath: string | null | undefined
): string {
  const raw = (imageUrl ?? '').trim()
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw
  }
  const path = (raw || (storagePath ?? '').trim()).replace(/^\/+/, '')
  if (!path) return ''
  const { data } = supabase.storage.from('gallery').getPublicUrl(path)
  return data.publicUrl
}
