import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { MessageSquarePlus } from 'lucide-react'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '../../components/PageLoader'
import FeedbacksManager, { type TestimonialRow } from './FeedbacksManager'

export const dynamic = 'force-dynamic'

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

  const hiddenCount = testimonials.filter((t) => !t.is_featured).length

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#EAE6DF]">
              Client Feedbacks
            </h1>
            {hiddenCount > 0 ? (
              <span className="inline-flex items-center rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-2.5 py-0.5 text-[11px] font-medium font-mono tabular-nums text-[#FBBF24]">
                {hiddenCount} hidden
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-0.5 text-[11px] font-medium font-mono tabular-nums text-[#34D399]">
                All published
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#9E9EA8]">
            Moderate all incoming client testimonials from the review form and
            control what appears on the landing showcase.
          </p>
        </div>

        <Link
          href="/reviews"
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#2A2A32] bg-[#1C1C21] px-3.5 text-xs font-medium text-[#EAE6DF] transition-colors motion-reduce:transition-none hover:border-[#D4AF37]/50 hover:text-[#E5B94C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
        >
          <MessageSquarePlus className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
          <span>Public Review Form</span>
        </Link>
      </div>

      <FeedbacksManager testimonials={testimonials} />
    </main>
  )
}

export default function AdminFeedbacksPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading client feedbacks..." />}>
      <FeedbacksContent />
    </Suspense>
  )
}
