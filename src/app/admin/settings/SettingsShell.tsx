'use client'

import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  Mail,
  Moon,
  Package,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  Type,
  Upload,
  User,
  X,
} from 'lucide-react'
import { useTheme } from '@/app/components/ThemeProvider'
import { createClient as createBrowserSupabase } from '@/app/lib/supabase/client'
import { STUDIO_DEFAULTS } from '@/lib/studio-defaults'
import {
  deleteSessionPackage,
  saveSessionPackage,
  saveStudioSettingsSection,
  uploadPackageCover,
} from './actions'

export interface SettingsInitialData {
  // Bank & Payments
  bank_name: string
  account_name: string
  account_number: string
  branch_name: string
  payment_instructions: string
  // Contact & Socials
  contact_phone: string
  contact_email: string
  contact_address: string
  google_maps_url: string
  social_links: { id: string; label: string; url: string }[]
  // Landing Page Content
  hero_eyebrow: string
  hero_headline: string
  hero_subtitle: string
  hero_primary_cta: string
  hero_secondary_cta: string
  about_heading: string
  about_bio: string
  portfolio_heading: string
  closing_cta_headline: string
  section_visibility: {
    announcement_bar: boolean
    client_reviews: boolean
    pay_balance_button: boolean
    stats_ticker: boolean
  }
  // Moving Text & Tickers
  marquee_enabled: boolean
  marquee_mode: 'ltr' | 'rtl' | 'typewriter'
  marquee_phrases: string[]
  ticker_speed: 'slow' | 'normal' | 'fast'
  ticker_items: string[]
  // Email & Notifications
  email_from_name: string
  email_from_address: string
  email_reply_to: string
  email_triggers: Record<string, boolean>
  email_templates: Record<string, { subject: string; body: string }>
  // Invoices, Quotations & SEO
  invoice_prefix: string
  quotation_prefix: string
  quotation_validity_days: number
  a5_footer_notes: string
  studio_logo_url: string
  site_title: string
  meta_description: string
  ga_id: string
  meta_pixel_id: string
  og_image_url: string
  maintenance_mode: boolean
  // Meta & Profile
  meta_last_synced_at: string | null
  meta_sync_status: string | null
  display_name: string
  admin_email: string
  avatar_url: string
}

export interface PackageRow {
  id: string
  slug: string
  name: string
  subtitle: string | null
  category: string
  description: string | null
  index_badge: string | null
  corner_badge: string | null
  cover_image_url: string | null
  modal_section_label: string
  modal_delivery_tag: string
  modal_helper_text: string
  scope_options: string[]
  location_label: string
  location_region_tag: string
  location_placeholder: string
  quick_pick_locations: string[]
  quotation_label: string
  quotation_subtext: string
  cta_label: string
  price_lkr: number | null
  show_price: boolean
  unlimited_edited_photos: boolean
  features: string[]
  is_active: boolean
  sort_order: number
}

interface EnvStatus {
  supabase: boolean
  resend: boolean
  meta: boolean
  vercel: boolean
}

const TABS = [
  { id: 'bank', label: 'Bank & Payments', icon: CreditCard },
  { id: 'contact', label: 'Contact & Socials', icon: Globe },
  { id: 'landing', label: 'Landing Page Content', icon: LayoutTemplate },
  { id: 'tickers', label: 'Moving Text & Tickers', icon: Type },
  { id: 'packages', label: 'Session Packages', icon: Package },
  { id: 'email', label: 'Email & Notifications', icon: Mail },
  { id: 'invoices', label: 'Invoices, Quotations & SEO', icon: FileText },
  { id: 'account', label: 'Account Manager', icon: User },
] as const

type TabId = (typeof TABS)[number]['id']

function parseTabParam(raw: string | null): TabId {
  const normalized = raw === 'seo' ? 'invoices' : raw
  return TABS.some((t) => t.id === normalized)
    ? (normalized as TabId)
    : 'bank'
}

const EMAIL_TRIGGER_LABELS: { key: string; label: string }[] = [
  { key: 'booking_received', label: 'Booking Received' },
  { key: 'booking_confirmed', label: 'Booking Confirmed' },
  { key: 'quotation_sent', label: 'Quotation Sent' },
  { key: 'payment_received', label: 'Payment Received' },
  { key: 'review_request', label: 'Review Request' },
]

const ADMIN_SECTION_OPTIONS: { id: string; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'bookings', label: 'All Bookings' },
  { id: 'quotations', label: 'Quotations' },
  { id: 'schedule', label: 'Schedule & Availability' },
  { id: 'finance', label: 'Payments & Expenses' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'feedbacks', label: 'Client Feedbacks' },
  { id: 'settings', label: 'Settings' },
]

const inputCls =
  'min-h-10 w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70'
const labelCls =
  'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9EA8]'

export default function SettingsShell({
  initialData,
  initialPackages,
  packagesError,
  envStatus,
  galleryPhotos = [],
  isOwner = false,
}: {
  initialData: SettingsInitialData
  initialPackages: PackageRow[]
  packagesError?: string | null
  envStatus: EnvStatus
  galleryPhotos?: { id: string; title: string; url: string }[]
  isOwner?: boolean
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { theme, toggleTheme } = useTheme()
  const [isPending, startTransition] = useTransition()

  const activeTab = parseTabParam(searchParams.get('tab'))
  const [data, setData] = useState<SettingsInitialData>(initialData)
  const [dirty, setDirty] = useState(false)
  const [toast, setToast] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Phrases & ticker inputs
  const [newPhrase, setNewPhrase] = useState('')
  const [newTickerItem, setNewTickerItem] = useState('')

  // Email template & test
  const [selectedTemplate, setSelectedTemplate] = useState('booking_received')
  const [testRecipient, setTestRecipient] = useState('')
  const [sendingTest, setSendingTest] = useState(false)

  // Meta sync, email & password
  const [syncingMeta, setSyncingMeta] = useState(false)
  const [newEmail, setNewEmail] = useState(initialData.admin_email || '')
  const [updatingEmail, setUpdatingEmail] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Team management
  const [teamMembers, setTeamMembers] = useState<
    {
      id: string
      email: string
      fullName: string
      role: string
      isOwner?: boolean
      allowedSections: string[]
      isCurrentUser?: boolean
    }[]
  >([])
  const [teamLoading, setTeamLoading] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitePassword, setInvitePassword] = useState('')
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string
    password: string
  } | null>(null)
  const [inviteSections, setInviteSections] = useState<string[]>([
    'overview',
    'bookings',
    'gallery',
  ])
  const [invitingMember, setInvitingMember] = useState(false)

  useEffect(() => {
    if (activeTab !== 'account' || !isOwner) return
    void loadTeamMembers()
  }, [activeTab, isOwner])

  async function loadTeamMembers() {
    setTeamLoading(true)
    try {
      const res = await fetch('/api/admin/team')
      if (!res.ok) return
      const json = await res.json()
      if (Array.isArray(json.members)) {
        setTeamMembers(json.members)
      }
    } catch {
      // ignore
    } finally {
      setTeamLoading(false)
    }
  }

  async function handleEmailUpdate() {
    const trimmed = newEmail.trim().toLowerCase()
    if (!trimmed || !trimmed.includes('@')) {
      showToast('error', 'Please enter a valid email address.')
      return
    }
    if (trimmed === data.admin_email.toLowerCase()) {
      showToast('error', 'Enter a different email address to change.')
      return
    }
    setUpdatingEmail(true)
    try {
      const sb = createBrowserSupabase()
      const { error } = await sb.auth.updateUser({ email: trimmed })
      if (error) {
        showToast('error', error.message)
      } else {
        showToast(
          'success',
          'Confirmation email sent. Check your inbox to complete the email change.'
        )
      }
    } catch {
      showToast('error', 'Could not update email.')
    } finally {
      setUpdatingEmail(false)
    }
  }

  async function handleInviteMember() {
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      showToast('error', 'Please enter a valid email address.')
      return
    }
    if (inviteSections.length === 0) {
      showToast('error', 'Select at least one section for this member.')
      return
    }
    setInvitingMember(true)
    try {
      const res = await fetch('/api/admin/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: inviteName.trim(),
          email: inviteEmail.trim(),
          password: invitePassword.trim() || undefined,
          allowedSections: inviteSections,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showToast('error', json.error || 'Could not create member.')
      } else {
        setInviteName('')
        setInviteEmail('')
        setInvitePassword('')
        if (json.credentials) {
          setCreatedCredentials(json.credentials)
        }
        showToast('success', `Member created: ${json.member?.email}. Share the password manually.`)
        void loadTeamMembers()
      }
    } catch {
      showToast('error', 'Network error while inviting member.')
    } finally {
      setInvitingMember(false)
    }
  }

  async function handleRemoveMember(id: string) {
    try {
      const res = await fetch(`/api/admin/team?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showToast('error', json.error || 'Could not remove member.')
      } else {
        setTeamMembers((prev) => prev.filter((m) => m.id !== id))
        showToast('success', 'Team member removed.')
      }
    } catch {
      showToast('error', 'Network error while removing member.')
    }
  }

  // Package modal
  const [editingPkg, setEditingPkg] = useState<Partial<PackageRow> | null>(null)
  const [pkgFeaturesText, setPkgFeaturesText] = useState('')
  const [pkgScopeText, setPkgScopeText] = useState('')
  const [newScopeOption, setNewScopeOption] = useState('')
  const [pkgLocationsText, setPkgLocationsText] = useState('')
  const [uploadingCover, setUploadingCover] = useState(false)
  const [showGalleryPicker, setShowGalleryPicker] = useState(false)

  function patch<K extends keyof SettingsInitialData>(
    key: K,
    value: SettingsInitialData[K]
  ) {
    setData((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
  }

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text })
    window.setTimeout(() => setToast(null), 4000)
  }

  function handleSaveCurrentTab() {
    startTransition(async () => {
      let res
      switch (activeTab) {
        case 'bank':
          res = await saveStudioSettingsSection(
            'bank_payments',
            'Updated bank & payment settings',
            {
              bank_name: data.bank_name,
              account_name: data.account_name,
              account_number: data.account_number,
              branch_name: data.branch_name || null,
              payment_instructions: data.payment_instructions || null,
            }
          )
          break
        case 'contact':
          res = await saveStudioSettingsSection(
            'contact_socials',
            'Updated contact & social links',
            {
              studio_phone: data.contact_phone || null,
              studio_email: data.contact_email || null,
              contact_address: data.contact_address || null,
              google_maps_url: data.google_maps_url || null,
              social_links: data.social_links,
            }
          )
          break
        case 'landing':
          res = await saveStudioSettingsSection(
            'landing_content',
            'Updated landing page content & section visibility',
            {
              hero_eyebrow: data.hero_eyebrow,
              hero_headline: data.hero_headline,
              hero_subtitle: data.hero_subtitle,
              hero_primary_cta: data.hero_primary_cta,
              hero_secondary_cta: data.hero_secondary_cta,
              about_heading: data.about_heading,
              about_bio: data.about_bio,
              portfolio_heading: data.portfolio_heading,
              closing_cta_headline: data.closing_cta_headline,
              section_visibility: data.section_visibility,
            }
          )
          break
        case 'tickers':
          res = await saveStudioSettingsSection(
            'moving_tickers',
            'Updated marquee & ticker configuration',
            {
              marquee_enabled: data.marquee_enabled,
              marquee_mode: data.marquee_mode,
              marquee_phrases: data.marquee_phrases,
              ticker_speed: data.ticker_speed,
              ticker_items: data.ticker_items,
            }
          )
          break
        case 'email':
          res = await saveStudioSettingsSection(
            'email_notifications',
            'Updated email sender, triggers & templates',
            {
              email_from_name: data.email_from_name,
              email_from_address: data.email_from_address,
              email_reply_to: data.email_reply_to,
              email_triggers: data.email_triggers,
              email_templates: data.email_templates,
            }
          )
          break
        case 'invoices':
          res = await saveStudioSettingsSection(
            'invoices_seo',
            'Updated invoice defaults, SEO metadata & maintenance mode',
            {
              invoice_prefix: data.invoice_prefix,
              quotation_prefix: data.quotation_prefix,
              quotation_validity_days: Number(data.quotation_validity_days) || 14,
              a5_footer_notes: data.a5_footer_notes,
              studio_logo_url: data.studio_logo_url,
              site_title: data.site_title,
              meta_description: data.meta_description,
              ga_id: data.ga_id,
              meta_pixel_id: data.meta_pixel_id,
              og_image_url: data.og_image_url,
              maintenance_mode: data.maintenance_mode,
            }
          )
          break
        default:
          setDirty(false)
          return
      }

      if (res.success) {
        setDirty(false)
        showToast('success', res.message)
        router.refresh()
      } else {
        showToast('error', res.error)
      }
    })
  }

  async function handleSendTestEmail() {
    setSendingTest(true)
    try {
      const res = await fetch('/api/admin/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trigger: 'test',
          to: testRecipient.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showToast('error', json.error || 'Test email failed.')
      } else {
        showToast('success', `Test email sent to ${json.to}.`)
      }
    } catch {
      showToast('error', 'Network error while sending test email.')
    } finally {
      setSendingTest(false)
    }
  }

  async function handleMetaSync() {
    setSyncingMeta(true)
    try {
      const res = await fetch('/api/admin/meta-sync', { method: 'POST' })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        showToast('error', json.error || 'Meta sync failed.')
      } else {
        patch('meta_sync_status', json.status ?? 'connected')
        patch('meta_last_synced_at', json.syncedAt ?? new Date().toISOString())
        setDirty(false)
        showToast('success', `Meta Graph API synced (${json.status}).`)
        router.refresh()
      }
    } catch {
      showToast('error', 'Network error during Meta sync.')
    } finally {
      setSyncingMeta(false)
    }
  }

  async function handlePasswordUpdate() {
    if (!newPassword || newPassword.length < 6) {
      showToast('error', 'Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match.')
      return
    }
    try {
      const sb = createBrowserSupabase()
      const { error } = await sb.auth.updateUser({ password: newPassword })
      if (error) {
        showToast('error', error.message)
      } else {
        setNewPassword('')
        setConfirmPassword('')
        showToast('success', 'Password updated successfully.')
      }
    } catch {
      showToast('error', 'Could not update password.')
    }
  }

  function handleSavePkg() {
    if (!editingPkg) return
    startTransition(async () => {
      const res = await saveSessionPackage({
        id: editingPkg.id,
        slug: editingPkg.slug ?? '',
        name: editingPkg.name ?? '',
        subtitle: editingPkg.subtitle ?? '',
        category: editingPkg.category ?? 'graduation',
        description: editingPkg.description ?? '',
        index_badge: editingPkg.index_badge ?? '',
        corner_badge: editingPkg.corner_badge ?? '',
        cover_image_url: editingPkg.cover_image_url ?? '',
        modal_section_label:
          editingPkg.modal_section_label ?? '01. PACKAGE FORMAT',
        modal_delivery_tag:
          editingPkg.modal_delivery_tag ?? 'Full Coverage • Digital Delivery',
        modal_helper_text:
          editingPkg.modal_helper_text ??
          "Dial in your format & location right here—we'll tailor the quote to match.",
        scope_options: pkgScopeText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        location_label: editingPkg.location_label ?? '02. SHOOT LOCATION',
        location_region_tag:
          editingPkg.location_region_tag ?? 'Anywhere in Sri Lanka • +05:30',
        location_placeholder:
          editingPkg.location_placeholder ??
          'Type any venue, campus, or city in Sri Lanka...',
        quick_pick_locations: pkgLocationsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        quotation_label: editingPkg.quotation_label ?? 'Custom Quote',
        quotation_subtext:
          editingPkg.quotation_subtext ??
          'Continue to pre-fill your booking request',
        cta_label: editingPkg.cta_label ?? 'Request a Shoot',
        price_lkr: editingPkg.price_lkr ?? null,
        show_price: Boolean(editingPkg.show_price),
        unlimited_edited_photos: Boolean(editingPkg.unlimited_edited_photos),
        features: pkgFeaturesText
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean),
        is_active: editingPkg.is_active !== false,
        sort_order: Number(editingPkg.sort_order ?? 0),
      })
      if (res.success) {
        setEditingPkg(null)
        showToast('success', res.message)
        router.refresh()
      } else {
        showToast('error', res.error)
      }
    })
  }

  const activeTpl = data.email_templates[selectedTemplate] ?? {
    subject: '',
    body: '',
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Persistent Header */}
      <header className="flex flex-col gap-4 border-b border-[#2A2A32] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/admin"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#2A2A32] bg-[#1C1C21] px-3 text-xs font-medium text-[#9E9EA8] transition-colors hover:border-[#D4AF37]/50 hover:text-[#EAE6DF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Studio Overview
            </Link>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                dirty
                  ? 'border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FBBF24]'
                  : 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
              }`}
            >
              • {dirty ? 'Unsaved changes' : 'All changes saved'}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAE6DF]">
            Studio Settings
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#2A2A32] bg-[#1C1C21] text-[#EAE6DF] hover:border-[#D4AF37]/50 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#D4AF37]" />
            ) : (
              <Moon className="h-4 w-4 text-[#D4AF37]" />
            )}
          </button>

          <Link
            href="/"
            target="_blank"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#2A2A32] bg-[#1C1C21] px-3.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/50 hover:text-[#E5B94C]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Public Site
          </Link>

          <button
            type="button"
            disabled={isPending || activeTab === 'packages' || activeTab === 'account'}
            onClick={handleSaveCurrentTab}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#141416] transition-colors hover:bg-[#E5B94C] disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          role="alert"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            toast.type === 'success'
              ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
              : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast.text}
        </div>
      )}

      {/* Tab 1: Bank & Payments */}
      {activeTab === 'bank' && (
        <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#EAE6DF]">
            Bank & Payment Details
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Bank Name</label>
              <input
                className={inputCls}
                value={data.bank_name}
                onChange={(e) => patch('bank_name', e.target.value)}
                placeholder="e.g. Commercial Bank of Ceylon"
              />
            </div>
            <div>
              <label className={labelCls}>Account Holder Name</label>
              <input
                className={inputCls}
                value={data.account_name}
                onChange={(e) => patch('account_name', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Account Number</label>
              <input
                className={`${inputCls} font-mono tabular-nums`}
                value={data.account_number}
                onChange={(e) => patch('account_number', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Branch Name</label>
              <input
                className={inputCls}
                value={data.branch_name}
                onChange={(e) => patch('branch_name', e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Payment Instructions</label>
            <textarea
              rows={3}
              className={`${inputCls} py-2.5`}
              value={data.payment_instructions}
              onChange={(e) => patch('payment_instructions', e.target.value)}
            />
          </div>
        </section>
      )}

      {/* Tab 2: Contact & Socials */}
      {activeTab === 'contact' && (
        <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-6">
          <h2 className="text-base font-semibold text-[#EAE6DF]">
            Contact & Social Links
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Contact Phone</label>
              <input
                className={inputCls}
                value={data.contact_phone}
                onChange={(e) => patch('contact_phone', e.target.value)}
                placeholder="+94 7X XXX XXXX"
              />
            </div>
            <div>
              <label className={labelCls}>Contact Email</label>
              <input
                className={inputCls}
                value={data.contact_email}
                onChange={(e) => patch('contact_email', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Studio Address</label>
              <input
                className={inputCls}
                value={data.contact_address}
                onChange={(e) => patch('contact_address', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Google Maps URL</label>
              <input
                className={inputCls}
                value={data.google_maps_url}
                onChange={(e) => patch('google_maps_url', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-[#2A2A32] pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#EAE6DF]">
                Social Links
              </h3>
              <button
                type="button"
                onClick={() =>
                  patch('social_links', [
                    ...data.social_links,
                    { id: crypto.randomUUID(), label: 'Instagram', url: '' },
                  ])
                }
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#D4AF37] px-3 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Social
              </button>
            </div>
            {data.social_links.map((item, idx) => (
              <div key={item.id} className="flex flex-wrap gap-2 items-center">
                <input
                  className={`${inputCls} sm:w-40`}
                  value={item.label}
                  onChange={(e) => {
                    const next = [...data.social_links]
                    next[idx] = { ...item, label: e.target.value }
                    patch('social_links', next)
                  }}
                  placeholder="Platform"
                />
                <input
                  className={`${inputCls} flex-1`}
                  value={item.url}
                  onChange={(e) => {
                    const next = [...data.social_links]
                    next[idx] = { ...item, url: e.target.value }
                    patch('social_links', next)
                  }}
                  placeholder="https://..."
                />
                <button
                  type="button"
                  aria-label="Remove social link"
                  onClick={() =>
                    patch(
                      'social_links',
                      data.social_links.filter((s) => s.id !== item.id)
                    )
                  }
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185] hover:bg-[#FB7185]/20 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab 3: Landing Page Content */}
      {activeTab === 'landing' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#EAE6DF]">
                Hero Section
              </h2>
              <button
                type="button"
                onClick={() => {
                  setData((prev) => ({
                    ...prev,
                    hero_eyebrow: STUDIO_DEFAULTS.hero_eyebrow,
                    hero_headline: STUDIO_DEFAULTS.hero_headline,
                    hero_subtitle: STUDIO_DEFAULTS.hero_subtitle,
                    hero_primary_cta: STUDIO_DEFAULTS.hero_primary_cta,
                    hero_secondary_cta: STUDIO_DEFAULTS.hero_secondary_cta,
                    about_heading: STUDIO_DEFAULTS.about_heading,
                    about_bio: STUDIO_DEFAULTS.about_bio,
                    portfolio_heading: STUDIO_DEFAULTS.portfolio_heading,
                    closing_cta_headline: STUDIO_DEFAULTS.closing_cta_headline,
                  }))
                  setDirty(true)
                  showToast('success', 'Loaded default site copy. Click Save Changes to persist.')
                }}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 text-xs font-medium text-[#E5B94C] hover:bg-[#D4AF37]/20 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset to Current Site Defaults
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Hero Eyebrow</label>
                <input
                  className={inputCls}
                  value={data.hero_eyebrow}
                  onChange={(e) => patch('hero_eyebrow', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Hero Headline</label>
                <input
                  className={inputCls}
                  value={data.hero_headline}
                  onChange={(e) => patch('hero_headline', e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Hero Subtitle</label>
                <textarea
                  rows={2}
                  className={`${inputCls} py-2`}
                  value={data.hero_subtitle}
                  onChange={(e) => patch('hero_subtitle', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Primary CTA</label>
                <input
                  className={inputCls}
                  value={data.hero_primary_cta}
                  onChange={(e) => patch('hero_primary_cta', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Secondary CTA</label>
                <input
                  className={inputCls}
                  value={data.hero_secondary_cta}
                  onChange={(e) => patch('hero_secondary_cta', e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              About, Portfolio & Closing CTA
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>About Heading</label>
                <input
                  className={inputCls}
                  value={data.about_heading}
                  onChange={(e) => patch('about_heading', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Portfolio Heading</label>
                <input
                  className={inputCls}
                  value={data.portfolio_heading}
                  onChange={(e) => patch('portfolio_heading', e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>About Bio</label>
                <textarea
                  rows={3}
                  className={`${inputCls} py-2`}
                  value={data.about_bio}
                  onChange={(e) => patch('about_bio', e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Closing CTA Headline</label>
                <input
                  className={inputCls}
                  value={data.closing_cta_headline}
                  onChange={(e) => patch('closing_cta_headline', e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              Show / Hide Sections
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['announcement_bar', 'Announcement Bar'],
                  ['client_reviews', 'Client Reviews'],
                  ['pay_balance_button', 'Pay Balance Button'],
                  ['stats_ticker', 'Stats & Highlights Ticker'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2A2A32] bg-[#141416] px-4 py-3 text-sm text-[#EAE6DF]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={data.section_visibility[key]}
                    onChange={(e) =>
                      patch('section_visibility', {
                        ...data.section_visibility,
                        [key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 4: Moving Text & Tickers */}
      {activeTab === 'tickers' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Left: Top Announcement Marquee */}
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#EAE6DF]">
                Top Announcement Marquee
              </h2>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#EAE6DF]">
                <input
                  type="checkbox"
                  checked={data.marquee_enabled}
                  onChange={(e) => patch('marquee_enabled', e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                Enabled
              </label>
            </div>

            <div className="rounded-full bg-[#EAE6DF] px-4 py-2 text-center text-xs font-semibold text-[#141416]">
              {data.marquee_phrases.join('  •  ') || 'Preview phrase'}
            </div>

            <div>
              <label className={labelCls}>Mode</label>
              <select
                className={inputCls}
                value={data.marquee_mode}
                onChange={(e) =>
                  patch(
                    'marquee_mode',
                    e.target.value as 'ltr' | 'rtl' | 'typewriter'
                  )
                }
              >
                <option value="ltr">Left to Right</option>
                <option value="rtl">Right to Left</option>
                <option value="typewriter">Typewriter</option>
              </select>
            </div>

            <div className="flex gap-2">
              <input
                className={inputCls}
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                placeholder="Add phrase..."
              />
              <button
                type="button"
                onClick={() => {
                  const v = newPhrase.trim()
                  if (!v) return
                  patch('marquee_phrases', [...data.marquee_phrases, v])
                  setNewPhrase('')
                }}
                className="shrink-0 rounded-xl bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
              >
                + Add Phrase
              </button>
            </div>

            <ul className="space-y-2">
              {data.marquee_phrases.map((phrase, idx) => (
                <li
                  key={`${phrase}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 text-xs text-[#EAE6DF]"
                >
                  <span className="truncate">{phrase}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move up"
                      onClick={() => {
                        const next = [...data.marquee_phrases]
                        ;[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]
                        patch('marquee_phrases', next)
                      }}
                      className="rounded-lg p-1 text-[#9E9EA8] hover:text-[#EAE6DF] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete phrase"
                      onClick={() =>
                        patch(
                          'marquee_phrases',
                          data.marquee_phrases.filter((_, i) => i !== idx)
                        )
                      }
                      className="rounded-lg p-1 text-[#FB7185] hover:bg-[#FB7185]/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Right: Stats & Highlights Ticker */}
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#EAE6DF]">
                Stats & Highlights Ticker
              </h2>
              <select
                className="rounded-lg border border-[#2A2A32] bg-[#141416] px-2.5 py-1 text-xs text-[#EAE6DF]"
                value={data.ticker_speed}
                onChange={(e) =>
                  patch(
                    'ticker_speed',
                    e.target.value as 'slow' | 'normal' | 'fast'
                  )
                }
              >
                <option value="slow">Slow</option>
                <option value="normal">Normal</option>
                <option value="fast">Fast</option>
              </select>
            </div>

            <div className="rounded-xl border border-[#2A2A32] bg-[#141416] px-4 py-2.5 text-center text-xs font-medium text-[#EAE6DF]">
              {data.ticker_items.length > 0
                ? data.ticker_items.map((item, i) => (
                    <span key={i}>
                      {i > 0 && <span className="mx-2 text-[#D4AF37]">•</span>}
                      {item}
                    </span>
                  ))
                : 'No ticker items'}
            </div>

            <div className="flex gap-2">
              <input
                className={inputCls}
                value={newTickerItem}
                onChange={(e) => setNewTickerItem(e.target.value)}
                placeholder="Add highlight item..."
              />
              <button
                type="button"
                onClick={() => {
                  const v = newTickerItem.trim()
                  if (!v) return
                  patch('ticker_items', [...data.ticker_items, v])
                  setNewTickerItem('')
                }}
                className="shrink-0 rounded-xl bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
              >
                + Add Item
              </button>
            </div>

            <ul className="space-y-2">
              {data.ticker_items.map((item, idx) => (
                <li
                  key={`${item}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#2A2A32] bg-[#141416] px-3 py-2 text-xs text-[#EAE6DF]"
                >
                  <span className="truncate">{item}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move up"
                      onClick={() => {
                        const next = [...data.ticker_items]
                        ;[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]
                        patch('ticker_items', next)
                      }}
                      className="rounded-lg p-1 text-[#9E9EA8] hover:text-[#EAE6DF] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete item"
                      onClick={() =>
                        patch(
                          'ticker_items',
                          data.ticker_items.filter((_, i) => i !== idx)
                        )
                      }
                      className="rounded-lg p-1 text-[#FB7185] hover:bg-[#FB7185]/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* Tab 5: Session Packages */}
      {activeTab === 'packages' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              Session Packages
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditingPkg({
                  name: '',
                  slug: '',
                  subtitle: '',
                  category: 'graduation',
                  description: '',
                  index_badge: '',
                  corner_badge: '',
                  cover_image_url: '',
                  modal_section_label: '01. PACKAGE FORMAT',
                  modal_delivery_tag: 'Full Coverage • Digital Delivery',
                  modal_helper_text:
                    "Dial in your format & location right here—we'll tailor the quote to match.",
                  location_label: '02. SHOOT LOCATION',
                  location_region_tag: 'Anywhere in Sri Lanka • +05:30',
                  location_placeholder:
                    'Type any venue, campus, or city in Sri Lanka...',
                  quotation_label: 'Custom Quote',
                  quotation_subtext: 'Continue to pre-fill your booking request',
                  cta_label: 'Request a Shoot',
                  price_lkr: null,
                  show_price: false,
                  unlimited_edited_photos: true,
                  is_active: true,
                  sort_order: initialPackages.length + 1,
                })
                setPkgFeaturesText('')
                setPkgScopeText('')
                setPkgLocationsText('BMICH, NSBM, Galle Face, Kandy, Ella')
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Package
            </button>
          </div>

          {packagesError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/10 px-4 py-3 text-sm text-[#FB7185]"
            >
              <p className="font-semibold">
                Failed to load session_packages: {packagesError}
              </p>
              <p className="mt-1 text-xs text-[#FB7185]/80">
                Ensure Supabase grants SELECT/INSERT/UPDATE/DELETE on{' '}
                <code className="font-mono">public.session_packages</code> to{' '}
                <code className="font-mono">service_role</code> (and SELECT to{' '}
                <code className="font-mono">anon, authenticated</code>).
              </p>
            </div>
          )}

          {!packagesError && initialPackages.length === 0 && (
            <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] px-6 py-12 text-center text-sm text-[#9E9EA8]">
              No session packages found. Click <strong>+ Add Package</strong> to create one.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {initialPackages.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-[#2A2A32] bg-[#141416] px-2 py-0.5 text-[10px] font-medium text-[#9E9EA8]">
                      {pkg.category}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        pkg.is_active
                          ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                          : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
                      }`}
                    >
                      {pkg.is_active ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#EAE6DF]">
                    {pkg.name}
                  </h3>
                  <p className="font-mono text-xs tabular-nums text-[#E5B94C]">
                    {pkg.show_price && pkg.price_lkr != null
                      ? `LKR ${pkg.price_lkr.toLocaleString('en-LK')}`
                      : 'Custom quote on request'}
                  </p>
                  <p className="text-xs text-[#9E9EA8]">
                    {pkg.features.length} deliverables
                    {pkg.unlimited_edited_photos ? ' • Unlimited Edited' : ''}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-[#2A2A32] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPkg(pkg)
                      setPkgFeaturesText(pkg.features.join('\n'))
                      setPkgScopeText((pkg.scope_options ?? []).join(', '))
                      setPkgLocationsText(
                        (pkg.quick_pick_locations ?? []).join(', ')
                      )
                    }}
                    className="rounded-lg border border-[#2A2A32] bg-[#141416] px-3 py-1.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/50 hover:text-[#E5B94C] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm(`Delete "${pkg.name}"?`)) return
                      startTransition(async () => {
                        const res = await deleteSessionPackage(pkg.id, pkg.name)
                        if (res.success) {
                          showToast('success', res.message)
                          router.refresh()
                        } else {
                          showToast('error', res.error)
                        }
                      })
                    }}
                    className="rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/10 p-1.5 text-[#FB7185] hover:bg-[#FB7185]/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {editingPkg && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto">
              <div className="my-auto w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[#2A2A32] pb-3">
                  <h3 className="text-base font-semibold text-[#EAE6DF]">
                    {editingPkg.id ? 'Edit Package' : 'Add Package'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingPkg(null)}
                    aria-label="Close package editor"
                    className="text-[#9E9EA8] hover:text-[#EAE6DF] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Cover Image Upload */}
                <div className="space-y-2">
                  <label className={labelCls}>Cover Image</label>
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <div className="h-20 w-32 shrink-0 overflow-hidden rounded-xl border border-[#2A2A32] bg-[#141416] flex items-center justify-center">
                      {editingPkg.cover_image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={editingPkg.cover_image_url}
                          alt="Cover preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package className="h-5 w-5 text-[#D4AF37]/50" />
                      )}
                    </div>
                    <div className="flex-1 w-full space-y-2">
                      <input
                        className={inputCls}
                        value={editingPkg.cover_image_url ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            cover_image_url: e.target.value,
                          })
                        }
                        placeholder="https://... or upload below"
                      />
                      <label className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 text-xs font-medium text-[#E5B94C] hover:bg-[#D4AF37]/20 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {uploadingCover ? 'Uploading...' : 'Upload Image'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingCover}
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            setUploadingCover(true)
                            try {
                              const fd = new FormData()
                              fd.append('file', file)
                              const res = await uploadPackageCover(fd)
                              if (res.success) {
                                setEditingPkg((prev) =>
                                  prev
                                    ? { ...prev, cover_image_url: res.url }
                                    : prev
                                )
                                showToast('success', 'Cover image uploaded.')
                              } else {
                                showToast('error', res.error)
                              }
                            } finally {
                              setUploadingCover(false)
                              e.target.value = ''
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowGalleryPicker((prev) => !prev)}
                        className="ml-2 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#2A2A32] bg-[#141416] px-3 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] cursor-pointer"
                      >
                        <ImageIcon className="h-3.5 w-3.5 text-[#D4AF37]" />
                        {showGalleryPicker ? 'Hide Gallery' : 'Browse Gallery'}
                      </button>
                    </div>
                  </div>
                  {showGalleryPicker && (
                    <div className="rounded-xl border border-[#2A2A32] bg-[#141416] p-3">
                      {galleryPhotos.length === 0 ? (
                        <p className="text-xs text-[#9E9EA8]">
                          No uploaded gallery photos found yet.
                        </p>
                      ) : (
                        <div className="grid max-h-56 grid-cols-4 sm:grid-cols-6 gap-2 overflow-y-auto pr-1">
                          {galleryPhotos.map((photo) => {
                            const selected =
                              editingPkg.cover_image_url === photo.url
                            return (
                              <button
                                key={photo.id}
                                type="button"
                                title={photo.title}
                                onClick={() => {
                                  setEditingPkg((prev) =>
                                    prev
                                      ? { ...prev, cover_image_url: photo.url }
                                      : prev
                                  )
                                  setShowGalleryPicker(false)
                                  showToast('success', 'Selected gallery photo as cover.')
                                }}
                                className={`group relative aspect-square overflow-hidden rounded-lg border transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/50'
                                    : 'border-[#2A2A32] hover:border-[#D4AF37]/70'
                                }`}
                              >
                                <img
                                  src={photo.url}
                                  alt={photo.title}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card & Badges */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>Title</label>
                    <input
                      className={inputCls}
                      value={editingPkg.name ?? ''}
                      onChange={(e) =>
                        setEditingPkg({ ...editingPkg, name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Subtitle</label>
                    <input
                      className={inputCls}
                      value={editingPkg.subtitle ?? ''}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          subtitle: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Slug</label>
                    <input
                      className={inputCls}
                      value={editingPkg.slug ?? ''}
                      onChange={(e) =>
                        setEditingPkg({ ...editingPkg, slug: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Category</label>
                    <input
                      className={inputCls}
                      value={editingPkg.category ?? ''}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          category: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Index Badge</label>
                    <input
                      className={inputCls}
                      value={editingPkg.index_badge ?? ''}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          index_badge: e.target.value,
                        })
                      }
                      placeholder="01 • CONVOCATION"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Corner Badge</label>
                    <input
                      className={inputCls}
                      value={editingPkg.corner_badge ?? ''}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          corner_badge: e.target.value,
                        })
                      }
                      placeholder="MOST BOOKED"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Description</label>
                    <textarea
                      rows={2}
                      className={`${inputCls} py-2`}
                      value={editingPkg.description ?? ''}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          description: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                {/* 01. Scope / Format */}
                <div className="space-y-3 border-t border-[#2A2A32] pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                    01. Scope / Format
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Section Label</label>
                      <input
                        className={inputCls}
                        value={editingPkg.modal_section_label ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            modal_section_label: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Delivery Tag</label>
                      <input
                        className={inputCls}
                        value={editingPkg.modal_delivery_tag ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            modal_delivery_tag: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Helper Text</label>
                      <input
                        className={inputCls}
                        value={editingPkg.modal_helper_text ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            modal_helper_text: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-2.5">
                      <label className={labelCls}>
                        Package Format / Scope Options
                      </label>
                      <p className="text-[11px] text-[#9E9EA8]">
                        Shown as selectable pills in the booking modal (e.g. Individual, Couple, Group (3–5)).
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {pkgScopeText
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((opt, idx) => (
                            <span
                              key={`${opt}-${idx}`}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                                idx === 0
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#E5B94C]'
                                  : 'border-[#2A2A32] bg-[#141416] text-[#EAE6DF]'
                              }`}
                            >
                              <span>{opt}</span>
                              <button
                                type="button"
                                aria-label={`Remove ${opt}`}
                                onClick={() => {
                                  const next = pkgScopeText
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .filter((_, i) => i !== idx)
                                  setPkgScopeText(next.join(', '))
                                }}
                                className="rounded-full p-0.5 text-[#9E9EA8] hover:bg-white/10 hover:text-[#FB7185] cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          className={`${inputCls} flex-1`}
                          value={newScopeOption}
                          onChange={(e) => setNewScopeOption(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              const val = newScopeOption.trim()
                              if (!val) return
                              const current = pkgScopeText
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                              setPkgScopeText([...current, val].join(', '))
                              setNewScopeOption('')
                            }
                          }}
                          placeholder="Add format (e.g. Individual, Couple, Group (3–5))"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = newScopeOption.trim()
                            if (!val) return
                            const current = pkgScopeText
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                            setPkgScopeText([...current, val].join(', '))
                            setNewScopeOption('')
                          }}
                          className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </div>
                      <input
                        className={`${inputCls} text-xs text-[#9E9EA8]`}
                        value={pkgScopeText}
                        onChange={(e) => setPkgScopeText(e.target.value)}
                        placeholder="Or edit comma-separated: Individual, Couple, Group (3–5), Group (6–10)"
                      />
                    </div>
                  </div>
                </div>

                {/* 02. Shoot Location */}
                <div className="space-y-3 border-t border-[#2A2A32] pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                    02. Shoot Location
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Location Label</label>
                      <input
                        className={inputCls}
                        value={editingPkg.location_label ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            location_label: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Region Tag</label>
                      <input
                        className={inputCls}
                        value={editingPkg.location_region_tag ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            location_region_tag: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Input Placeholder</label>
                      <input
                        className={inputCls}
                        value={editingPkg.location_placeholder ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            location_placeholder: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>
                        Quick-Pick Locations (comma separated)
                      </label>
                      <input
                        className={inputCls}
                        value={pkgLocationsText}
                        onChange={(e) => setPkgLocationsText(e.target.value)}
                        placeholder="BMICH, NSBM, Galle Face, Kandy, Ella"
                      />
                    </div>
                  </div>
                </div>

                {/* 03. Deliverables */}
                <div className="space-y-2 border-t border-[#2A2A32] pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                    03. Included in Your Selection
                  </p>
                  <label className={labelCls}>Deliverables (one per line)</label>
                  <textarea
                    rows={3}
                    className={`${inputCls} py-2`}
                    value={pkgFeaturesText}
                    onChange={(e) => setPkgFeaturesText(e.target.value)}
                  />
                </div>

                {/* Quotation & CTA Footer */}
                <div className="space-y-3 border-t border-[#2A2A32] pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                    Quotation &amp; CTA Footer
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Quotation Label</label>
                      <input
                        className={inputCls}
                        value={editingPkg.quotation_label ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            quotation_label: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>CTA Label</label>
                      <input
                        className={inputCls}
                        value={editingPkg.cta_label ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            cta_label: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Quotation Subtext</label>
                      <input
                        className={inputCls}
                        value={editingPkg.quotation_subtext ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            quotation_subtext: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Price (LKR)</label>
                      <input
                        type="number"
                        className={`${inputCls} font-mono tabular-nums`}
                        value={editingPkg.price_lkr ?? ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            price_lkr: e.target.value
                              ? Number(e.target.value)
                              : null,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Sort Order</label>
                      <input
                        type="number"
                        className={`${inputCls} font-mono tabular-nums`}
                        value={editingPkg.sort_order ?? 0}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            sort_order: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-[#EAE6DF]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingPkg.unlimited_edited_photos)}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          unlimited_edited_photos: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#D4AF37]"
                    />
                    Unlimited Edited
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingPkg.show_price)}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          show_price: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#D4AF37]"
                    />
                    Show Price
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPkg.is_active !== false}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          is_active: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#D4AF37]"
                    />
                    Active / Visible
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPkg(null)}
                    className="rounded-xl border border-[#2A2A32] px-4 py-2 text-xs text-[#9E9EA8] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleSavePkg}
                    className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
                  >
                    {isPending ? 'Saving...' : 'Save Package'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 6: Email & Notifications */}
      {activeTab === 'email' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              Resend Sender Settings
            </h2>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>From Name</label>
                <input
                  className={inputCls}
                  value={data.email_from_name}
                  onChange={(e) => patch('email_from_name', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>From Address</label>
                <input
                  className={inputCls}
                  value={data.email_from_address}
                  onChange={(e) => patch('email_from_address', e.target.value)}
                />
                {(!data.email_from_address.trim() ||
                  /@(gmail|yahoo|outlook)\.com$/i.test(
                    data.email_from_address.trim()
                  )) && (
                  <p className="mt-1.5 text-[11px] text-[#FBBF24]">
                    Resend rejects personal email domains. Use{' '}
                    <code className="font-mono">onboarding@resend.dev</code> for
                    testing or a verified custom domain.
                  </p>
                )}
              </div>
              <div>
                <label className={labelCls}>Reply-To</label>
                <input
                  className={inputCls}
                  value={data.email_reply_to}
                  onChange={(e) => patch('email_reply_to', e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2 border-t border-[#2A2A32] pt-4">
              <h3 className="text-sm font-semibold text-[#EAE6DF]">
                Automated Triggers
              </h3>
              {EMAIL_TRIGGER_LABELS.map((t) => (
                <label
                  key={t.key}
                  className="flex items-center justify-between rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-xs text-[#EAE6DF] cursor-pointer"
                >
                  <span>{t.label}</span>
                  <input
                    type="checkbox"
                    checked={data.email_triggers[t.key] !== false}
                    onChange={(e) =>
                      patch('email_triggers', {
                        ...data.email_triggers,
                        [t.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              Template Editor & Test
            </h2>
            <div>
              <label className={labelCls}>Template</label>
              <select
                className={inputCls}
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
              >
                {EMAIL_TRIGGER_LABELS.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Subject</label>
              <input
                className={inputCls}
                value={activeTpl.subject}
                onChange={(e) =>
                  patch('email_templates', {
                    ...data.email_templates,
                    [selectedTemplate]: {
                      ...activeTpl,
                      subject: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Body</label>
              <textarea
                rows={4}
                className={`${inputCls} py-2`}
                value={activeTpl.body}
                onChange={(e) =>
                  patch('email_templates', {
                    ...data.email_templates,
                    [selectedTemplate]: { ...activeTpl, body: e.target.value },
                  })
                }
              />
            </div>
            <div className="flex flex-col gap-2 border-t border-[#2A2A32] pt-4 sm:flex-row">
              <input
                className={inputCls}
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="Recipient (blank = ADMIN_NOTIFICATION_EMAIL)"
              />
              <button
                type="button"
                disabled={sendingTest}
                onClick={handleSendTestEmail}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingTest ? 'Sending...' : 'Send Test Email'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Tab 7: Invoices, Quotations & SEO */}
      {activeTab === 'invoices' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              Document Defaults
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Invoice Prefix</label>
                <input
                  className={`${inputCls} font-mono`}
                  value={data.invoice_prefix}
                  onChange={(e) => patch('invoice_prefix', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Quotation Prefix</label>
                <input
                  className={`${inputCls} font-mono`}
                  value={data.quotation_prefix}
                  onChange={(e) => patch('quotation_prefix', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Validity (Days)</label>
                <input
                  type="number"
                  className={`${inputCls} font-mono tabular-nums`}
                  value={data.quotation_validity_days}
                  onChange={(e) =>
                    patch('quotation_validity_days', Number(e.target.value))
                  }
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Studio Logo URL</label>
              <input
                className={inputCls}
                value={data.studio_logo_url}
                onChange={(e) => patch('studio_logo_url', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>A5 Footer Notes</label>
              <textarea
                rows={2}
                className={`${inputCls} py-2`}
                value={data.a5_footer_notes}
                onChange={(e) => patch('a5_footer_notes', e.target.value)}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#EAE6DF]">
              SEO & Metadata
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Site Title</label>
                <input
                  className={inputCls}
                  value={data.site_title}
                  onChange={(e) => patch('site_title', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>OG Image URL</label>
                <input
                  className={inputCls}
                  value={data.og_image_url}
                  onChange={(e) => patch('og_image_url', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Google Analytics ID</label>
                <input
                  className={`${inputCls} font-mono`}
                  value={data.ga_id}
                  onChange={(e) => patch('ga_id', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Meta Pixel ID</label>
                <input
                  className={`${inputCls} font-mono`}
                  value={data.meta_pixel_id}
                  onChange={(e) => patch('meta_pixel_id', e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Meta Description</label>
                <textarea
                  rows={2}
                  className={`${inputCls} py-2`}
                  value={data.meta_description}
                  onChange={(e) => patch('meta_description', e.target.value)}
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2A2A32] bg-[#141416] px-4 py-3 text-sm text-[#EAE6DF]">
              <span>Maintenance Mode</span>
              <input
                type="checkbox"
                checked={data.maintenance_mode}
                onChange={(e) => patch('maintenance_mode', e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>
          </section>
        </div>
      )}

      {/* Tab 8: Account Manager */}
      {activeTab === 'account' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#EAE6DF]">
                Admin Profile
              </h2>
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#141416] text-sm font-semibold text-[#D4AF37]">
                  {(data.display_name || data.admin_email || 'A')
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#EAE6DF]">
                    {data.display_name || 'Studio Admin'}
                  </p>
                  <p className="text-xs text-[#9E9EA8]">{data.admin_email}</p>
                </div>
              </div>
              {isOwner && (
                <div className="space-y-2 border-t border-[#2A2A32] pt-4">
                  <label className={labelCls}>Change Admin Email</label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="email"
                      className={`${inputCls} flex-1 min-w-[200px]`}
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="new-admin@domain.com"
                    />
                    <button
                      type="button"
                      disabled={updatingEmail}
                      onClick={handleEmailUpdate}
                      className="inline-flex min-h-10 items-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 text-xs font-semibold text-[#E5B94C] hover:bg-[#D4AF37]/20 disabled:opacity-60 cursor-pointer"
                    >
                      {updatingEmail ? 'Updating...' : 'Change Email'}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-3">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#EAE6DF]">
                <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                Security & Password
              </h2>
              <input
                type="password"
                className={inputCls}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
              />
              <input
                type="password"
                className={inputCls}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
              />
              <button
                type="button"
                onClick={handlePasswordUpdate}
                className="inline-flex min-h-9 items-center rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
              >
                Update Password
              </button>
            </section>
          </div>

          {isOwner && (
            <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[#EAE6DF]">
                  Team Members & Section Access
                </h2>
              <p className="mt-0.5 text-xs text-[#9E9EA8]">
                Invite someone to help manage the site and choose which admin sections they can access.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-[#2A2A32] bg-[#141416] p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={labelCls}>Full Name</label>
                  <input
                    className={inputCls}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Nimal Perera"
                  />
                </div>
                <div>
                  <label className={labelCls}>Email Address</label>
                  <input
                    type="email"
                    className={inputCls}
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="manager@example.com"
                  />
                </div>
                <div>
                  <label className={labelCls}>Password (optional)</label>
                  <input
                    type="text"
                    className={`${inputCls} font-mono`}
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                    placeholder="Auto-generated if empty"
                  />
                </div>
              </div>

              {createdCredentials && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#34D399]/30 bg-[#34D399]/10 px-3.5 py-2.5 text-xs text-[#34D399]">
                  <div>
                    <p className="font-semibold">
                      Account created — copy and share manually:
                    </p>
                    <p className="mt-0.5 font-mono text-[#EAE6DF]">
                      Email: {createdCredentials.email} | Password:{' '}
                      {createdCredentials.password}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        `Email: ${createdCredentials.email}\nPassword: ${createdCredentials.password}`
                      )
                      showToast('success', 'Credentials copied to clipboard.')
                    }}
                    className="rounded-lg border border-[#34D399]/40 bg-[#141416] px-3 py-1.5 text-[11px] font-medium text-[#34D399] hover:bg-[#34D399]/20 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
              )}

              <div>
                <label className={labelCls}>Allowed Sections</label>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {ADMIN_SECTION_OPTIONS.map((sec) => {
                    const checked = inviteSections.includes(sec.id)
                    return (
                      <label
                        key={sec.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#EAE6DF]'
                            : 'border-[#2A2A32] bg-[#1C1C21] text-[#9E9EA8]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setInviteSections((prev) =>
                              prev.includes(sec.id)
                                ? prev.filter((id) => id !== sec.id)
                                : [...prev, sec.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#D4AF37]"
                        />
                        <span>{sec.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={invitingMember}
                onClick={handleInviteMember}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {invitingMember ? 'Creating...' : 'Create Team Member'}
              </button>
            </div>

            <div className="space-y-2">
              {teamLoading ? (
                <p className="text-xs text-[#9E9EA8]">Loading team members...</p>
              ) : teamMembers.length === 0 ? (
                <p className="text-xs text-[#9E9EA8]">
                  No team members found yet.
                </p>
              ) : (
                teamMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#2A2A32] bg-[#141416] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#EAE6DF]">
                          {member.fullName}
                        </span>
                        <span className="text-xs text-[#9E9EA8]">
                          {member.email}
                        </span>
                        {member.isOwner && (
                          <span className="rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                            Owner
                          </span>
                        )}
                        {member.isCurrentUser && (
                          <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-medium text-[#D4AF37]">
                            You
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {member.allowedSections.map((sec) => (
                          <span
                            key={sec}
                            className="rounded-full border border-[#2A2A32] bg-[#1C1C21] px-2 py-0.5 text-[10px] capitalize text-[#9E9EA8]"
                          >
                            {sec}
                          </span>
                        ))}
                      </div>
                    </div>
                    {!member.isOwner && !member.isCurrentUser && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(member.id)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/10 px-3 text-xs font-medium text-[#FB7185] hover:bg-[#FB7185]/20 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
          )}

          <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#EAE6DF]">
              <Sliders className="h-4 w-4 text-[#D4AF37]" />
              Connected Integrations
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { name: 'Supabase', ok: envStatus.supabase },
                { name: 'Resend', ok: envStatus.resend },
                { name: 'Meta Graph API', ok: envStatus.meta, isMeta: true },
                { name: 'Vercel', ok: envStatus.vercel },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#2A2A32] bg-[#141416] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#EAE6DF]">
                      {item.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        item.ok
                          ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                          : 'border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]'
                      }`}
                    >
                      {item.ok ? 'Connected' : 'Unset'}
                    </span>
                  </div>
                  {item.isMeta && (
                    <button
                      type="button"
                      disabled={syncingMeta}
                      onClick={handleMetaSync}
                      className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-xs font-medium text-[#E5B94C] hover:bg-[#D4AF37]/20 disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncingMeta ? 'animate-spin' : ''}`}
                      />
                      {syncingMeta ? 'Syncing...' : 'Sync Now'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
