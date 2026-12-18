import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../../../../components/BrandLogo'
import PrintQuoteButton from './PrintQuoteButton'
import PageLoader from '../../../../components/PageLoader'

interface QuoteSummaryPageProps {
  params: Promise<{ id: string }>
}

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function formatColombo(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(date)
}

async function QuoteSummaryContent({ params }: QuoteSummaryPageProps) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()

  const { data: booking, error: bookingError } = await admin
    .from('bookings')
    .select(
      'id, client_id, service_id, event_title, requested_start, requested_end, location, status'
    )
    .eq('id', id)
    .maybeSingle()

  if (bookingError) {
    console.error('Error fetching booking for quote:', bookingError)
  }

  if (!booking) {
    notFound()
  }

  const [
    clientResult,
    serviceResult,
    quotationResult,
    paymentsResult,
    settingsResult,
  ] = await Promise.all([
      booking.client_id
        ? admin
            .from('clients')
            .select('full_name, email, phone')
            .eq('id', booking.client_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      booking.service_id
        ? admin
            .from('services')
            .select('name')
            .eq('id', booking.service_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      admin
        .from('quotations')
        .select(
          'id, quotation_number, subtotal, discount, total, deposit_required, valid_until, status'
        )
        .eq('booking_id', id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin.from('payments').select('amount').eq('booking_id', id),
      admin
        .from('studio_settings')
        .select(
          'bank_name, account_name, account_number, branch_name, payment_instructions'
        )
        .eq('id', 1)
        .maybeSingle(),
    ])

  const client = clientResult.data
  const service = serviceResult.data
  const quote = quotationResult.data
  const bankDetails = settingsResult.data

  let items: {
    description: string
    quantity: number
    unit_price: number
    line_total: number
  }[] = []

  if (quote) {
    const { data: itemsData } = await admin
      .from('quotation_items')
      .select('description, quantity, unit_price, line_total')
      .eq('quotation_id', quote.id)
    if (itemsData) {
      items = itemsData.map((item) => ({
        description: item.description ?? 'Line Item',
        quantity: Number(item.quantity ?? 1),
        unit_price: Number(item.unit_price ?? 0),
        line_total: Number(
          item.line_total ??
            Number(item.quantity ?? 1) * Number(item.unit_price ?? 0)
        ),
      }))
    }
  }

  const totalPaid = (paymentsResult.data ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0
  )
  const quoteTotal = Number(quote?.total ?? 0)
  const balanceDue = Math.max(0, quoteTotal - totalPaid)

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 print:bg-white print:text-neutral-900">
      <div className="mx-auto max-w-3xl px-6 py-6 flex items-center justify-between gap-4 print:hidden">
        <Link
          href={`/admin/bookings/${id}`}
          className="rounded-lg border border-neutral-800 px-3.5 py-2 text-xs font-medium text-neutral-300 hover:border-amber-400/50 hover:text-amber-300 transition-colors"
        >
          &larr; Back to Booking
        </Link>
        <PrintQuoteButton />
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl border border-neutral-800 bg-white text-neutral-900 p-8 sm:p-10 shadow-2xl print:border-0 print:shadow-none print:p-0">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-neutral-200 pb-6">
          <div className="space-y-2">
            <BrandLogo size="lg" variant="light" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                Photography Quotation
              </h1>
              <p className="mt-1 text-xs text-neutral-500 font-mono">
                {quote?.quotation_number
                  ? `${quote.quotation_number} • `
                  : ''}
                Ref: {booking.id}
              </p>
            </div>
          </div>
          <div className="sm:text-right text-xs text-neutral-600 space-y-1">
            <p>
              <span className="font-semibold text-neutral-800">Status:</span>{' '}
              <span className="capitalize">{booking.status}</span>
            </p>
            {quote?.valid_until && (
              <p>
                <span className="font-semibold text-neutral-800">
                  Valid Until:
                </span>{' '}
                {quote.valid_until}
              </p>
            )}
          </div>
        </header>

        <section className="grid gap-6 sm:grid-cols-2 py-6 border-b border-neutral-200 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Prepared For
            </p>
            <p className="mt-1 font-semibold text-neutral-900">
              {client?.full_name ?? 'Client'}
            </p>
            <p className="text-neutral-600">{client?.email ?? '—'}</p>
            {client?.phone && (
              <p className="text-neutral-600">{client.phone}</p>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Shoot Details
            </p>
            <p className="mt-1 font-semibold text-neutral-900">
              {booking.event_title ?? service?.name ?? 'Photography Shoot'}
            </p>
            <p className="text-neutral-600">
              {formatColombo(booking.requested_start)}
              {booking.requested_end
                ? ` – ${formatColombo(booking.requested_end)}`
                : ''}
            </p>
            <p className="text-neutral-600">{booking.location}</p>
          </div>
        </section>

        {!quote ? (
          <div className="py-12 text-center text-sm text-neutral-500">
            No quotation has been saved for this booking yet. Save a quotation in
            the workspace first.
          </div>
        ) : (
          <>
            <section className="py-6">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b-2 border-neutral-900 text-xs uppercase tracking-wider text-neutral-600">
                    <th className="py-2.5">Description</th>
                    <th className="py-2.5 text-center">Qty</th>
                    <th className="py-2.5 text-right">Unit Price</th>
                    <th className="py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {items.map((item, idx) => (
                    <tr key={`${item.description}-${idx}`}>
                      <td className="py-3 pr-4 font-medium text-neutral-900">
                        {item.description}
                      </td>
                      <td className="py-3 text-center text-neutral-700">
                        {item.quantity}
                      </td>
                      <td className="py-3 text-right text-neutral-700 whitespace-nowrap">
                        {formatLkr(item.unit_price)}
                      </td>
                      <td className="py-3 text-right font-medium text-neutral-900 whitespace-nowrap">
                        {formatLkr(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="border-t border-neutral-200 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>{formatLkr(Number(quote.subtotal ?? 0))}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Discount</span>
                <span>- {formatLkr(Number(quote.discount ?? 0))}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-300 pt-2 text-base font-bold text-neutral-900">
                <span>Total Quote (LKR)</span>
                <span>{formatLkr(quoteTotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-neutral-600 pt-1">
                <span>Required Deposit</span>
                <span>{formatLkr(Number(quote.deposit_required ?? 0))}</span>
              </div>
              {totalPaid > 0 && (
                <>
                  <div className="flex justify-between text-xs text-emerald-700">
                    <span>Paid to Date</span>
                    <span>{formatLkr(totalPaid)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold text-neutral-900">
                    <span>Remaining Balance Due</span>
                    <span>{formatLkr(balanceDue)}</span>
                  </div>
                </>
              )}
            </section>

            {bankDetails?.account_number && (
              <section className="mt-6 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-700 space-y-1.5">
                <p className="font-semibold text-neutral-900 uppercase tracking-wider text-[11px]">
                  Bank Transfer Details (50% Advance Deposit)
                </p>
                <p>
                  <span className="font-medium text-neutral-900">Bank:</span>{' '}
                  {bankDetails.bank_name}
                  {bankDetails.branch_name
                    ? ` (${bankDetails.branch_name})`
                    : ''}
                </p>
                <p>
                  <span className="font-medium text-neutral-900">
                    Account Name:
                  </span>{' '}
                  {bankDetails.account_name}
                </p>
                <p>
                  <span className="font-medium text-neutral-900">
                    Account No:
                  </span>{' '}
                  <span className="font-mono font-semibold text-neutral-900">
                    {bankDetails.account_number}
                  </span>
                </p>
                {bankDetails.payment_instructions && (
                  <p className="pt-1 text-neutral-600 whitespace-pre-wrap">
                    {bankDetails.payment_instructions}
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </article>
    </div>
  )
}

export default function QuoteSummaryPage({ params }: QuoteSummaryPageProps) {
  return (
    <Suspense fallback={<PageLoader label="Loading printable quotation..." />}>
      <QuoteSummaryContent params={params} />
    </Suspense>
  )
}
