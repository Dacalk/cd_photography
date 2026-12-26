import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '../../components/PageLoader'
import BookingCalendar, {
  type CalendarBlockItem,
  type CalendarBookingItem,
} from './BookingCalendar'

export const dynamic = 'force-dynamic'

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

  const blocks: CalendarBlockItem[] = (blocksResult.data ??
    []) as CalendarBlockItem[]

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

  return (
    <main className="mx-auto w-full max-w-[1280px] space-y-6 px-4 sm:px-6 py-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAE6DF]">
            Schedule &amp; Availability
          </h1>
          <span className="inline-flex items-center rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#D4AF37]">
            Asia/Colombo &middot; +05:30
          </span>
        </div>
        <p className="mt-1 text-sm text-[#9E9EA8]">
          Hover any date for a quick schedule preview or click a day to manage
          shoots and block unavailable windows.
        </p>
      </div>

      <BookingCalendar bookings={calendarBookings} blocks={blocks} />
    </main>
  )
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<PageLoader label="Loading schedule..." />}>
      <ScheduleContent />
    </Suspense>
  )
}
