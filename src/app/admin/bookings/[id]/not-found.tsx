import Link from 'next/link'
import AdminNav from '../../AdminNav'

export default function BookingNotFound() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <AdminNav />
      <main className="mx-auto max-w-2xl px-6 py-20 text-center">
        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-10 space-y-4">
          <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
            404 &bull; Not Found
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Booking not found
          </h1>
          <p className="text-sm text-stone-600 dark:text-neutral-400">
            This booking ID does not exist or may have been removed.
          </p>
          <div className="pt-4 flex items-center justify-center gap-3">
            <Link
              href="/admin/bookings"
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
            >
              Back to All Bookings
            </Link>
            <Link
              href="/admin"
              className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950 px-5 py-2.5 text-sm font-medium text-stone-800 dark:text-neutral-200 hover:border-neutral-700 transition-colors"
            >
              Command Center
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
