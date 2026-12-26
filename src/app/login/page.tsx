import LoginClient from '@/components/LoginClient'
import { createClient } from '@/app/lib/supabase/server'
import { resolveGalleryImageUrl } from '@/app/lib/gallery'

export default async function LoginPage() {
  let coverImageUrl: string | null = null
  let coverAlt = 'Charitha Dissanayaka Photography'

  try {
    const supabase = await createClient()
    const { data: latest } = await supabase
      .from('gallery_photos')
      .select('image_url, storage_path, title, caption')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (latest) {
      const resolved = resolveGalleryImageUrl(supabase, latest.image_url, latest.storage_path)
      if (resolved) {
        coverImageUrl = resolved
        coverAlt = latest.title || latest.caption || 'Charitha Dissanayaka Photography'
      }
    }
  } catch {
    // Gracefully fall back to the atmospheric studio gradient backdrop
  }

  return <LoginClient coverImageUrl={coverImageUrl} coverAlt={coverAlt} />
}
