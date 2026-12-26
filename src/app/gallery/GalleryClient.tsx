'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export interface PublicGalleryCategory {
  id: string
  name: string
  slug: string
  headline: string
}

export interface PublicGalleryPhoto {
  id: string
  category_id: string
  title: string | null
  caption: string | null
  image_url: string
  created_at?: string
}

interface GalleryClientProps {
  categories: PublicGalleryCategory[]
  photos: PublicGalleryPhoto[]
  initialCategorySlug?: string
}

export default function GalleryClient({
  categories,
  photos,
  initialCategorySlug,
}: GalleryClientProps) {
  const matchedInitial =
    initialCategorySlug &&
    categories.some(
      (c) => c.slug.toLowerCase() === initialCategorySlug.toLowerCase()
    )
      ? categories.find(
          (c) => c.slug.toLowerCase() === initialCategorySlug.toLowerCase()
        )!.slug
      : 'all'

  const [activeSlug, setActiveSlug] = useState<string>(matchedInitial)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const categoryById = new Map(categories.map((c) => [c.id, c]))
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]))

  const photoCounts = new Map<string, number>()
  for (const photo of photos) {
    photoCounts.set(
      photo.category_id,
      (photoCounts.get(photo.category_id) ?? 0) + 1
    )
  }

  const activeCategory =
    activeSlug === 'all' ? null : categoryBySlug.get(activeSlug) ?? null

  const filteredPhotos = activeCategory
    ? photos.filter((p) => p.category_id === activeCategory.id)
    : photos

  useEffect(() => {
    if (lightboxIndex === null) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setLightboxIndex(null)
      } else if (event.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null || filteredPhotos.length === 0
            ? null
            : (prev + 1) % filteredPhotos.length
        )
      } else if (event.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null || filteredPhotos.length === 0
            ? null
            : (prev - 1 + filteredPhotos.length) % filteredPhotos.length
        )
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxIndex, filteredPhotos.length])

  const activeLightboxPhoto =
    lightboxIndex !== null ? filteredPhotos[lightboxIndex] ?? null : null

  return (
    <div className="space-y-8">
      {/* Top Category Filter Bar with thin divider beneath */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E0DDD5] dark:border-white/10 pb-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSlug('all')
              setLightboxIndex(null)
            }}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
              activeSlug === 'all'
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#141416]'
                : 'border-[#E0DDD5] dark:border-white/10 bg-white dark:bg-[#1B1B20] text-[#141416] dark:text-neutral-300 hover:border-[#D4AF37]/60 hover:text-[#B08D1E] dark:hover:text-[#D4AF37]'
            }`}
          >
            <span>ALL</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                activeSlug === 'all'
                  ? 'bg-[#141416]/15 text-[#141416]'
                  : 'bg-[#EAE6DF] dark:bg-white/10 text-[#5E5E68] dark:text-neutral-300'
              }`}
            >
              {photos.length}
            </span>
          </button>

          {categories.map((cat) => {
            const count = photoCounts.get(cat.id) ?? 0
            const isActive = activeSlug === cat.slug
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveSlug(cat.slug)
                  setLightboxIndex(null)
                }}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#141416]'
                    : 'border-[#E0DDD5] dark:border-white/10 bg-white dark:bg-[#1B1B20] text-[#141416] dark:text-neutral-300 hover:border-[#D4AF37]/60 hover:text-[#B08D1E] dark:hover:text-[#D4AF37]'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                    isActive
                      ? 'bg-[#141416]/15 text-[#141416]'
                      : 'bg-[#EAE6DF] dark:bg-white/10 text-[#5E5E68] dark:text-neutral-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        <Link
          href="/book"
          className="inline-flex items-center rounded-xl bg-[#D4AF37] px-4 py-2 text-xs sm:text-sm font-semibold text-[#141416] hover:bg-[#e1be4d] transition-colors"
        >
          Book a Similar Shoot
        </Link>
      </div>

      {/* Full-Width Masonry Grid preserving natural aspect ratios */}
      {filteredPhotos.length === 0 ? (
        <div className="rounded-2xl border border-[#E0DDD5] dark:border-neutral-800 bg-white dark:bg-neutral-900/40 p-14 text-center space-y-3 shadow-sm dark:shadow-none">
          <p className="text-base font-medium text-[#141416] dark:text-neutral-200">
            No photos published in this category yet.
          </p>
          <p className="text-sm text-[#5E5E68] dark:text-neutral-400">
            Check another category or request a custom shoot quote for your
            occasion.
          </p>
          <div className="pt-2">
            <Link
              href="/book"
              className="inline-flex items-center rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#141416] hover:bg-[#e1be4d] transition-colors"
            >
              Request Custom Quote
            </Link>
          </div>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-2.5 sm:gap-3 space-y-2.5 sm:space-y-3">
          {filteredPhotos.map((photo, index) => {
            const cat = categoryById.get(photo.category_id)
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(index)}
                aria-label={photo.title || cat?.name || 'View portfolio photo'}
                className="group relative block w-full break-inside-avoid overflow-hidden bg-[#EAE6DF] dark:bg-neutral-900 cursor-pointer rounded-[2px] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.image_url}
                  alt={photo.title || cat?.name || 'Portfolio photo'}
                  loading="lazy"
                  className="block w-full h-auto transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white">
                    {photo.title || cat?.name || 'View frame'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Full-Screen Lightbox */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo lightbox"
          className="always-dark fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-sm p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="self-end rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:border-[#D4AF37] hover:bg-white/20 hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              Close (Esc)
            </button>

            <div className="w-full flex items-center justify-center gap-3 sm:gap-5">
              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + filteredPhotos.length) %
                        filteredPhotos.length
                    )
                  }
                  className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-full bg-white/10 text-white border border-white/20 backdrop-blur-md hover:border-[#D4AF37] hover:bg-white/20 hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4 rotate-180"
                    aria-hidden="true"
                  >
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              )}

              <div className="flex-1 min-w-0 flex items-center justify-center max-h-[75vh]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeLightboxPhoto.image_url}
                  alt={activeLightboxPhoto.title || 'Gallery photo'}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
                />
              </div>

              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex + 1) % filteredPhotos.length
                    )
                  }
                  className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-full bg-white/10 text-white border border-white/20 backdrop-blur-md hover:border-[#D4AF37] hover:bg-white/20 hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              )}
            </div>

            <div className="text-center space-y-1">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {categoryById.get(activeLightboxPhoto.category_id) && (
                  <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#F5D77A]">
                    {categoryById.get(activeLightboxPhoto.category_id)!.name}
                  </span>
                )}
                {activeLightboxPhoto.title && (
                  <p className="text-sm font-semibold text-white">
                    {activeLightboxPhoto.title}
                  </p>
                )}
              </div>
              {activeLightboxPhoto.caption && (
                <p className="text-xs text-zinc-200">
                  {activeLightboxPhoto.caption}
                </p>
              )}
              <p className="text-[11px] text-zinc-300 tabular-nums">
                {lightboxIndex + 1} / {filteredPhotos.length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
