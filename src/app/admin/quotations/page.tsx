import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PageLoader from '@/app/components/PageLoader'
import { createBlankQuotation } from './actions'
import QuotationsDirectoryClient, {
  type QuotationListRow,
} from './QuotationsDirectoryClient'

export const dynamic = 'force-dynamic'

async function QuotationsListContent() {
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
    .select(
      'id, quotation_number, quote_date, client_name, client_location, subtotal, balance_due, status'
    )
    .order('created_at', { ascending: false })

  const rows: QuotationListRow[] = (data ?? []) as QuotationListRow[]

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 sm:px-6 py-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
            Standalone Proposals
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#EAE6DF]">
            Quotations
          </h1>
        </div>

        <form action={createBlankQuotation}>
          <button
            type="submit"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            New Quotation
          </button>
        </form>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 p-6 text-sm text-[#FBBF24] space-y-1"
        >
          <p className="font-semibold">
            Quotations table not initialized ({error.message}).
          </p>
          <p className="text-xs text-[#EAE6DF]/80">
            Run <code className="font-mono">supabase/standalone_quotations.sql</code>{' '}
            in your Supabase SQL Editor, then refresh this page.
          </p>
        </div>
      ) : (
        <QuotationsDirectoryClient rows={rows} />
      )}
    </main>
  )
}

export default function QuotationsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading quotations..." />}>
      <QuotationsListContent />
    </Suspense>
  )
}
