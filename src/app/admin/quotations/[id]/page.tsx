import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '@/app/components/PageLoader'
import QuotationEditor, {
  type StandaloneQuotationRecord,
} from './QuotationEditor'
import type { StandaloneQuoteLineItem } from '../actions'

export const dynamic = 'force-dynamic'

interface QuotationDetailPageProps {
  params: Promise<{ id: string }>
}

const DEFAULT_NOTES =
  'Thank you for choosing Charitha Dissanayaka Photography! Edited digital photos will be delivered via Google Drive within 7–10 working days. Please settle the balance upon photo delivery or print collection.'

async function QuotationDetailContent({ params }: QuotationDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('standalone_quotations')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error || !data) {
    notFound()
  }

  const items: StandaloneQuoteLineItem[] = Array.isArray(data.items)
    ? data.items.map((item: Partial<StandaloneQuoteLineItem>, idx: number) => ({
        id: item.id || `item-${idx}`,
        qty: Number(item.qty ?? 1),
        description: item.description ?? 'Photography Service',
        amount: Number(item.amount ?? 0),
      }))
    : [{ id: 'item-0', qty: 1, description: 'INDIVIDUAL PACKAGE', amount: 0 }]

  const record: StandaloneQuotationRecord = {
    id: data.id,
    quotation_number: data.quotation_number,
    quote_date: data.quote_date,
    session_date: data.session_date ?? '',
    valid_until: data.valid_until ?? '',
    client_name: data.client_name,
    client_location: data.client_location ?? '',
    client_phone: data.client_phone ?? '',
    client_email: data.client_email ?? '',
    items,
    advance_amount: Number(data.advance_amount ?? 0),
    notes: data.notes || DEFAULT_NOTES,
    status:
      data.status === 'Sent' || data.status === 'Accepted'
        ? data.status
        : 'Draft',
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6">
      <QuotationEditor initialData={record} />
    </main>
  )
}

export default function QuotationDetailPage({
  params,
}: QuotationDetailPageProps) {
  return (
    <Suspense fallback={<PageLoader label="Loading quotation..." />}>
      <QuotationDetailContent params={params} />
    </Suspense>
  )
}
