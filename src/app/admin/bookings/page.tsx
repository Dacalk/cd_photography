import { Suspense } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '../../components/PageLoader'

export const dynamic = 'force-dynamic'

interface BookingsPageProps {
  searchParams: Promise<{ status?: string | string[] }>
}

type StatusFilter = 'all' | 'pending' | 'confirmed' | 'completed' | 'closed'

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(amount)}`
}

function formatColomboDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

function getStatusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
    case 'pending':
      return 'border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]'
    case 'quoted':
      return 'border-[#C5B37F]/30 bg-[#C5B37F]/10 text-[#C5B37F]'
    case 'completed':
      return 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8]'
    case 'cancelled':
    case 'rejected':
      return 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
    default:
      return 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8]'
  }
}

async function AllBookingsContent({ searchParams }: BookingsPageProps) {
  const resolved = await searchParams
  const rawStatus =
    typeof resolved.status === 'string' ? resolved.status.toLowerCase() : 'all'

  const activeFilter: StatusFilter =
    rawStatus === 'pending' ||
    rawStatus === 'confirmed' ||
    rawStatus === 'completed' ||
    rawStatus === 'closed' ||
    rawStatus === 'rejected' ||
    rawStatus === 'cancelled'
      ? rawStatus === 'rejected' || rawStatus === 'cancelled'
        ? 'closed'
        : rawStatus
      : 'all'

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()

  const [bookingsResult, clientsResult, servicesResult, quotationsResult] =
    await Promise.all([
      admin
        .from('bookings')
        .select(
          'id, client_id, service_id, event_title, requested_start, requested_end, location, status, created_at'
        )
        .order('created_at', { ascending: false }),
      admin.from('clients').select('id, full_name, email, phone'),
      admin.from('services').select('id, name'),
      admin
        .from('quotations')
        .select('id, booking_id, total, created_at')
        .order('created_at', { ascending: false }),
    ])

  if (bookingsResult.error) {
    console.error(
      'Error loading bookings directory:',
      JSON.stringify(bookingsResult.error),
      bookingsResult.error
    )
  }

  const clientMap = new Map<
    string,
    { full_name: string; email: string; phone: string | null }
  >()
  for (const c of clientsResult.data ?? []) {
    clientMap.set(c.id, {
      full_name: c.full_name,
      email: c.email,
      phone: c.phone,
    })
  }

  const serviceMap = new Map<string, string>()
  for (const s of servicesResult.data ?? []) {
    serviceMap.set(s.id, s.name)
  }

  const latestQuoteMap = new Map<string, number>()
  for (const q of quotationsResult.data ?? []) {
    if (!latestQuoteMap.has(q.booking_id)) {
      latestQuoteMap.set(q.booking_id, Number(q.total ?? 0))
    }
  }

  const allBookings = (bookingsResult.data ?? []).map((row) => {
    const client = row.client_id ? clientMap.get(row.client_id) : undefined
    const serviceName = row.service_id
      ? serviceMap.get(row.service_id)
      : undefined

    return {
      id: row.id,
      event_title: row.event_title ?? 'Photography Shoot',
      date_display: formatColomboDateTime(row.requested_start),
      location: row.location,
      status: row.status ?? 'pending',
      client_name: client?.full_name ?? 'Unknown client',
      client_email: client?.email ?? '—',
      client_phone: client?.phone ?? null,
      service_name: serviceName ?? '—',
      quoted_total: latestQuoteMap.has(row.id)
        ? latestQuoteMap.get(row.id)!
        : null,
    }
  })

  const counts = {
    all: allBookings.length,
    pending: allBookings.filter((b) => b.status.toLowerCase() === 'pending')
      .length,
    confirmed: allBookings.filter((b) => b.status.toLowerCase() === 'confirmed')
      .length,
    completed: allBookings.filter((b) => b.status.toLowerCase() === 'completed')
      .length,
    closed: allBookings.filter((b) => {
      const s = b.status.toLowerCase()
      return s === 'rejected' || s === 'cancelled'
    }).length,
  }

  const filteredBookings = allBookings.filter((booking) => {
    const s = booking.status.toLowerCase()
    if (activeFilter === 'all') return true
    if (activeFilter === 'closed') {
      return s === 'rejected' || s === 'cancelled'
    }
    return s === activeFilter
  })

  const filterTabs: {
    key: StatusFilter
    label: string
    href: string
    count: number
  }[] = [
    { key: 'all', label: 'All', href: '/admin/bookings', count: counts.all },
    {
      key: 'pending',
      label: 'Pending',
      href: '/admin/bookings?status=pending',
      count: counts.pending,
    },
    {
      key: 'confirmed',
      label: 'Confirmed',
      href: '/admin/bookings?status=confirmed',
      count: counts.confirmed,
    },
    {
      key: 'completed',
      label: 'Completed',
      href: '/admin/bookings?status=completed',
      count: counts.completed,
    },
    {
      key: 'closed',
      label: 'Rejected / Cancelled',
      href: '/admin/bookings?status=closed',
      count: counts.closed,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 sm:px-6 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            Bookings Directory
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#EAE6DF]">
            All Booking Requests
          </h1>
        </div>
        <span className="font-mono text-xs font-medium tabular-nums text-[#9E9EA8]">
          {filteredBookings.length}{' '}
          {filteredBookings.length === 1 ? 'booking' : 'bookings'} shown
        </span>
      </div>

      {bookingsResult.error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-4 py-3 text-sm text-[#FB7185]"
        >
          Error loading bookings: {bookingsResult.error.message}
        </div>
      )}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {filterTabs.map((tab) => {
          const isActive = activeFilter === tab.key
          return (
            <Link
              key={tab.key}
              href={tab.href}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#E5B94C]'
                  : 'border-[#2A2A32] bg-[#1C1C21] text-[#9E9EA8] hover:border-[#D4AF37]/40 hover:text-[#EAE6DF]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                  isActive
                    ? 'bg-[#D4AF37]/20 text-[#E5B94C]'
                    : 'bg-[#141416] text-[#9E9EA8]'
                }`}
              >
                {tab.count}
              </span>
            </Link>
          )
        })}
      </div>

      {/* Bookings Table */}
      <section className="overflow-hidden rounded-2xl border border-[#2A2A32] bg-[#1C1C21]">
        {filteredBookings.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#9E9EA8]">
            No bookings match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-[#2A2A32] bg-[#141416]/60 text-[11px] font-semibold uppercase tracking-wider text-[#9E9EA8]">
                <tr>
                  <th className="px-6 py-3.5">Client</th>
                  <th className="px-6 py-3.5">Service &amp; Shoot</th>
                  <th className="px-6 py-3.5">Date &amp; Venue</th>
                  <th className="px-6 py-3.5 text-right">Quoted Total</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A32]">
                {filteredBookings.map((booking) => (
                  <tr
                    key={booking.id}
                    className="transition-colors hover:bg-white/[0.02]"
                  >
                    <td className="px-6 py-5">
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="font-semibold text-[#EAE6DF] transition-colors hover:text-[#E5B94C]"
                      >
                        {booking.client_name}
                      </Link>
                      <p className="mt-0.5 font-mono text-xs text-[#9E9EA8]">
                        {booking.client_email}
                      </p>
                      {booking.client_phone && (
                        <p className="mt-0.5 font-mono text-[11px] text-[#9E9EA8]/80">
                          {booking.client_phone}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-5">
                      <p className="font-semibold text-[#EAE6DF]">
                        {booking.event_title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9E9EA8]">
                        {booking.service_name}
                      </p>
                    </td>
                    <td className="px-6 py-5">
                      <p className="whitespace-nowrap text-[#EAE6DF]">
                        {booking.date_display}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9E9EA8]">
                        {booking.location}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-5 text-right font-mono font-semibold tabular-nums text-[#EAE6DF]">
                      {booking.quoted_total !== null
                        ? formatLkr(booking.quoted_total)
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${getStatusBadgeClass(
                          booking.status
                        )}`}
                      >
                        {booking.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-5 text-right">
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/60 bg-transparent px-4 py-1.5 text-sm text-[#EAE6DF] transition-colors hover:bg-[#D4AF37]/10"
                      >
                        <span>Review &amp; Quote</span>
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#D4AF37] text-[#141416]">
                          <ArrowRight className="h-3 w-3" strokeWidth={2.25} />
                        </span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default function AllBookingsPage({ searchParams }: BookingsPageProps) {
  return (
    <Suspense fallback={<PageLoader label="Loading bookings directory..." />}>
      <AllBookingsContent searchParams={searchParams} />
    </Suspense>
  )
}
