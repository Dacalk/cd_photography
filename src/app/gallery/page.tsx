import { Suspense } from 'react'
import { createClient } from '@/app/lib/supabase/server'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'
import PageLoader from '../components/PageLoader'
import GalleryClient, {
  type PublicGalleryCategory,
  type PublicGalleryPhoto,
} from './GalleryClient'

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
      .select('id, category_id, title, caption, image_url')
      .order('created_at', { ascending: false }),
  ])

  const categories: PublicGalleryCategory[] =
    categoriesResult.error || !categoriesResult.data
      ? []
      : (categoriesResult.data as PublicGalleryCategory[])

  const photos: PublicGalleryPhoto[] =
    photosResult.error || !photosResult.data
      ? []
      : (photosResult.data as PublicGalleryPhoto[])

  return (
    <GalleryClient
      categories={categories}
      photos={photos}
      initialCategorySlug={initialCategorySlug}
    />
  )
}

export default function GalleryPage({ searchParams }: GalleryPageProps) {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 flex flex-col transition-colors">
      <PublicHeader />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-10">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Portfolio Gallery
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Captured Moments
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-stone-600 dark:text-neutral-400">
            Browse our recent sessions across graduations, birthdays, events,
            and portraits. Click any image to view it full screen.
          </p>
        </div>

        <Suspense fallback={<PageLoader label="Loading gallery..." />}>
          <GalleryContent searchParams={searchParams} />
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  )
}
