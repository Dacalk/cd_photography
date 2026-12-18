import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from '../../components/BrandLogo'
import AdminNav from '../AdminNav'
import PageLoader from '../../components/PageLoader'
import BankDetailsForm, { type StudioBankDetails } from './BankDetailsForm'

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
}

async function SettingsContent() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const admin = createAdminClient()
  const { data: settingsRow } = await admin
    .from('studio_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  const row = (settingsRow ?? {}) as Record<string, unknown>

  const rawSocialLinks = Array.isArray(row.social_links)
    ? (row.social_links as { id?: string; label?: string; url?: string }[])
        .filter((item) => item && typeof item.url === 'string' && item.url.trim())
        .map((item, idx) => ({
          id: item.id || `social-${idx}`,
          label: item.label || 'Social',
          url: item.url || '',
        }))
    : []

  if (rawSocialLinks.length === 0) {
    if (typeof row.instagram_url === 'string' && row.instagram_url.trim()) {
      rawSocialLinks.push({
        id: 'legacy-instagram',
        label: 'Instagram',
        url: row.instagram_url.trim(),
      })
    }
    if (typeof row.facebook_url === 'string' && row.facebook_url.trim()) {
      rawSocialLinks.push({
        id: 'legacy-facebook',
        label: 'Facebook',
        url: row.facebook_url.trim(),
      })
    }
  }

  const initialDetails: StudioBankDetails = {
    bank_name: typeof row.bank_name === 'string' ? row.bank_name : '',
    account_name: typeof row.account_name === 'string' ? row.account_name : '',
    account_number:
      typeof row.account_number === 'string' ? row.account_number : '',
    branch_name: typeof row.branch_name === 'string' ? row.branch_name : '',
    payment_instructions:
      typeof row.payment_instructions === 'string'
        ? row.payment_instructions
        : '',
    studio_phone: typeof row.studio_phone === 'string' ? row.studio_phone : '',
    studio_email:
      typeof row.studio_email === 'string' && row.studio_email
        ? row.studio_email
        : 'charithadissanayaka5290@gmail.com',
    social_links: rawSocialLinks,
  }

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

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
            Studio Configuration
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Settings
          </h2>
        </div>

        <BankDetailsForm initialDetails={initialDetails} />
      </main>
    </>
  )
}

export default function SettingsPage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100">
      <Suspense fallback={<PageLoader label="Loading studio settings..." />}>
        <SettingsContent />
      </Suspense>
    </div>
  )
}
