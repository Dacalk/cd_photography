import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '../components/PageLoader'
import StudioOverviewClient, {
  type OverviewBlockRow,
  type OverviewBookingRow,
  type OverviewExpenseRow,
  type OverviewPaymentRow,
  type OverviewTestimonialRow,
} from './StudioOverviewClient'
import type { SocialMetricRow } from './SocialAnalyticsSection'

function extractFirst<T>(rel: T | T[] | null): T | null {
  if (!rel) return null
  return Array.isArray(rel) ? rel[0] ?? null : rel
}

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
}

async function AdminDashboard() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()

  const [
    bookingsResult,
    paymentsResult,
    expensesResult,
    quotationsResult,
    standaloneQuotationsResult,
    blocksResult,
    testimonialsResult,
    galleryPhotosResult,
    galleryCategoriesResult,
    socialResult,
  ] = await Promise.all([
    supabase
      .from('bookings')
      .select(
        'id, event_title, requested_start, requested_end, location, status, created_at, clients(full_name), services(name)'
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('payments')
      .select(
        'id, booking_id, amount, payment_method, reference_no, paid_at, bookings(event_title, clients(full_name))'
      )
      .order('paid_at', { ascending: false }),
    supabase
      .from('expenses')
      .select('id, amount, expense_date, category, description')
      .order('expense_date', { ascending: false }),
    admin.from('quotations').select('id, total', { count: 'exact' }),
    admin
      .from('standalone_quotations')
      .select('id', { count: 'exact', head: true }),
    admin
      .from('availability_blocks')
      .select('id, starts_at, ends_at, reason')
      .order('starts_at', { ascending: true }),
    admin
      .from('testimonials')
      .select(
        'id, client_name, shoot_type, rating, feedback, event_location, is_featured, created_at'
      )
      .order('created_at', { ascending: false }),
    admin
      .from('gallery_photos')
      .select('id', { count: 'exact', head: true }),
    admin
      .from('gallery_categories')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    admin
      .from('social_metrics')
      .select(
        'id, platform, metric_date, reach, impressions, engagements, followers, profile_visits'
      )
      .order('metric_date', { ascending: true }),
  ])

  const bookings: OverviewBookingRow[] = (bookingsResult.data ?? []).map(
    (row) => {
      const clientRel = extractFirst(
        row.clients as { full_name: string } | { full_name: string }[] | null
      )
      const serviceRel = extractFirst(
        row.services as { name: string } | { name: string }[] | null
      )
      return {
        id: row.id,
        client_name: clientRel?.full_name ?? 'Unknown client',
        category: serviceRel?.name ?? 'Event',
        event_title: row.event_title,
        venue: row.location ?? '—',
        requested_start: row.requested_start,
        requested_end: row.requested_end ?? null,
        status: row.status,
        created_at: row.created_at,
      }
    }
  )

  const payments: OverviewPaymentRow[] = (paymentsResult.data ?? []).map(
    (row) => {
      const bookingRel = extractFirst(
        row.bookings as
          | {
              event_title: string | null
              clients: { full_name: string } | { full_name: string }[] | null
            }
          | {
              event_title: string | null
              clients: { full_name: string } | { full_name: string }[] | null
            }[]
          | null
      )
      const clientRel = bookingRel
        ? extractFirst(bookingRel.clients)
        : null
      return {
        id: row.id,
        booking_id: row.booking_id,
        amount: Number(row.amount ?? 0),
        payment_method: row.payment_method ?? 'bank_transfer',
        reference_no: row.reference_no ?? null,
        paid_at: row.paid_at,
        client_name: clientRel?.full_name ?? 'Unknown client',
        event_title: bookingRel?.event_title ?? null,
      }
    }
  )

  const expenses: OverviewExpenseRow[] = (expensesResult.data ?? []).map(
    (row) => ({
      id: row.id,
      amount: Number(row.amount ?? 0),
      expense_date: row.expense_date,
      category: row.category ?? 'other',
      description: row.description ?? '',
    })
  )

  const totalPaymentsAmount = payments.reduce((s, p) => s + p.amount, 0)
  const totalExpensesAmount = expenses.reduce((s, e) => s + e.amount, 0)
  const averageMarginPct =
    totalPaymentsAmount > 0
      ? Math.round(
          ((totalPaymentsAmount - totalExpensesAmount) / totalPaymentsAmount) *
            100
        )
      : 0

  const convertedBookingsCount = bookings.filter((b) =>
    ['confirmed', 'completed'].includes(b.status.toLowerCase())
  ).length

  const availabilityBlocks: OverviewBlockRow[] = (blocksResult.data ??
    []) as OverviewBlockRow[]

  const testimonials: OverviewTestimonialRow[] = (
    testimonialsResult.data ?? []
  ).map((t) => ({
    id: t.id,
    client_name: t.client_name,
    shoot_type: t.shoot_type,
    rating: Number(t.rating ?? 5),
    feedback: t.feedback,
    event_location: t.event_location ?? null,
    is_featured: Boolean(t.is_featured),
    created_at: t.created_at,
  }))

  const socialMetrics: SocialMetricRow[] = (socialResult.data ?? []).map(
    (row) => ({
      id: row.id,
      platform: row.platform === 'instagram' ? 'instagram' : 'facebook',
      metric_date: row.metric_date,
      reach: Number(row.reach ?? 0),
      impressions: Number(row.impressions ?? 0),
      engagements: Number(row.engagements ?? 0),
      followers: Number(row.followers ?? 0),
      profile_visits: Number(row.profile_visits ?? 0),
    })
  )

  return (
    <StudioOverviewClient
      userEmail={user.email ?? ''}
      signOutAction={signOut}
      bookings={bookings}
      payments={payments}
      expenses={expenses}
      quotationsCount={quotationsResult.count ?? 0}
      standaloneQuotationsCount={standaloneQuotationsResult.count ?? 0}
      convertedBookingsCount={convertedBookingsCount}
      averageMarginPct={averageMarginPct}
      availabilityBlocks={availabilityBlocks}
      testimonials={testimonials}
      galleryPhotosCount={galleryPhotosResult.count ?? 0}
      galleryActiveCategoriesCount={galleryCategoriesResult.count ?? 0}
      socialMetrics={socialMetrics}
    />
  )
}

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-[#141417] text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading studio overview..." />}>
        <AdminDashboard />
      </Suspense>
    </div>
  )
}
