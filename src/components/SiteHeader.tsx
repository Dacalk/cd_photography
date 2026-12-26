'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTheme } from '@/app/components/ThemeProvider'

const STUDIO_LOGO_URL = '/logo.png'

const NAV_ITEMS = [
  { href: '/#work', label: 'WORK' },
  { href: '/#packages', label: 'PACKAGES' },
  { href: '/#reviews', label: 'REVIEWS' },
  { href: '/#contact', label: 'CONTACT' },
] as const

function HeaderIcon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span
      className={`material-symbols-outlined leading-none select-none ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}

export default function SiteHeader() {
  const { theme, toggleTheme } = useTheme()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [logoError, setLogoError] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-light-hairline dark:border-dark-hairline bg-light-surface/95 dark:bg-dark-canvas/95 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto h-[68px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
        <Link
          href="/"
          className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-gold rounded py-1"
          aria-label="Charitha Dissanayaka Photography Home"
        >
          {logoError ? (
            <span className="font-serif text-base sm:text-lg font-bold tracking-wider text-gold">
              CD Photography
            </span>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={STUDIO_LOGO_URL}
              alt="Charitha Dissanayaka Photography"
              onError={() => setLogoError(true)}
              className="h-9 sm:h-11 w-auto object-contain invert dark:invert-0"
            />
          )}
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas/70 dark:bg-dark-surface/80 shrink-0"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-3.5 py-1.5 rounded-full text-[12px] leading-4 tracking-[1.2px] font-semibold uppercase text-light-muted dark:text-dark-muted hover:text-gold hover:bg-gold/10 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-surface text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors cursor-pointer"
          >
            <HeaderIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[18px]" />
          </button>
          <Link
            href="/pay-balance"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 sm:py-2.5 rounded-full border border-gold/60 bg-light-canvas/70 dark:bg-dark-surface/80 text-gold text-[12px] leading-4 font-bold uppercase tracking-wider whitespace-nowrap hover:bg-gold hover:text-on-gold transition-colors"
          >
            Pay Balance
          </Link>
          <Link
            href="/book"
            className="inline-flex items-center justify-center px-3 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gold text-on-gold text-[12px] leading-4 font-bold uppercase tracking-wider whitespace-nowrap hover:opacity-90 transition-opacity"
          >
            Request a Shoot
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-surface text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors cursor-pointer"
          >
            <HeaderIcon name={mobileMenuOpen ? 'close' : 'menu'} className="text-[18px]" />
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-1.5 rounded-full text-[12px] font-semibold uppercase text-light-ink dark:text-dark-ink hover:text-gold hover:bg-gold/10 transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/pay-balance"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-1.5 rounded-full border border-gold/60 text-[12px] font-semibold uppercase text-gold hover:bg-gold hover:text-on-gold transition-colors"
          >
            PAY BALANCE
          </Link>
        </nav>
      )}
    </header>
  )
}
