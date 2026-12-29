import LoginClient from '@/components/LoginClient'
import { createClient } from '@/app/lib/supabase/server'
import { resolveGalleryImageUrl } from '@/app/lib/gallery'

export interface LoginSlide {
  url: string
  alt: string
  title?: string | null
  caption?: string | null
}

export default async function LoginPage() {
  const slides: LoginSlide[] = []

  try {
    const supabase = await createClient()
    const { data: photos } = await supabase
      .from('gallery_photos')
      .select('image_url, storage_path, title, caption')
      .order('created_at', { ascending: false })
      .limit(12)

    if (photos && photos.length > 0) {
      for (const photo of photos) {
        const resolved = resolveGalleryImageUrl(supabase, photo.image_url, photo.storage_path)
        if (resolved) {
          slides.push({
            url: resolved,
            alt: photo.title || photo.caption || 'Charitha Dissanayaka Photography',
            title: photo.title ?? null,
            caption: photo.caption ?? null,
          })
        }
      }
    }
  } catch {
    // Gracefully fall back to the atmospheric studio gradient backdrop
  }

  return <LoginClient slides={slides} />
}
