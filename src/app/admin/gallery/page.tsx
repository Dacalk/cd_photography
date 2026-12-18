import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../../components/BrandLogo'
import AdminNav from '../AdminNav'
import PageLoader from '../../components/PageLoader'
import GalleryManager, {
  type GalleryCategoryRow,
  type GalleryPhotoRow,
} from './GalleryManager'

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
}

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
    <>
      <header className="sticky top-0 z-20 border-b border-stone-200 dark:border-neutral-800/80 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              aria-label="Charitha Dissanayaka Photography Home"
            >
              <BrandLogo />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                Studio Command Center
              </h1>
              <p className="truncate text-xs text-stone-600 dark:text-neutral-400">
                Signed in as{' '}
                <span className="text-stone-800 dark:text-neutral-200">{user.email}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/gallery"
              className="hidden sm:inline-flex rounded-lg border border-stone-200 dark:border-neutral-800 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-neutral-300 hover:border-neutral-700 hover:text-neutral-100 transition-colors"
            >
              Public Gallery ↗
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-400 transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <AdminNav />

      <main className="mx-auto max-w-6xl px-6 py-10 space-y-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
            Portfolio &amp; Media
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Gallery &amp; Categories
          </h2>
        </div>

        {schemaError ? (
          <div
            role="alert"
            className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-6 text-sm text-amber-200 space-y-2"
          >
            <p className="font-semibold">
              Gallery tables not initialized yet ({schemaError.message}).
            </p>
            <p className="text-xs text-amber-200/80">
              Please run <code className="font-mono">supabase/gallery.sql</code>{' '}
              in your Supabase SQL Editor, then refresh this page.
            </p>
          </div>
        ) : (
          <GalleryManager categories={categories} photos={photos} />
        )}
      </main>
    </>
  )
}

export default function AdminGalleryPage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading gallery manager..." />}>
        <AdminGalleryContent />
      </Suspense>
    </div>
  )
}
