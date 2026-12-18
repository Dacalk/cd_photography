import { Suspense } from 'react'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'
import PageLoader from '../components/PageLoader'
import BookingForm, {
  type BookingServiceOption,
  type StudioBankDetails,
  type UnavailableSlot,
} from './BookingForm'

interface BookPageProps {
  searchParams: Promise<{ service?: string | string[] }>
}

function isFullDayWindow(startIso: string, endIso: string): boolean {
  const startMs = new Date(startIso).getTime()
  const endMs = new Date(endIso).getTime()
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false
  return endMs - startMs >= 20 * 60 * 60 * 1000
}

async function BookingSection({ searchParams }: BookPageProps) {
  const resolvedParams = await searchParams
  const initialServiceId =
    typeof resolvedParams.service === 'string'
      ? resolvedParams.service
      : undefined

  const supabase = await createClient()
  const admin = createAdminClient()
  const nowIso = new Date().toISOString()

  const [servicesResult, confirmedResult, blocksResult, settingsResult] =
    await Promise.all([
      supabase
        .from('services')
        .select('id, name, description')
        .eq('is_active', true)
        .order('created_at', { ascending: true }),
      admin
        .from('bookings')
        .select('id, requested_start, requested_end')
        .eq('status', 'confirmed')
        .gte('requested_end', nowIso),
      admin
        .from('availability_blocks')
        .select('id, starts_at, ends_at, reason')
        .gte('ends_at', nowIso),
      admin
        .from('studio_settings')
        .select(
          'bank_name, account_name, account_number, branch_name, payment_instructions'
        )
        .eq('id', 1)
        .maybeSingle(),
    ])

  const services: BookingServiceOption[] =
    servicesResult.error || !servicesResult.data
      ? []
      : (servicesResult.data as BookingServiceOption[])

  const unavailableSlots: UnavailableSlot[] = []

  for (const row of confirmedResult.data ?? []) {
    if (row.requested_start && row.requested_end) {
      unavailableSlots.push({
        start: row.requested_start,
        end: row.requested_end,
        label: 'Booked',
        isFullDay: isFullDayWindow(row.requested_start, row.requested_end),
      })
    }
  }

  for (const row of blocksResult.data ?? []) {
    if (row.starts_at && row.ends_at) {
      unavailableSlots.push({
        start: row.starts_at,
        end: row.ends_at,
        label: 'Studio Unavailable',
        isFullDay: isFullDayWindow(row.starts_at, row.ends_at),
      })
    }
  }

  unavailableSlots.sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
  )

  const bankDetails: StudioBankDetails | null = settingsResult.data
    ? {
        bank_name: settingsResult.data.bank_name ?? '',
        account_name: settingsResult.data.account_name ?? '',
        account_number: settingsResult.data.account_number ?? '',
        branch_name: settingsResult.data.branch_name ?? '',
        payment_instructions: settingsResult.data.payment_instructions ?? '',
      }
    : null

  return (
    <BookingForm
      services={services}
      initialServiceId={initialServiceId}
      unavailableSlots={unavailableSlots}
      bankDetails={bankDetails}
    />
  )
}

export default function BookPage({ searchParams }: BookPageProps) {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 flex flex-col transition-colors">
      <PublicHeader />

      <main className="flex-1 mx-auto w-full max-w-3xl px-6 py-14 sm:py-20">
        <div className="mb-10">
          <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Custom Quotation
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Request a Shoot
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-stone-600 dark:text-neutral-400">
            Share the details of your graduation, birthday, event, or portrait
            session. We&apos;ll review your requirements and send a tailored
            quotation.
          </p>
        </div>

        <Suspense fallback={<PageLoader label="Loading booking form..." />}>
          <BookingSection searchParams={searchParams} />
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  )
}
