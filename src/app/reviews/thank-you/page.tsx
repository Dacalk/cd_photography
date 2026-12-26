'use client'

import { Suspense, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import BrandLogo from '@/app/components/BrandLogo'
import { SocialIcon } from '@/app/components/SocialIcon'
import { LAST_REVIEW_STORAGE_KEY } from '@/components/ReviewExperienceClient'

interface LastReview {
  id: string
  reviewer_name: string
  category: string
  rating: number
  venue_campus?: string | null
  comment?: string | null
  status?: string
}

const DEFAULT_WHATSAPP = 'https://wa.me/94770000000'
const DEFAULT_INSTAGRAM = 'https://instagram.com'
const DEFAULT_FACEBOOK = 'https://facebook.com'

const EMPTY_SUBSCRIBE = () => () => { }

function getLastReviewSnapshot(): string | null {
  try {
    return sessionStorage.getItem(LAST_REVIEW_STORAGE_KEY)
  } catch {
    return null
  }
}

function ThankYouContent() {
  const searchParams = useSearchParams()
  const refFromQuery = searchParams.get('ref') || ''

  const rawReview = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    getLastReviewSnapshot,
    () => null
  )

  let parsed: Partial<LastReview> = {}
  if (rawReview) {
    try {
      parsed = JSON.parse(rawReview) as Partial<LastReview>
    } catch {
      parsed = {}
    }
  }

  const review: LastReview = {
    id: refFromQuery || parsed.id || 'PENDING',
    reviewer_name: parsed.reviewer_name || 'Valued Client',
    category: (parsed.category || 'SESSION').toUpperCase(),
    rating: Math.min(5, Math.max(1, Number(parsed.rating) || 5)),
    venue_campus: parsed.venue_campus || null,
    comment: parsed.comment || null,
    status: parsed.status || 'pending',
  }

  function handleWriteAnother() {
    try {
      sessionStorage.removeItem(LAST_REVIEW_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#141416] text-neutral-100">
      <div className="w-full border-b border-white/10 bg-[#18181B] py-2.5 px-4 text-center text-[11px] font-semibold tracking-[0.18em] text-[#E5E5E7]">
        NOW BOOKING 2026/2027 GRADUATION, EVENT &amp; PORTRAIT SESSIONS &bull; LIVE CONCERTS &amp;
        CORPORATE COVERAGE
      </div>

      <header className="border-b border-neutral-800/80 bg-[#141416]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-4">
          <Link href="/" aria-label="Charitha Dissanayaka Photography">
            <BrandLogo size="md" />
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-neutral-400 hover:text-[#D4AF37] transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <div className="w-full max-w-2xl rounded-3xl border border-white/10 bg-[#1B1B1F] p-6 sm:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.45)] space-y-8 animate-[popIn_0.4s_ease-out_both]">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] animate-[pulseRing_2.4s_ease-in-out_infinite]">
              <svg
                className="h-8 w-8"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#D4AF37]">
              Review Received
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Thank You, {review.reviewer_name}!
            </h1>
            <p className="max-w-lg text-sm sm:text-base leading-relaxed text-neutral-400">
              We truly appreciate you taking a moment to share your experience with
              Charitha Dissanayaka Photography.
            </p>
          </div>

          {/* Pending Moderation Notice */}
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-3.5 text-sm text-[#f3df9b]">
            <strong className="font-semibold text-[#D4AF37]">Pending Moderation:</strong>{' '}
            Your review has been submitted and will appear publicly on our website once
            approved by the studio team.
          </div>

          {/* Summary Details */}
          <dl className="grid gap-4 sm:grid-cols-2 rounded-xl border border-neutral-800 bg-[#141416] p-5 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Reference ID
              </dt>
              <dd className="mt-1 font-mono text-white">{review.id}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Category
              </dt>
              <dd className="mt-1 font-semibold text-[#D4AF37]">{review.category}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Rating
              </dt>
              <dd className="mt-1 flex items-center gap-1 text-[#D4AF37]">
                {Array.from({ length: review.rating }).map((_, i) => (
                  <svg
                    key={i}
                    className="h-4 w-4 fill-current"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                  >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.967a1 1 0 00.95.69h4.173c.969 0 1.371 1.24.588 1.81l-3.376 2.453a1 1 0 00-.364 1.118l1.287 3.966c.3.922-.755 1.688-1.54 1.118l-3.377-2.454a1 1 0 00-1.175 0l-3.377 2.454c-.784.57-1.838-.196-1.539-1.118l1.287-3.966a1 1 0 00-.364-1.118L2.05 9.394c-.783-.57-.38-1.81.588-1.81h4.173a1 1 0 00.95-.69l1.287-3.967z" />
                  </svg>
                ))}
                <span className="ml-1 text-neutral-300">{review.rating} / 5</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Venue / Campus
              </dt>
              <dd className="mt-1 text-neutral-200">
                {review.venue_campus || 'Not specified'}
              </dd>
            </div>
            {review.comment && (
              <div className="sm:col-span-2 border-t border-neutral-800 pt-4">
                <dt className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Your Note
                </dt>
                <dd className="mt-1.5 italic leading-relaxed text-neutral-300">
                  &ldquo;{review.comment}&rdquo;
                </dd>
              </div>
            )}
          </dl>

          {/* Navigation Actions */}
          <div className="grid gap-3 sm:grid-cols-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl border border-neutral-700 px-4 py-3 text-sm font-medium text-neutral-200 hover:border-[#D4AF37]/60 hover:text-white transition-colors"
            >
              Back to Home
            </Link>
            <Link
              href="/reviews"
              onClick={handleWriteAnother}
              className="inline-flex items-center justify-center rounded-xl border border-neutral-700 px-4 py-3 text-sm font-medium text-neutral-200 hover:border-[#D4AF37]/60 hover:text-white transition-colors"
            >
              Write Another Review
            </Link>
            <Link
              href="/request"
              className="inline-flex items-center justify-center rounded-xl bg-[#D4AF37] px-4 py-3 text-sm font-bold text-[#141416] hover:bg-[#e1bf4d] transition-colors"
            >
              Book a Shoot
            </Link>
          </div>

          {/* Social Links */}
          <div className="border-t border-neutral-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">
              Stay connected with us
            </p>
            <div className="flex items-center gap-3">
              <a
                href={DEFAULT_WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-700 bg-[#141416] text-neutral-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
              >
                <SocialIcon platform="whatsapp" className="h-4 w-4" />
              </a>
              <a
                href={DEFAULT_INSTAGRAM}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-700 bg-[#141416] text-neutral-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
              >
                <SocialIcon platform="instagram" className="h-4 w-4" />
              </a>
              <a
                href={DEFAULT_FACEBOOK}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-700 bg-[#141416] text-neutral-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
              >
                <SocialIcon platform="facebook" className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </main>

      <style jsx global>{`
        @keyframes popIn {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        @keyframes pulseRing {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(212, 175, 55, 0.25);
          }
          50% {
            box-shadow: 0 0 0 10px rgba(212, 175, 55, 0);
          }
        }
      `}</style>
    </div>
  )
}

export default function ReviewThankYouPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#141416] text-neutral-400 text-sm">
          Loading confirmation...
        </div>
      }
    >
      <ThankYouContent />
    </Suspense>
  )
}