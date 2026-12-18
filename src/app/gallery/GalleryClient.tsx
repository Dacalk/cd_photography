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
      {/* Dynamic Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSlug('all')
              setLightboxIndex(null)
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
              activeSlug === 'all'
                ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                : 'border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:text-neutral-100'
            }`}
          >
            <span>All</span>
            <span className="rounded-full bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300">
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
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                  isActive
                    ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                    : 'border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:text-neutral-100'
                }`}
              >
                <span>{cat.name}</span>
                <span className="rounded-full bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300">
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        <Link
          href="/book"
          className="inline-flex items-center rounded-xl bg-amber-400 px-4 py-2 text-xs sm:text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
        >
          Book a Similar Shoot
        </Link>
      </div>

      {/* Photo Grid: Exact 3-Column Square Contact Sheet */}
      {filteredPhotos.length === 0 ? (
        <div className="max-w-5xl mx-auto rounded-2xl border border-neutral-800 bg-neutral-900/40 p-14 text-center space-y-3">
          <p className="text-base font-medium text-neutral-200">
            No photos published in this category yet.
          </p>
          <p className="text-sm text-neutral-400">
            Check another category or request a custom shoot quote for your
            occasion.
          </p>
          <div className="pt-2">
            <Link
              href="/book"
              className="inline-flex items-center rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
            >
              Request Custom Quote
            </Link>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto grid grid-cols-3 gap-1.5 sm:gap-2">
          {filteredPhotos.map((photo, index) => {
            const cat = categoryById.get(photo.category_id)
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(index)}
                aria-label={photo.title || cat?.name || 'View portfolio photo'}
                className="aspect-square w-full overflow-hidden relative bg-neutral-900 group cursor-pointer rounded-none sm:rounded-[2px] focus:outline-none focus:ring-2 focus:ring-amber-400/60"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.image_url}
                  alt={photo.title || cat?.name || 'Portfolio photo'}
                  className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors"
                />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 sm:p-8"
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
              className="self-end rounded-lg border border-neutral-700 bg-neutral-900/90 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
            >
              Close (Esc)
            </button>

            <div className="relative w-full flex items-center justify-center">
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
                  className="absolute left-2 sm:left-4 z-10 rounded-full border border-neutral-700 bg-neutral-950/85 px-3.5 py-2 text-sm text-neutral-100 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  &larr;
                </button>
              )}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeLightboxPhoto.image_url}
                alt={activeLightboxPhoto.title || 'Gallery photo'}
                className="max-h-[88vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
              />

              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex + 1) % filteredPhotos.length
                    )
                  }
                  className="absolute right-2 sm:right-4 z-10 rounded-full border border-neutral-700 bg-neutral-950/85 px-3.5 py-2 text-sm text-neutral-100 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  &rarr;
                </button>
              )}
            </div>

            <div className="text-center space-y-1">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {categoryById.get(activeLightboxPhoto.category_id) && (
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                    {categoryById.get(activeLightboxPhoto.category_id)!.name}
                  </span>
                )}
                {activeLightboxPhoto.title && (
                  <p className="text-sm font-semibold text-neutral-100">
                    {activeLightboxPhoto.title}
                  </p>
                )}
              </div>
              {activeLightboxPhoto.caption && (
                <p className="text-xs text-neutral-400">
                  {activeLightboxPhoto.caption}
                </p>
              )}
              <p className="text-[11px] text-neutral-500">
                {lightboxIndex + 1} / {filteredPhotos.length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
