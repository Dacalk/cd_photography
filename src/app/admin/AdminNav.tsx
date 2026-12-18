'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import ThemeToggle from '../components/ThemeToggle'

const ADMIN_LINKS = [
  { href: '/admin', label: 'Overview', exact: true },
  { href: '/admin/bookings', label: 'All Bookings', exact: false },
  { href: '/admin/quotations', label: 'Quotations', exact: false },
  { href: '/admin/schedule', label: 'Schedule & Availability', exact: false },
  { href: '/admin/finance', label: 'Payments & Expenses', exact: false },
  { href: '/admin/gallery', label: 'Gallery', exact: false },
  { href: '/admin/feedbacks', label: 'Client Feedbacks', exact: false },
  { href: '/admin/settings', label: 'Settings', exact: false },
] as const

export default function AdminNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Admin sections"
      className="border-b border-stone-200 dark:border-neutral-800/80 bg-stone-100/80 dark:bg-neutral-900/40 transition-colors"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex items-center gap-1">
          {ADMIN_LINKS.map((link) => {
            const isActive = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-amber-400/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 dark:border-amber-400/30'
                    : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-100 hover:bg-stone-200/70 dark:hover:bg-neutral-800/60 border border-transparent'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle />
          <Link
            href="/"
            className="whitespace-nowrap rounded-lg border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-950/60 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-neutral-300 hover:border-amber-500/50 dark:hover:border-amber-400/40 hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
          >
            Public Site ↗
          </Link>
        </div>
      </div>
    </nav>
  )
}
