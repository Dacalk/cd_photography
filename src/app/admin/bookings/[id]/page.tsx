import { Suspense } from 'react'

export const dynamic = 'force-dynamic'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '../../../components/PageLoader'
import QuotationBuilder, {
  type BookingDetailData,
  type BookingHistoryEntry,
  type BookingPaymentItem,
  type ExistingQuotationData,
} from './QuotationBuilder'

interface BookingDetailPageProps {
  params: Promise<{ id: string }>
}

async function BookingDetailContent({ params }: BookingDetailPageProps) {
  const { id } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()

  const { data: rawBooking, error: bookingError } = await admin
    .from('bookings')
    .select(
      'id, client_id, service_id, event_title, requested_start, requested_end, location, guest_count, requirements, status'
    )
    .eq('id', id)
    .maybeSingle()

  if (bookingError) {
    console.error(
      'Error fetching booking detail:',
      JSON.stringify(bookingError),
      bookingError
    )
    return (
      <div className="rounded-2xl border border-[#FB7185]/30 bg-[#FB7185]/10 p-6 text-sm text-[#FB7185]">
        Failed to load booking details: {bookingError.message}
      </div>
    )
  }

  if (!rawBooking) {
    notFound()
  }

  const [
    clientResult,
    serviceResult,
    historyResult,
    quotationResult,
    paymentsResult,
  ] = await Promise.all([
    rawBooking.client_id
      ? admin
          .from('clients')
          .select('id, full_name, email, phone')
          .eq('id', rawBooking.client_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    rawBooking.service_id
      ? admin
          .from('services')
          .select('id, name')
          .eq('id', rawBooking.service_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    admin
      .from('booking_history')
      .select('id, old_status, new_status, note, changed_at')
      .eq('booking_id', id)
      .order('changed_at', { ascending: false }),
    admin
      .from('quotations')
      .select(
        'id, quotation_number, subtotal, discount, total, deposit_required, valid_until, status'
      )
      .eq('booking_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from('payments')
      .select('id, amount, payment_method, reference_no, notes, paid_at')
      .eq('booking_id', id)
      .order('paid_at', { ascending: false }),
  ])

  if (clientResult.error) {
    console.error(
      'Error fetching client for booking:',
      JSON.stringify(clientResult.error),
      clientResult.error
    )
  }
  if (serviceResult.error) {
    console.error(
      'Error fetching service for booking:',
      JSON.stringify(serviceResult.error),
      serviceResult.error
    )
  }
  if (historyResult.error) {
    console.error(
      'Error fetching booking history:',
      JSON.stringify(historyResult.error),
      historyResult.error
    )
  }
  if (quotationResult.error) {
    console.error(
      'Error fetching quotation:',
      JSON.stringify(quotationResult.error),
      quotationResult.error
    )
  }
  if (paymentsResult.error) {
    console.error(
      'Error fetching payments:',
      JSON.stringify(paymentsResult.error),
      paymentsResult.error
    )
  }

  const rawQuote = quotationResult.data
  let quotationItems: {
    title: string
    description: string
    quantity: number
    unit_price: number
  }[] = []

  if (rawQuote) {
    const { data: itemsData, error: itemsError } = await admin
      .from('quotation_items')
      .select('description, quantity, unit_price')
      .eq('quotation_id', rawQuote.id)

    if (itemsError) {
      console.error(
        'Error fetching quotation items:',
        JSON.stringify(itemsError),
        itemsError
      )
    } else if (itemsData) {
      quotationItems = itemsData.map((item) => {
        const rawDesc = item.description ?? ''
        const sepIndex = rawDesc.indexOf(' — ')
        const title =
          sepIndex !== -1 ? rawDesc.slice(0, sepIndex) : rawDesc || 'Line Item'
        const description =
          sepIndex !== -1 ? rawDesc.slice(sepIndex + 3) : ''
        return {
          title,
          description,
          quantity: Number(item.quantity ?? 1),
          unit_price: Number(item.unit_price ?? 0),
        }
      })
    }
  }

  let paymentSlipUrl: string | null = null
  const legacySlipMatch = rawBooking.requirements?.match(
    /Payment Slip Path:\s*([^\r\n]+)/i
  )
  const modernSlipMatch = rawBooking.requirements?.match(
    /Slip:\s*([^|\r\n\]]+)/i
  )
  if (modernSlipMatch?.[1]) {
    const { data: signedData } = await admin.storage
      .from('booking-slips')
      .createSignedUrl(modernSlipMatch[1].trim(), 3600)
    paymentSlipUrl = signedData?.signedUrl ?? null
  } else if (legacySlipMatch?.[1]) {
    const { data: signedData } = await admin.storage
      .from('payment-slips')
      .createSignedUrl(legacySlipMatch[1].trim(), 3600)
    paymentSlipUrl = signedData?.signedUrl ?? null
  }

  const booking: BookingDetailData = {
    id: rawBooking.id,
    event_title: rawBooking.event_title,
    requested_start: rawBooking.requested_start,
    requested_end: rawBooking.requested_end,
    confirmed_start: rawBooking.requested_start,
    confirmed_end: rawBooking.requested_end,
    location: rawBooking.location,
    guest_count: rawBooking.guest_count,
    requirements: rawBooking.requirements,
    payment_slip_url: paymentSlipUrl,
    status: rawBooking.status,
    admin_notes: null,
    client: {
      full_name: clientResult.data?.full_name ?? 'Unknown client',
      email: clientResult.data?.email ?? '—',
      phone: clientResult.data?.phone ?? null,
    },
    service_name: serviceResult.data?.name ?? 'Photography Service',
  }

  const quotation: ExistingQuotationData | null = rawQuote
    ? {
        id: rawQuote.id,
        discount_amount: Number(rawQuote.discount ?? 0),
        deposit_required: Number(rawQuote.deposit_required ?? 0),
        total_amount: Number(rawQuote.total ?? 0),
        valid_until: rawQuote.valid_until,
        notes: null,
        status: rawQuote.status,
        items: quotationItems,
      }
    : null

  const history: BookingHistoryEntry[] = (historyResult.data ?? []).map(
    (entry) => ({
      id: entry.id,
      old_status: entry.old_status,
      new_status: entry.new_status,
      note: entry.note,
      created_at: entry.changed_at,
    })
  )

  const payments: BookingPaymentItem[] = (paymentsResult.data ?? []).map(
    (p) => ({
      id: p.id,
      amount: Number(p.amount ?? 0),
      payment_method: p.payment_method,
      reference_no: p.reference_no,
      notes: p.notes,
      paid_at: p.paid_at,
    })
  )

  return (
    <QuotationBuilder
      booking={booking}
      quotation={quotation}
      history={history}
      payments={payments}
    />
  )
}

export default function BookingDetailPage({ params }: BookingDetailPageProps) {
  return (
    <main className="w-full max-w-none px-6 py-8 lg:px-8">
      <Suspense fallback={<PageLoader label="Loading booking details..." />}>
        <BookingDetailContent params={params} />
      </Suspense>
    </main>
  )
}
