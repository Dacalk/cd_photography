import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../../components/BrandLogo'
import AdminNav from '../AdminNav'
import PageLoader from '../../components/PageLoader'
import BookingCalendar, { type CalendarBookingItem } from './BookingCalendar'
import ScheduleManager, {
  type AvailabilityBlockRow,
  type ConfirmedShootRow,
} from './ScheduleManager'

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

async function ScheduleContent() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()

  const [blocksResult, allBookingsResult, clientsResult, servicesResult] =
    await Promise.all([
      admin
        .from('availability_blocks')
        .select('id, starts_at, ends_at, reason')
        .order('starts_at', { ascending: true }),
      admin
        .from('bookings')
        .select(
          'id, client_id, service_id, event_title, requested_start, requested_end, location, status'
        )
        .order('requested_start', { ascending: true }),
      admin.from('clients').select('id, full_name'),
      admin.from('services').select('id, name'),
    ])

  const clientMap = new Map<string, string>()
  for (const c of clientsResult.data ?? []) {
    clientMap.set(c.id, c.full_name)
  }

  const serviceMap = new Map<string, string>()
  for (const s of servicesResult.data ?? []) {
    serviceMap.set(s.id, s.name)
  }

  const blocks: AvailabilityBlockRow[] = (blocksResult.data ??
    []) as AvailabilityBlockRow[]

  const calendarBookings: CalendarBookingItem[] = (
    allBookingsResult.data ?? []
  ).map((row) => ({
    id: row.id,
    client_name: row.client_id
      ? clientMap.get(row.client_id) ?? 'Unknown client'
      : 'Unknown client',
    service_name: row.service_id
      ? serviceMap.get(row.service_id) ?? 'Photography Shoot'
      : 'Photography Shoot',
    event_title: row.event_title,
    requested_start: row.requested_start,
    requested_end: row.requested_end,
    location: row.location,
    status: row.status,
  }))

  const confirmedShoots: ConfirmedShootRow[] = calendarBookings
    .filter((b) => b.status.toLowerCase() === 'confirmed')
    .map((b) => ({
      id: b.id,
      event_title: b.event_title,
      confirmed_start: b.requested_start,
      confirmed_end: b.requested_end,
      requested_start: b.requested_start,
      location: b.location,
      client_name: b.client_name,
      service_name: b.service_name,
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

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Calendar Control
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Schedule &amp; Availability
          </h2>
        </div>

        <BookingCalendar bookings={calendarBookings} blocks={blocks} />

        <ScheduleManager blocks={blocks} confirmedShoots={confirmedShoots} />
      </main>
    </>
  )
}

export default function SchedulePage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading schedule..." />}>
        <ScheduleContent />
      </Suspense>
    </div>
  )
}
