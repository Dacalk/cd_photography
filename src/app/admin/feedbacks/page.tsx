import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../../components/BrandLogo'
import AdminNav from '../AdminNav'
import PageLoader from '../../components/PageLoader'
import FeedbacksManager, { type TestimonialRow } from './FeedbacksManager'

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
}

async function FeedbacksContent() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('testimonials')
    .select(
      'id, client_name, shoot_type, rating, feedback, event_location, is_featured, created_at'
    )
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching testimonials:', error)
  }

  const testimonials: TestimonialRow[] = (data ?? []).map((row) => ({
    id: row.id,
    client_name: row.client_name,
    shoot_type: row.shoot_type,
    rating: Number(row.rating ?? 5),
    feedback: row.feedback,
    event_location: row.event_location,
    is_featured: Boolean(row.is_featured),
    created_at: row.created_at,
  }))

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
              href="/"
              className="hidden sm:inline-flex rounded-lg border border-stone-200 dark:border-neutral-800 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-neutral-300 hover:border-neutral-700 hover:text-neutral-100 transition-colors"
            >
              View Site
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
            Client Stories
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Happy Client Feedbacks
          </h2>
        </div>

        <FeedbacksManager testimonials={testimonials} />
      </main>
    </>
  )
}

export default function AdminFeedbacksPage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading client feedbacks..." />}>
        <FeedbacksContent />
      </Suspense>
    </div>
  )
}
