import { Suspense } from 'react'
import Link from 'next/link'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../components/BrandLogo'
import AdminNav from './AdminNav'
import PageLoader from '../components/PageLoader'
import SocialAnalyticsSection, {
  type SocialMetricRow,
} from './SocialAnalyticsSection'

interface AmountRow {
  amount: number | string | null
}

interface NotificationRow {
  id: string
  event_type: string
  title: string
  message: string
  booking_id: string | null
  is_read: boolean
  created_at: string
}

interface RecentBookingRow {
  id: string
  event_title: string | null
  requested_start: string
  location: string
  status: string
  clients: { full_name: string } | { full_name: string }[] | null
  services: { name: string } | { name: string }[] | null
}

function sumAmounts(rows: AmountRow[] | null): number {
  if (!rows) return 0
  return rows.reduce((total, row) => {
    const value = Number(row.amount ?? 0)
    return Number.isFinite(value) ? total + value : total
  }, 0)
}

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

function getClientName(rel: RecentBookingRow['clients']): string {
  if (!rel) return 'Unknown client'
  if (Array.isArray(rel)) return rel[0]?.full_name ?? 'Unknown client'
  return rel.full_name
}

function getServiceName(rel: RecentBookingRow['services']): string {
  if (!rel) return '—'
  if (Array.isArray(rel)) return rel[0]?.name ?? '—'
  return rel.name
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

async function markNotificationRead(formData: FormData) {
  'use server'
  const id = formData.get('notification_id')
  if (typeof id !== 'string' || !id) return

  const serverSupabase = await createClient()
  const {
    data: { user },
  } = await serverSupabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  await serverSupabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id)

  revalidatePath('/admin')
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
    pendingResult,
    confirmedResult,
    paymentsResult,
    expensesResult,
    notificationsResult,
    bookingsResult,
    socialResult,
  ] = await Promise.all([
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'confirmed'),
    supabase.from('payments').select('amount'),
    supabase.from('expenses').select('amount'),
    supabase
      .from('notifications')
      .select('id, event_type, title, message, booking_id, is_read, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('bookings')
      .select(
        'id, event_title, requested_start, location, status, clients(full_name), services(name)'
      )
      .order('created_at', { ascending: false })
      .limit(15),
    admin
      .from('social_metrics')
      .select(
        'id, platform, metric_date, reach, impressions, engagements, followers, profile_visits'
      )
      .order('metric_date', { ascending: true }),
  ])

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

  const pendingCount = pendingResult.count ?? 0
  const confirmedCount = confirmedResult.count ?? 0
  const receivedIncome = sumAmounts(paymentsResult.data as AmountRow[] | null)
  const totalExpenses = sumAmounts(expensesResult.data as AmountRow[] | null)
  const netProfit = receivedIncome - totalExpenses

  const notifications = (notificationsResult.data ?? []) as NotificationRow[]
  const unreadCount = notifications.filter((n) => !n.is_read).length
  const recentBookings = (bookingsResult.data ?? []) as RecentBookingRow[]

  const kpiCards = [
    {
      label: 'Pending Requests',
      value: String(pendingCount),
      description: 'Awaiting custom quotation review',
      href: '/admin/bookings?status=pending',
    },
    {
      label: 'Confirmed Shoots',
      value: String(confirmedCount),
      description: 'Scheduled upcoming sessions',
      href: '/admin/schedule',
    },
    {
      label: 'Received Income (LKR)',
      value: formatLkr(receivedIncome),
      description: 'Total payments collected to date',
      href: '/admin/finance',
    },
    {
      label: 'Net Profit (LKR)',
      value: formatLkr(netProfit),
      description: 'Income less recorded shoot expenses',
      href: '/admin/finance',
    },
  ]

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-stone-200 dark:border-neutral-800/80 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-4">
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
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
                Overview
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                Business Snapshot
              </h2>
            </div>
            <p className="text-sm text-stone-600 dark:text-neutral-400">
              Live figures pulled from bookings, payments, and expenses.
            </p>
          </div>

          <section
            aria-label="Key Performance Indicators"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {kpiCards.map((card) => (
              <Link
                key={card.label}
                href={card.href}
                className="block rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 transition-colors hover:border-amber-400/40"
              >
                <p className="text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                  {card.label}
                </p>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                  {card.value}
                </p>
                <p className="mt-2 text-xs text-stone-500 dark:text-neutral-500">
                  {card.description}
                </p>
              </Link>
            ))}
          </section>
        </div>

        {/* Notifications Panel */}
        <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-stone-200 dark:border-neutral-800/80 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <span className="text-xs text-stone-500 dark:text-neutral-500">Latest 10</span>
          </div>

          {notifications.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-stone-500 dark:text-neutral-500">
              No notifications yet. New booking requests will appear here.
            </div>
          ) : (
            <ul className="divide-y divide-stone-200 dark:divide-neutral-800/80">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={`flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    notification.is_read ? 'opacity-70' : 'bg-amber-400/[0.03]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-label={notification.is_read ? 'Read' : 'Unread'}
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        notification.is_read
                          ? 'bg-neutral-700'
                          : 'bg-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-neutral-100">
                        {notification.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-stone-600 dark:text-neutral-400">
                        {notification.message}
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500 dark:text-neutral-500">
                        {formatColomboDateTime(notification.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {notification.booking_id && (
                      <Link
                        href={`/admin/bookings/${notification.booking_id}`}
                        className="rounded-lg border border-stone-300 dark:border-neutral-700 bg-stone-100 dark:bg-neutral-950/70 px-3 py-1.5 text-xs font-medium text-amber-400 hover:border-amber-400/50 hover:bg-amber-400/10 transition-colors"
                      >
                        Review &amp; Quote &rarr;
                      </Link>
                    )}
                    {!notification.is_read && (
                      <form action={markNotificationRead}>
                        <input
                          type="hidden"
                          name="notification_id"
                          value={notification.id}
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-stone-300 dark:border-neutral-700 bg-stone-100 dark:bg-neutral-950/70 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer"
                        >
                          Mark as read
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Booking Requests Table */}
        <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-stone-200 dark:border-neutral-800/80 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
                Recent Booking Requests
              </h3>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-neutral-500">
                Times shown in Asia/Colombo
              </p>
            </div>
            <Link
              href="/admin/bookings"
              className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
            >
              View All Bookings &rarr;
            </Link>
          </div>

          {recentBookings.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-stone-500 dark:text-neutral-500">
              No booking requests yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 dark:border-neutral-800/80 bg-stone-100/80 dark:bg-neutral-950/40 text-xs uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                  <tr>
                    <th className="px-6 py-3 font-medium">Client</th>
                    <th className="px-6 py-3 font-medium">Service</th>
                    <th className="px-6 py-3 font-medium">Event Date &amp; Time</th>
                    <th className="px-6 py-3 font-medium">Location</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/70">
                  {recentBookings.map((booking) => (
                    <tr
                      key={booking.id}
                      className="hover:bg-neutral-800/30 transition-colors"
                    >
                      <td className="px-6 py-4 font-medium text-stone-900 dark:text-neutral-100 whitespace-nowrap">
                        <Link
                          href={`/admin/bookings/${booking.id}`}
                          className="hover:text-amber-300 transition-colors"
                        >
                          {getClientName(booking.clients)}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-stone-700 dark:text-neutral-300 whitespace-nowrap">
                        {getServiceName(booking.services)}
                      </td>
                      <td className="px-6 py-4 text-stone-700 dark:text-neutral-300 whitespace-nowrap">
                        {formatColomboDateTime(booking.requested_start)}
                      </td>
                      <td className="px-6 py-4 text-stone-600 dark:text-neutral-400">
                        {booking.location}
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
        {/* Social Reach & Analytics Section */}
        <SocialAnalyticsSection metrics={socialMetrics} />
      </main>
    </>
  )
}

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading studio command center..." />}>
        <AdminDashboard />
      </Suspense>
    </div>
  )
}
