'use client'

import { Suspense, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  Bell,
  Calendar,
  ChevronDown,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Settings,
  Type,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import ThemeToggle from '../components/ThemeToggle'
import { syncMetaSocialMetrics } from './social-actions'
import {
  SECTION_ROUTES,
  getSectionFromPathname,
  type AdminSection,
} from '@/lib/admin-rbac'

const OPERATIONS_LINKS: {
  section: AdminSection
  href: string
  label: string
  exact: boolean
  icon: LucideIcon
}[] = [
  {
    section: 'overview',
    href: '/admin',
    label: 'Overview',
    exact: true,
    icon: LayoutGrid,
  },
  {
    section: 'bookings',
    href: '/admin/bookings',
    label: 'All Bookings',
    exact: false,
    icon: ClipboardList,
  },
  {
    section: 'quotations',
    href: '/admin/quotations',
    label: 'Quotations',
    exact: false,
    icon: FileText,
  },
  {
    section: 'schedule',
    href: '/admin/schedule',
    label: 'Schedule & Availability',
    exact: false,
    icon: Calendar,
  },
  {
    section: 'finance',
    href: '/admin/finance',
    label: 'Payments & Expenses',
    exact: false,
    icon: Wallet,
  },
]

const STUDIO_LINKS: {
  section: AdminSection
  href: string
  label: string
  exact: boolean
  icon: LucideIcon
}[] = [
  {
    section: 'gallery',
    href: '/admin/gallery',
    label: 'Gallery',
    exact: false,
    icon: ImageIcon,
  },
  {
    section: 'feedbacks',
    href: '/admin/feedbacks',
    label: 'Client Feedbacks',
    exact: false,
    icon: MessageSquare,
  },
  {
    section: 'settings',
    href: '/admin/settings',
    label: 'Settings',
    exact: false,
    icon: Settings,
  },
]

const SETTINGS_SUB_LINKS: {
  id: string
  label: string
  icon: LucideIcon
}[] = [
  { id: 'bank', label: 'Bank & Payments', icon: CreditCard },
  { id: 'contact', label: 'Contact & Socials', icon: Globe },
  { id: 'landing', label: 'Landing Page Content', icon: LayoutTemplate },
  { id: 'tickers', label: 'Moving Text & Tickers', icon: Type },
  { id: 'packages', label: 'Session Packages', icon: Package },
  { id: 'email', label: 'Email & Notifications', icon: Mail },
  { id: 'invoices', label: 'Invoices, Quotations & SEO', icon: FileText },
  { id: 'account', label: 'Account Manager', icon: User },
]

function SettingsSubNav({
  pathname,
  isOwner,
  onNavigate,
}: {
  pathname: string
  isOwner: boolean
  onNavigate: () => void
}) {
  const searchParams = useSearchParams()
  const isOnSettings =
    pathname === '/admin/settings' || pathname.startsWith('/admin/settings/')
  const rawTab = searchParams.get('tab')
  const normalizedTab = rawTab === 'seo' ? 'invoices' : rawTab
  const visibleLinks = isOwner
    ? SETTINGS_SUB_LINKS
    : SETTINGS_SUB_LINKS.filter((s) => s.id !== 'account')
  const activeTab = visibleLinks.some((s) => s.id === normalizedTab)
    ? normalizedTab
    : 'bank'

  return (
    <div className="mt-1 ml-4 space-y-0.5 border-l border-[#2A2A32] pl-2.5">
      {visibleLinks.map((sub) => {
        const SubIcon = sub.icon
        const active = isOnSettings && activeTab === sub.id
        return (
          <Link
            key={sub.id}
            href={`/admin/settings?tab=${sub.id}`}
            onClick={onNavigate}
            className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors border ${
              active
                ? 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#D4AF37]'
                : 'border-transparent text-[#9E9EA8] hover:bg-white/5 hover:text-[#EAE6DF]'
            }`}
          >
            <SubIcon
              className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#D4AF37]' : ''}`}
              strokeWidth={1.75}
            />
            <span className="truncate">{sub.label}</span>
          </Link>
        )
      })}
    </div>
  )
}

interface AdminShellProps {
  userEmail: string
  isOwner: boolean
  allowedSections: AdminSection[]
  signOutAction: () => Promise<void>
  children: ReactNode
}

export default function AdminShell({
  userEmail,
  isOwner,
  allowedSections,
  signOutAction,
  children,
}: AdminShellProps) {
  const pathname = usePathname()
  const router = useRouter()

  const visibleOperationsLinks = isOwner
    ? OPERATIONS_LINKS
    : OPERATIONS_LINKS.filter((l) => allowedSections.includes(l.section))
  const visibleStudioLinks = isOwner
    ? STUDIO_LINKS
    : STUDIO_LINKS.filter((l) => allowedSections.includes(l.section))

  // Client-side guard: redirect restricted members away from disallowed /admin/* routes
  const currentSection = getSectionFromPathname(pathname)
  const isDisallowedRoute =
    !isOwner &&
    currentSection !== null &&
    !allowedSections.includes(currentSection)

  useEffect(() => {
    if (!isDisallowedRoute) return
    const firstAllowed = allowedSections[0]
    router.replace(firstAllowed ? SECTION_ROUTES[firstAllowed] : '/login')
  }, [isDisallowedRoute, allowedSections, router])
  const isOnSettings =
    pathname === '/admin/settings' || pathname.startsWith('/admin/settings/')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(isOnSettings)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncNotice, setSyncNotice] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifications, setNotifications] = useState<
    {
      id: string
      type: 'booking' | 'review'
      title: string
      subtitle: string
      href: string
      createdAt: string
    }[]
  >([])
  const [lastSeenAt, setLastSeenAt] = useState<string>('')

  useEffect(() => {
    try {
      setLastSeenAt(window.localStorage.getItem('cdp_admin_notif_seen') || '')
    } catch {
      // ignore storage errors
    }
    void fetchNotifications()
  }, [])

  async function fetchNotifications() {
    setNotifLoading(true)
    try {
      const res = await fetch('/api/admin/notifications')
      if (!res.ok) return
      const json = await res.json()
      if (Array.isArray(json.items)) {
        setNotifications(json.items)
      }
    } catch {
      // ignore network error
    } finally {
      setNotifLoading(false)
    }
  }

  function markAllNotifsRead() {
    const now = new Date().toISOString()
    setLastSeenAt(now)
    try {
      window.localStorage.setItem('cdp_admin_notif_seen', now)
    } catch {
      // ignore storage errors
    }
  }

  const unreadCount = notifications.filter(
    (n) => !lastSeenAt || new Date(n.createdAt) > new Date(lastSeenAt)
  ).length

  const isPrintRoute =
    pathname.endsWith('/quote') ||
    pathname.endsWith('/invoice') ||
    pathname.endsWith('/print')

  if (isPrintRoute) {
    return <>{children}</>
  }

  function isLinkActive(href: string, exact: boolean) {
    if (exact) return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  async function handleSyncMeta() {
    setSyncNotice(null)
    setIsSyncing(true)
    try {
      const result = await syncMetaSocialMetrics(30)
      if (!result.ok) {
        setSyncNotice({ type: 'error', text: result.error })
      } else {
        setSyncNotice({
          type: 'success',
          text: `Synced ${result.syncedDays} day(s) of Meta metrics.`,
        })
        router.refresh()
      }
    } catch {
      setSyncNotice({ type: 'error', text: 'Failed to sync Meta Pages.' })
    } finally {
      setIsSyncing(false)
    }
  }

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="p-3 space-y-6">
        {visibleOperationsLinks.length > 0 && (
          <div>
            {(!collapsed || isMobile) && (
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#9E9EA8]">
                Operations
              </p>
            )}
            <nav className="space-y-1">
              {visibleOperationsLinks.map((link) => {
              const active = isLinkActive(link.href, link.exact)
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed && !isMobile ? link.label : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors border ${
                    active
                      ? 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E5B94C]'
                      : 'border-transparent text-[#9E9EA8] hover:bg-white/5 hover:text-[#EAE6DF]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{link.label}</span>
                  )}
                </Link>
              )
            })}
            </nav>
          </div>
        )}

        {visibleStudioLinks.length > 0 && (
          <div>
            {(!collapsed || isMobile) && (
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#9E9EA8]">
                Studio
              </p>
            )}
            <nav className="space-y-1">
              {visibleStudioLinks.map((link) => {
              const active = isLinkActive(link.href, link.exact)
              const Icon = link.icon
              if (link.href === '/admin/settings') {
                return (
                  <div key={link.href}>
                    {collapsed && !isMobile ? (
                      <Link
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        title={link.label}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors border ${
                          active
                            ? 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E5B94C]'
                            : 'border-transparent text-[#9E9EA8] hover:bg-white/5 hover:text-[#EAE6DF]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSettingsOpen((prev) => !prev)}
                          aria-expanded={settingsOpen}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors border cursor-pointer ${
                            active
                              ? 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E5B94C]'
                              : 'border-transparent text-[#9E9EA8] hover:bg-white/5 hover:text-[#EAE6DF]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.75}
                            />
                            <span className="truncate">{link.label}</span>
                          </span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                              settingsOpen ? 'rotate-180' : ''
                            }`}
                            strokeWidth={1.75}
                          />
                        </button>
                        {settingsOpen && (
                          <Suspense fallback={null}>
                            <SettingsSubNav
                              pathname={pathname}
                              isOwner={isOwner}
                              onNavigate={() => setMobileOpen(false)}
                            />
                          </Suspense>
                        )}
                      </>
                    )}
                  </div>
                )
              }
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed && !isMobile ? link.label : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors border ${
                    active
                      ? 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E5B94C]'
                      : 'border-transparent text-[#9E9EA8] hover:bg-white/5 hover:text-[#EAE6DF]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{link.label}</span>
                  )}
                </Link>
              )
            })}
            </nav>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className="border-t border-[#2A2A32] p-3">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#9E9EA8] hover:bg-white/5 hover:text-[#EAE6DF] transition-colors cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            )}
            {!collapsed && <span>Collapsed View</span>}
          </button>
        </div>
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-[#141416] text-[#EAE6DF] flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#2A2A32] bg-[#141416]/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-[#2A2A32] bg-[#1C1C21] p-1.5 text-[#EAE6DF] cursor-pointer"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <Link href="/admin" className="shrink-0">
              <BrandLogo />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm sm:text-base font-semibold tracking-tight text-[#EAE6DF]">
                Studio Command Center
              </p>
              <p className="truncate text-[11px] text-[#9E9EA8]">
                Signed in as{' '}
                <span className="font-mono text-[#EAE6DF]">{userEmail}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <div className="relative">
              <button
                type="button"
                aria-label="System notifications"
                onClick={() => {
                  const next = !notifOpen
                  setNotifOpen(next)
                  if (next) void fetchNotifications()
                }}
                className="relative inline-flex items-center justify-center rounded-lg border border-[#2A2A32] bg-[#1C1C21] p-1.5 text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[9px] font-bold text-[#141416]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-2xl border border-[#2A2A32] bg-[#1C1C21] shadow-2xl">
                    <div className="flex items-center justify-between border-b border-[#2A2A32] px-4 py-3">
                      <span className="text-xs font-semibold text-[#EAE6DF]">
                        System Notifications
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={markAllNotifsRead}
                          className="text-[11px] font-medium text-[#D4AF37] hover:underline cursor-pointer"
                        >
                          Mark read
                        </button>
                      </div>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#2A2A32]">
                      {notifLoading && notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-[#9E9EA8]">
                          Loading notifications…
                        </p>
                      ) : notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-[#9E9EA8]">
                          No recent notifications yet.
                        </p>
                      ) : (
                        notifications.map((item) => {
                          const isUnread =
                            !lastSeenAt ||
                            new Date(item.createdAt) > new Date(lastSeenAt)
                          return (
                            <Link
                              key={item.id}
                              href={item.href}
                              onClick={() => setNotifOpen(false)}
                              className={`block px-4 py-3 transition-colors hover:bg-white/5 ${
                                isUnread ? 'bg-[#D4AF37]/5' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-medium text-[#EAE6DF]">
                                  {item.title}
                                </p>
                                {isUnread && (
                                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" />
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#9E9EA8]">
                                {item.subtitle}
                              </p>
                              <p className="mt-1 text-[10px] font-mono text-[#9E9EA8]/70">
                                {new Date(item.createdAt).toLocaleString()}
                              </p>
                            </Link>
                          )
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncMeta}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3 py-1.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#D4AF37] ${isSyncing ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>{isSyncing ? 'Syncing…' : 'Sync Meta Pages'}</span>
            </button>
            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3 py-1.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>View Site</span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3 py-1.5 text-xs font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Sign Out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:block shrink-0 border-r border-[#2A2A32] bg-[#1C1C21] transition-all duration-200 ${
            collapsed ? 'w-16' : 'w-56'
          }`}
        >
          <div className="sticky top-[61px] h-[calc(100vh-61px)] overflow-y-auto">
            {navContent(false)}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-64 max-w-[80vw] border-r border-[#2A2A32] bg-[#1C1C21] h-full overflow-y-auto">
              {navContent(true)}
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 min-w-0 bg-[#141416]">
          {syncNotice && (
            <div className="px-6 pt-4">
              <div
                role="alert"
                className={`rounded-xl border px-4 py-2 text-xs ${
                  syncNotice.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}
              >
                {syncNotice.text}
              </div>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}
