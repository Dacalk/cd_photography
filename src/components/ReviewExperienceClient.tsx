'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export type ReviewCategory = 'GRADUATION' | 'EVENT' | 'BIRTHDAY' | 'PORTRAIT';

export interface ReviewItem {
  id: string;
  reviewer_name: string;
  venue_campus?: string | null;
  category: ReviewCategory;
  rating: number;
  comment: string;
  status?: string;
}

const CATEGORIES: ReviewCategory[] = ['GRADUATION', 'EVENT', 'BIRTHDAY', 'PORTRAIT'];
export const LAST_REVIEW_STORAGE_KEY = 'cd_last_review';

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Exceptional',
};

const TICKER_ITEMS = [
  'NOW BOOKING 2026/2027 GRADUATION, EVENT & PORTRAIT SESSIONS',
  'LIVE CONCERTS & CORPORATE COVERAGE',
  'INDIVIDUAL, GROUP & COUPLE PHOTOGRAPHY',
];

export default function ReviewExperienceClient({
  initialReviews,
  initialAverage,
  initialCount,
}: {
  initialReviews: ReviewItem[];
  initialAverage: number;
  initialCount: number;
}) {
  const router = useRouter();
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [category, setCategory] = useState<ReviewCategory>('GRADUATION');
  const [reviewerName, setReviewerName] = useState('');
  const [venueCampus, setVenueCampus] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayedRating = hoverRating ?? rating;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = reviewerName.trim();
    const trimmedComment = comment.trim();

    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setError('Please select a star rating.');
      return;
    }
    if (trimmedComment.length < 10) {
      setError('Please write at least 10 characters about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewer_name: trimmedName,
          venue_campus: venueCampus.trim() || null,
          category,
          rating,
          comment: trimmedComment,
          status: 'pending',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not submit your review. Please try again.');
        setSubmitting(false);
        return;
      }

      const id = String(data.review?.id ?? data.id ?? `RV-${Date.now().toString().slice(-6)}`);
      const payload = {
        id,
        reviewer_name: data.review?.reviewer_name ?? data.reviewer_name ?? trimmedName,
        venue_campus: data.review?.venue_campus ?? data.venue_campus ?? (venueCampus.trim() || null),
        category: data.review?.category ?? data.category ?? category,
        rating: Number(data.review?.rating ?? data.rating ?? rating),
      };

      try {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem(LAST_REVIEW_STORAGE_KEY, JSON.stringify(payload));
        }
      } catch {
        // Ignore sessionStorage errors in restricted contexts
      }

      router.push(`/reviews/thank-you?ref=${encodeURIComponent(id)}`);
    } catch {
      setError('Network error while submitting your review. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#141416] text-[#F4F4F6] flex flex-col">
      {/* Top Ticker Bar */}
      <div className="w-full overflow-hidden border-b border-white/10 bg-[#18181B] py-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#E5E5E7]">
        <div className="flex w-max animate-[marquee_28s_linear_infinite] gap-10 whitespace-nowrap px-4">
          {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map((text, idx) => (
            <span key={`${text}-${idx}`} className="inline-flex items-center gap-3">
              <span>{text}</span>
              <span className="text-[#D4AF37]">•</span>
            </span>
          ))}
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#1D1D21] px-4 py-2 text-xs font-medium text-white/90 transition duration-200 hover:-translate-x-0.5 hover:border-[#D4AF37]/70 hover:text-[#D4AF37]"
        >
          <span className="transition-transform duration-200 group-hover:-translate-x-0.5">←</span>
          <span>Back to Landing Page</span>
        </Link>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Column */}
          <section className="lg:col-span-5 space-y-6 animate-[fadeUp_0.45s_ease-out_both]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
                CLIENT FEEDBACK
              </p>
              <h1 className="mt-2 text-4xl sm:text-5xl font-bold tracking-tight text-white">
                Share Your Experience
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/65">
                Your words help future graduates, families, and event organizers know what it feels
                like to work together.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#1B1B1F] p-5 transition duration-300 hover:border-[#D4AF37]/40">
              <div>
                <div className="flex items-center gap-1 text-sm text-[#D4AF37]">
                  {'★★★★★'.split('').map((s, i) => (
                    <span
                      key={i}
                      className="inline-block transition-transform duration-200 hover:scale-125"
                    >
                      {s}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-white/55">
                  Based on {initialCount > 0 ? `${initialCount}+` : '120+'} Verified Sessions
                </p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold text-[#D4AF37]">
                  {initialAverage.toFixed(2)}
                </div>
                <div className="text-[10px] font-semibold tracking-[0.18em] text-white/45">
                  OUT OF 5.0
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/55">
                RECENT CLIENT WORDS
              </p>
              {initialReviews.slice(0, 3).map((review) => (
                <article
                  key={review.id}
                  className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/35"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">{review.reviewer_name}</h2>
                    <span className="rounded border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-[#D4AF37]">
                      {review.category}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs italic leading-relaxed text-white/70">
                    “{review.comment}”
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Right Column */}
          <section className="lg:col-span-7 animate-[fadeUp_0.55s_ease-out_both]">
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl border border-white/10 bg-[#1B1B1F] p-6 sm:p-8 space-y-6 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
                    VERIFIED SESSION REVIEW
                  </p>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
                    Write Your Review
                  </h2>
                </div>
                <span className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 text-xs font-medium text-[#D4AF37]">
                  ~1 min
                </span>
              </div>

              {/* Dynamic Star Rating */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141416] px-4 py-3.5">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
                    STAR RATING
                  </div>
                  <div className="text-xs text-white/55">Tap or hover to rate your session</div>
                </div>
                <div
                  className="flex items-center gap-0.5"
                  onMouseLeave={() => setHoverRating(null)}
                  role="radiogroup"
                  aria-label="Star rating"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= displayedRating;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`Rate ${star} out of 5`}
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => setRating(star)}
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 cursor-pointer ${
                          active ? 'text-[#D4AF37]' : 'text-white/25 hover:text-[#D4AF37]/70'
                        }`}
                      >
                        <span className="pointer-events-none select-none leading-none">★</span>
                      </button>
                    );
                  })}
                  <span className="ml-2 min-w-[138px] text-xs font-semibold text-[#D4AF37] tabular-nums">
                    {displayedRating} / 5{' '}
                    <span className="font-normal text-white/55">
                      — {RATING_LABELS[displayedRating]}
                    </span>
                  </span>
                </div>
              </div>

              {/* Dynamic Category Pills */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
                  SESSION CATEGORY
                </span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {CATEGORIES.map((item) => {
                    const active = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCategory(item)}
                        className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-[0.12em] transition duration-200 active:scale-95 ${
                          active
                            ? 'bg-[#D4AF37] text-[#141416] shadow-[0_0_20px_rgba(212,175,55,0.28)]'
                            : 'border border-white/15 bg-[#141416] text-white/75 hover:border-[#D4AF37]/50 hover:text-white'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reviewer-name"
                    className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75"
                  >
                    YOUR NAME
                  </label>
                  <input
                    id="reviewer-name"
                    type="text"
                    required
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="e.g., Amanda Senanayake"
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#141416] px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="venue-campus"
                    className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75"
                  >
                    VENUE / CAMPUS (OPTIONAL)
                  </label>
                  <input
                    id="venue-campus"
                    type="text"
                    value={venueCampus}
                    onChange={(e) => setVenueCampus(e.target.value)}
                    placeholder="e.g., BMICH · NSBM · Colombo"
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#141416] px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-comment"
                  className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75"
                >
                  YOUR REVIEW
                </label>
                <textarea
                  id="review-comment"
                  rows={5}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell us about your shoot experience, delivery speed, and favorite moments..."
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#141416] px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-[#D4AF37]"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-white/10 pt-5">
                <Link
                  href="/"
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="group inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#141416] transition duration-200 hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <span>{submitting ? 'Submitting...' : 'Submit Review'}</span>
                  <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                    ›
                  </span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>

      <style jsx global>{`
        @keyframes marquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-33.333%);
          }
        }
        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}