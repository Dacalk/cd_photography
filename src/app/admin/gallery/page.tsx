import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '../../components/PageLoader'
import GalleryManager, {
  type GalleryCategoryRow,
  type GalleryPhotoRow,
} from './GalleryManager'

export const dynamic = 'force-dynamic'

async function AdminGalleryContent() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()

  const [categoriesResult, photosResult] = await Promise.all([
    admin
      .from('gallery_categories')
      .select('id, name, slug, headline, description, sort_order, is_active')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    admin
      .from('gallery_photos')
      .select(
        'id, category_id, title, caption, image_url, storage_path, is_cover, created_at'
      )
      .order('created_at', { ascending: false }),
  ])

  const schemaError = categoriesResult.error || photosResult.error

  const categories: GalleryCategoryRow[] = (categoriesResult.data ?? []).map(
    (c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      headline: c.headline,
      description: c.description,
      sort_order: Number(c.sort_order ?? 0),
      is_active: Boolean(c.is_active),
    })
  )

  const photos: GalleryPhotoRow[] = (photosResult.data ??
    []) as GalleryPhotoRow[]

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 sm:px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            Portfolio &amp; Media
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#EAE6DF]">
            Gallery &amp; Categories
          </h1>
        </div>
        <Link
          href="/gallery"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3.5 py-2 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
        >
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
          Public Gallery
        </Link>
      </div>

      {schemaError ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 p-6 text-sm text-[#FBBF24] space-y-2"
        >
          <p className="font-semibold">
            Gallery tables not initialized yet ({schemaError.message}).
          </p>
          <p className="text-xs text-[#EAE6DF]/80">
            Please run <code className="font-mono">supabase/gallery.sql</code>{' '}
            in your Supabase SQL Editor, then refresh this page.
          </p>
        </div>
      ) : (
        <GalleryManager categories={categories} photos={photos} />
      )}
    </main>
  )
}

export default function AdminGalleryPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading gallery manager..." />}>
      <AdminGalleryContent />
    </Suspense>
  )
}
