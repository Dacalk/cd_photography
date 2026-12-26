import { Suspense } from 'react'
import Link from 'next/link'
import { createClient } from '@/app/lib/supabase/server'
import { resolveGalleryImageUrl } from '@/app/lib/gallery'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import PageLoader from '../components/PageLoader'
import GalleryClient, {
  type PublicGalleryCategory,
  type PublicGalleryPhoto,
} from './GalleryClient'

export const dynamic = 'force-dynamic'

interface GalleryPageProps {
  searchParams: Promise<{ category?: string | string[] }>
}

async function GalleryContent({ searchParams }: GalleryPageProps) {
  const resolved = await searchParams
  const initialCategorySlug =
    typeof resolved.category === 'string' ? resolved.category : undefined

  const supabase = await createClient()

  const [categoriesResult, photosResult] = await Promise.all([
    supabase
      .from('gallery_categories')
      .select('id, name, slug, headline')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('gallery_photos')
      .select('id, category_id, title, caption, image_url, storage_path, created_at')
      .order('created_at', { ascending: false }),
  ])

  const categories: PublicGalleryCategory[] =
    categoriesResult.error || !categoriesResult.data
      ? []
      : (categoriesResult.data as PublicGalleryCategory[])

  const photos: PublicGalleryPhoto[] =
    photosResult.error || !photosResult.data
      ? []
      : photosResult.data
          .map((row): PublicGalleryPhoto | null => {
            const imageUrl = resolveGalleryImageUrl(
              supabase,
              row.image_url,
              row.storage_path
            )
            if (!imageUrl) return null
            return {
              id: String(row.id),
              category_id: String(row.category_id),
              title: row.title ? String(row.title) : null,
              caption: row.caption ? String(row.caption) : null,
              image_url: imageUrl,
              created_at: row.created_at ? String(row.created_at) : undefined,
            }
          })
          .filter((item): item is PublicGalleryPhoto => item !== null)

  return (
    <>
      <section className="border-b border-[#E0DDD5] dark:border-white/10 pb-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#B08D1E] dark:text-[#D4AF37] hover:opacity-80 transition-opacity"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to Landing</span>
        </Link>

        <div className="mt-6 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-3">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[-0.03em] text-[#141416] dark:text-white">
              COMPLETE <span className="text-[#D4AF37]">ARCHIVE.</span>
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-[#5E5E68] dark:text-neutral-400">
              Every curated frame from graduations, live events, birthday
              celebrations, and editorial portrait sessions across Sri Lanka.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
            <div className="rounded-xl border border-[#E0DDD5] dark:border-white/10 bg-white dark:bg-[#1B1B20] px-4 py-3 text-center shadow-sm dark:shadow-none">
              <p className="font-display text-xl sm:text-2xl font-bold text-[#B08D1E] dark:text-[#D4AF37] tabular-nums">
                {photos.length}
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#5E5E68] dark:text-neutral-400">
                Curated Frames
              </p>
            </div>
            <div className="rounded-xl border border-[#E0DDD5] dark:border-white/10 bg-white dark:bg-[#1B1B20] px-4 py-3 text-center shadow-sm dark:shadow-none">
              <p className="font-display text-xl sm:text-2xl font-bold text-[#141416] dark:text-white tabular-nums">
                {categories.length}
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#5E5E68] dark:text-neutral-400">
                Collections
              </p>
            </div>
            <div className="rounded-xl border border-[#E0DDD5] dark:border-white/10 bg-white dark:bg-[#1B1B20] px-4 py-3 text-center shadow-sm dark:shadow-none">
              <p className="font-display text-xl sm:text-2xl font-bold text-[#141416] dark:text-white whitespace-nowrap">
                2024-26
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#5E5E68] dark:text-neutral-400">
                Seasons
              </p>
            </div>
          </div>
        </div>
      </section>

      <GalleryClient
        categories={categories}
        photos={photos}
        initialCategorySlug={initialCategorySlug}
      />

      <section className="rounded-2xl border border-[#D4AF37]/30 dark:border-[#D4AF37]/25 bg-white dark:bg-[#1B1B20] px-6 py-12 sm:py-14 text-center space-y-6 shadow-sm dark:shadow-none">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B08D1E] dark:text-[#D4AF37]">
            Book Your Session
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141416] dark:text-white">
            Ready to Capture Your Next Milestone?
          </h2>
          <p className="mx-auto max-w-xl text-sm text-[#5E5E68] dark:text-neutral-400">
            Reserve your graduation, event, birthday, or portrait shoot across
            Colombo and islandwide Sri Lanka.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/book"
            className="inline-flex items-center justify-center rounded-full bg-[#D4AF37] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#141417] hover:bg-[#e1be4d] transition-colors"
          >
            Request a Shoot
          </Link>
        </div>
      </section>
    </>
  )
}

export default function GalleryPage({ searchParams }: GalleryPageProps) {
  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#141416] dark:bg-[#141417] dark:text-neutral-100 flex flex-col transition-colors">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
        <Suspense fallback={<PageLoader label="Loading archive..." />}>
          <GalleryContent searchParams={searchParams} />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  )
}
