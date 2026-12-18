import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '@/app/components/BrandLogo'
import PageLoader from '@/app/components/PageLoader'
import AdminNav from '../AdminNav'
import { createBlankQuotation } from './actions'

function formatLkr(amount: number): string {
  return `LKR ${new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function getStatusBadge(status: string): string {
  switch (status.toLowerCase()) {
    case 'accepted':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
    case 'sent':
      return 'border-amber-500/30 bg-amber-400/15 text-amber-800 dark:text-amber-300'
    default:
      return 'border-stone-300 dark:border-neutral-700 bg-stone-100 dark:bg-neutral-800 text-stone-700 dark:text-neutral-300'
  }
}

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
}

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

  const rows = data ?? []

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-stone-200 dark:border-neutral-800/80 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" aria-label="Charitha Dissanayaka Photography Home">
              <BrandLogo />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                Studio Command Center
              </h1>
              <p className="truncate text-xs text-stone-600 dark:text-neutral-400">
                Signed in as{' '}
                <span className="text-stone-800 dark:text-neutral-200">
                  {user.email}
                </span>
              </p>
            </div>
          </div>

          <form action={signOut}>
            <button
              type="submit"
              className="rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-500 transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </form>
        </div>
      </header>

      <AdminNav />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
              Standalone Proposals
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
              Quotations
            </h2>
          </div>

          <form action={createBlankQuotation}>
            <button
              type="submit"
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer"
            >
              + New Quotation
            </button>
          </form>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-6 text-sm text-amber-800 dark:text-amber-200 space-y-1"
          >
            <p className="font-semibold">
              Quotations table not initialized ({error.message}).
            </p>
            <p className="text-xs opacity-80">
              Run <code className="font-mono">supabase/standalone_quotations.sql</code>{' '}
              in your Supabase SQL Editor, then refresh this page.
            </p>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 p-12 text-center space-y-3">
            <p className="text-base font-medium text-stone-800 dark:text-neutral-200">
              No standalone quotations created yet.
            </p>
            <p className="text-xs text-stone-500 dark:text-neutral-400">
              Click &ldquo;+ New Quotation&rdquo; to create a custom A5
              quotation PDF.
            </p>
          </div>
        ) : (
          <section className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 dark:border-neutral-800 bg-stone-100/80 dark:bg-neutral-950/40 text-xs uppercase tracking-wider text-stone-500 dark:text-neutral-400">
                  <tr>
                    <th className="px-6 py-3 font-medium">Quote #</th>
                    <th className="px-6 py-3 font-medium">Prepared For</th>
                    <th className="px-6 py-3 font-medium">Quote Date</th>
                    <th className="px-6 py-3 font-medium text-right">Total</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/70">
                  {rows.map((q) => (
                    <tr
                      key={q.id}
                      className="hover:bg-stone-50 dark:hover:bg-neutral-800/25 transition-colors"
                    >
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-stone-900 dark:text-neutral-100 whitespace-nowrap">
                        {q.quotation_number}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-medium text-stone-900 dark:text-neutral-100">
                          {q.client_name}
                        </p>
                        {q.client_location && (
                          <p className="text-xs text-stone-500 dark:text-neutral-400">
                            {q.client_location}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-stone-600 dark:text-neutral-300 whitespace-nowrap">
                        {q.quote_date}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-medium text-stone-900 dark:text-neutral-100 whitespace-nowrap">
                        {formatLkr(Number(q.subtotal ?? 0))}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadge(
                            q.status
                          )}`}
                        >
                          {q.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right space-x-2">
                        <Link
                          href={`/admin/quotations/${q.id}`}
                          className="inline-flex items-center rounded-lg border border-stone-300 dark:border-neutral-700 bg-stone-50 dark:bg-neutral-950 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-500/50 transition-colors"
                        >
                          Edit
                        </Link>
                        <Link
                          href={`/admin/quotations/${q.id}/print`}
                          className="inline-flex items-center rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
                        >
                          Print / PDF ↗
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </>
  )
}

export default function QuotationsPage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading quotations..." />}>
        <QuotationsListContent />
      </Suspense>
    </div>
  )
}
