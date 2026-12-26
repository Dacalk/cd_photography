'use client'

import Link from 'next/link'
import { type ReactNode } from 'react'
import { useTheme } from '@/app/components/ThemeProvider'

const STUDIO_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDBn0g_VF88GIdDBAbcXKxWtdvtCRtKkY6PYTZ_QRlSmbFToo29iB_HRLv3iJI-nwqlD20tOpFLCrYqDCxPfX5Sn6EYEZvyK-XrjMSHui5mFVGV0UQ9ugYse6-wuXQlth2TVBzdOvpleQ6WRPZv-VhfQmCIK0L8jYxCb_lF0ignUlmEJ4JDP1yb8IulLV5A7x4MCFc3eAiHb3wF3w8BqHqK0ANsMw9rmGI-E0aQAi53bDg9wWGZuDf4Q_M'

const STEPS = [
  { num: 1, label: 'Session', href: '/request' },
  { num: 2, label: 'Schedule', href: '/request/schedule' },
  { num: 3, label: 'Details & Slip', href: '/request/details' },
  { num: 4, label: 'Review', href: '/request/review' },
] as const

interface BookingWizardShellProps {
  currentStep: 1 | 2 | 3 | 4
  title: string
  subtitle: string
  children: ReactNode
}

export default function BookingWizardShell({
  currentStep,
  title,
  subtitle,
  children,
}: BookingWizardShellProps) {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="min-h-screen flex flex-col bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink font-sans antialiased">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-light-hairline dark:border-dark-hairline bg-light-surface/95 dark:bg-dark-canvas/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-[68px] px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-gold rounded py-1"
            aria-label="Charitha Dissanayaka Photography Home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={STUDIO_LOGO_URL}
              alt="Charitha Dissanayaka Photography"
              className="h-9 sm:h-10 w-auto object-contain invert dark:invert-0"
            />
          </Link>

          <nav
            aria-label="Studio navigation"
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas/70 dark:bg-dark-surface/80"
          >
            <Link
              href="/"
              className="px-3 py-1.5 rounded-full text-[12px] font-semibold uppercase tracking-[1.2px] text-light-muted dark:text-dark-muted hover:text-gold hover:bg-gold/10 transition-colors"
            >
              Home
            </Link>
            <Link
              href="/gallery"
              className="px-3 py-1.5 rounded-full text-[12px] font-semibold uppercase tracking-[1.2px] text-light-muted dark:text-dark-muted hover:text-gold hover:bg-gold/10 transition-colors"
            >
              Gallery
            </Link>
            <Link
              href="/reviews"
              className="px-3 py-1.5 rounded-full text-[12px] font-semibold uppercase tracking-[1.2px] text-light-muted dark:text-dark-muted hover:text-gold hover:bg-gold/10 transition-colors"
            >
              Reviews
            </Link>
          </nav>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-surface text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-8">
        {/* Stepper */}
        <nav aria-label="Booking progress" className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          {STEPS.map((step) => {
            const isCurrent = step.num === currentStep
            const isDone = step.num < currentStep
            return (
              <Link
                key={step.num}
                href={step.href}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                  isCurrent
                    ? 'border-gold bg-gold/10 text-gold'
                    : isDone
                      ? 'border-gold/40 bg-light-surface dark:bg-dark-surface text-light-ink dark:text-dark-ink hover:border-gold'
                      : 'border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface text-light-muted dark:text-dark-muted hover:border-gold/50'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-semibold shrink-0 ${
                    isCurrent
                      ? 'bg-gold text-on-gold'
                      : isDone
                        ? 'bg-gold/20 text-gold'
                        : 'bg-light-canvas dark:bg-dark-canvas text-light-muted dark:text-dark-muted'
                  }`}
                >
                  {isDone ? '✓' : step.num}
                </span>
                <span className="text-[12px] font-semibold uppercase tracking-wider truncate">
                  {step.label}
                </span>
              </Link>
            )
          })}
        </nav>

        {/* Heading */}
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[12px] uppercase tracking-wider text-gold">
            Step 0{currentStep} / 04 · Request a Shoot
          </span>
          <h1 className="font-display text-[26px] leading-[32px] sm:text-[36px] sm:leading-[42px] font-bold tracking-[-0.9px] text-light-ink dark:text-dark-ink">
            {title}
          </h1>
          <p className="text-[14px] leading-[22px] text-light-muted dark:text-dark-muted max-w-2xl">
            {subtitle}
          </p>
        </div>

        {/* Card Body */}
        <div className="rounded-2xl border border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface p-5 sm:p-8 shadow-sm">
          {children}
        </div>
      </main>

      <footer className="border-t border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface py-5 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-light-muted dark:text-dark-muted">
          <span>© 2026 Charitha Dissanayaka Photography · Asia/Colombo (IST +05:30)</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-gold transition-colors">
              Home
            </Link>
            <Link href="/gallery" className="hover:text-gold transition-colors">
              Gallery
            </Link>
            <Link href="/reviews" className="hover:text-gold transition-colors">
              Reviews
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
