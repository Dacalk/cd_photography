import Link from 'next/link'

export default function BookingNotFound() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-20 text-center">
      <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-10 space-y-4">
        <p className="text-xs font-medium uppercase tracking-widest text-[#D4AF37]">
          404 &bull; Not Found
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[#EAE6DF]">
          Booking not found
        </h1>
        <p className="text-sm text-[#9E9EA8]">
          This booking ID does not exist or may have been removed.
        </p>
        <div className="pt-4 flex items-center justify-center gap-3">
          <Link
            href="/admin/bookings"
            className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors"
          >
            Back to All Bookings
          </Link>
          <Link
            href="/admin"
            className="rounded-xl border border-[#2A2A32] bg-[#141416] px-5 py-2.5 text-sm font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 transition-colors"
          >
            Command Center
          </Link>
        </div>
      </div>
    </main>
  )
}
