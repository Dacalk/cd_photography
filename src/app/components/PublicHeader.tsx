'use client'

import { useState } from 'react'
import Link from 'next/link'
import BrandLogo from './BrandLogo'
import ThemeToggle from './ThemeToggle'

const NAV_LINKS = [
  { href: '/#services', label: 'Services' },
  { href: '/#portfolio', label: 'Portfolio' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/#reviews', label: 'Reviews' },
] as const

export default function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 dark:border-neutral-800/80 bg-stone-50/90 dark:bg-neutral-950/85 backdrop-blur-md transition-colors">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
        <Link
          href="/"
          aria-label="Charitha Dissanayaka Photography"
          className="flex items-center hover:opacity-90 transition-opacity"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo size="md" />
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-700 dark:text-neutral-300"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/book"
            className="bg-amber-400 hover:bg-amber-300 text-neutral-950 font-semibold rounded-xl px-5 py-2.5 text-sm shadow-lg shadow-amber-500/20 hover:shadow-amber-400/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
          >
            Request a Shoot
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="md:hidden flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center rounded-xl border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-2.5 text-stone-800 dark:text-neutral-200 hover:border-amber-500 dark:hover:border-amber-400/50 hover:text-amber-600 dark:hover:text-amber-300 transition-colors cursor-pointer"
          >
          {mobileOpen ? (
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 dark:border-neutral-800/80 bg-stone-50/95 dark:bg-neutral-950/95 backdrop-blur-md px-5 py-5 space-y-2">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-4 py-2.5 text-sm font-medium text-stone-800 dark:text-neutral-200 hover:bg-stone-200/60 dark:hover:bg-neutral-900 hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2">
            <Link
              href="/book"
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center bg-amber-400 hover:bg-amber-300 text-neutral-950 font-semibold rounded-xl px-5 py-3 text-sm shadow-lg shadow-amber-500/20 transition-all duration-200"
            >
              Request a Shoot
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
