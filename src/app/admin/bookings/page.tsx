import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../../components/BrandLogo'
import AdminNav from '../AdminNav'
import PageLoader from '../../components/PageLoader'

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
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    case 'pending':
      return 'border-amber-400/30 bg-amber-400/10 text-amber-300'
    case 'quoted':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-300'
    case 'completed':
      return 'border-neutral-600 bg-neutral-800/70 text-stone-800 dark:text-neutral-200'
    case 'cancelled':
    case 'rejected':
      return 'border-red-500/30 bg-red-500/10 text-red-300'
    default:
      return 'border-stone-300 dark:border-neutral-700 bg-neutral-800/60 text-stone-700 dark:text-neutral-300'
  }
}

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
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

      <main className="mx-auto max-w-6xl px-6 py-10 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
              Bookings Directory
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
              All Booking Requests
            </h2>
          </div>
          <span className="text-xs text-stone-600 dark:text-neutral-400">
            {filteredBookings.length}{' '}
            {filteredBookings.length === 1 ? 'booking' : 'bookings'} shown
          </span>
        </div>

        {bookingsResult.error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            Error loading bookings: {bookingsResult.error.message}
          </div>
        )}

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.key
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors border ${
                  isActive
                    ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                    : 'border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 text-stone-600 dark:text-neutral-400 hover:text-neutral-100 hover:border-neutral-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    isActive
                      ? 'bg-amber-400/20 text-amber-200'
                      : 'bg-neutral-800 text-stone-600 dark:text-neutral-400'
                  }`}
                >
                  {tab.count}
                </span>
              </Link>
            )
          })}
        </div>

        {/* Bookings Table */}
        <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
          {filteredBookings.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-stone-500 dark:text-neutral-500">
              No bookings match this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 dark:border-neutral-800/80 bg-stone-100/80 dark:bg-neutral-950/40 text-xs uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                  <tr>
                    <th className="px-6 py-3 font-medium">Client</th>
                    <th className="px-6 py-3 font-medium">
                      Service &amp; Shoot
                    </th>
                    <th className="px-6 py-3 font-medium">
                      Date &amp; Venue
                    </th>
                    <th className="px-6 py-3 font-medium text-right">
                      Quoted Total
                    </th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/70">
                  {filteredBookings.map((booking) => (
                    <tr
                      key={booking.id}
                      className="hover:bg-neutral-800/25 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <Link
                          href={`/admin/bookings/${booking.id}`}
                          className="font-medium text-stone-900 dark:text-neutral-100 hover:text-amber-300 transition-colors"
                        >
                          {booking.client_name}
                        </Link>
                        <p className="text-xs text-stone-600 dark:text-neutral-400">
                          {booking.client_email}
                        </p>
                        {booking.client_phone && (
                          <p className="text-xs text-stone-500 dark:text-neutral-500">
                            {booking.client_phone}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-medium text-stone-800 dark:text-neutral-200">
                          {booking.service_name}
                        </p>
                        <p className="text-xs text-stone-600 dark:text-neutral-400">
                          {booking.event_title}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-stone-800 dark:text-neutral-200 whitespace-nowrap">
                          {booking.date_display}
                        </p>
                        <p className="text-xs text-stone-600 dark:text-neutral-400">
                          {booking.location}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-stone-800 dark:text-neutral-200 whitespace-nowrap">
                        {booking.quoted_total !== null
                          ? formatLkr(booking.quoted_total)
                          : '—'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadgeClass(
                            booking.status
                          )}`}
                        >
                          {booking.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <Link
                          href={`/admin/bookings/${booking.id}`}
                          className="inline-flex items-center rounded-lg border border-stone-300 dark:border-neutral-700 bg-stone-100 dark:bg-neutral-950/70 px-3 py-1.5 text-xs font-medium text-amber-400 hover:border-amber-400/50 hover:bg-amber-400/10 transition-colors"
                        >
                          Review &amp; Quote &rarr;
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  )
}

export default function AllBookingsPage({ searchParams }: BookingsPageProps) {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading bookings directory..." />}>
        <AllBookingsContent searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
