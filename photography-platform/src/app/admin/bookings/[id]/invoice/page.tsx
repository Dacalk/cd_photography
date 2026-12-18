import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '@/app/components/PageLoader'
import InvoiceClient, { type InvoiceInitialData } from './InvoiceClient'

interface InvoicePageProps {
  params: Promise<{ id: string }>
}

function formatDdMmYyyy(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('day')}-${get('month')}-${get('year')}`
}

async function InvoiceContent({ params }: InvoicePageProps) {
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
      'id, client_id, service_id, event_title, requested_start, location, created_at'
    )
    .eq('id', id)
    .maybeSingle()

  if (bookingError) {
    console.error('Error fetching booking for invoice:', bookingError)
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
      .select('id, quotation_number, total, deposit_required')
      .eq('booking_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from('payments').select('amount').eq('booking_id', id),
    admin.from('studio_settings').select('*').eq('id', 1).maybeSingle(),
  ])

  const quote = quotationResult.data
  let items: InvoiceInitialData['items'] = []

  if (quote) {
    const { data: itemsData } = await admin
      .from('quotation_items')
      .select('description, quantity, line_total')
      .eq('quotation_id', quote.id)

    if (itemsData && itemsData.length > 0) {
      items = itemsData.map((item, idx) => ({
        id: `item-${idx}`,
        qty: Number(item.quantity ?? 1),
        description: item.description ?? 'Photography Package',
        amount: Number(item.line_total ?? 0),
      }))
    }
  }

  if (items.length === 0) {
    items = [
      {
        id: 'item-0',
        qty: 1,
        description: (
          booking.event_title ||
          serviceResult.data?.name ||
          'INDIVIDUAL PACKAGE'
        ).toUpperCase(),
        amount: Number(quote?.total ?? 0),
      },
    ]
  }

  const totalPaid = (paymentsResult.data ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0
  )
  const settings = (settingsResult.data ?? {}) as Record<
    string,
    string | null | undefined
  >

  const initialData: InvoiceInitialData = {
    bookingId: booking.id,
    invoiceNumber: `INV-${booking.id.slice(0, 6).toUpperCase()}`,
    invoiceDate: formatDdMmYyyy(new Date()),
    sessionDate: formatDdMmYyyy(booking.requested_start),
    clientName: clientResult.data?.full_name ?? 'Valued Client',
    clientLocation: booking.location ?? '',
    clientPhone: clientResult.data?.phone ?? '',
    studioPhone: settings.studio_phone?.trim() || '',
    studioEmail:
      settings.studio_email?.trim() || 'charithadissanayaka5290@gmail.com',
    items,
    advancePaid: totalPaid > 0 ? totalPaid : Number(quote?.deposit_required ?? 0),
    notes: '',
  }

  return <InvoiceClient initialData={initialData} />
}

export default function InvoicePage({ params }: InvoicePageProps) {
  return (
    <Suspense fallback={<PageLoader label="Loading A5 invoice..." />}>
      <InvoiceContent params={params} />
    </Suspense>
  )
}
