import { Suspense } from 'react'
import Link from 'next/link'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import PublicHeader from './components/PublicHeader'
import PublicFooter from './components/PublicFooter'
import CircularChevron from './components/CircularChevron'

interface ServiceRow {
  id: string
  name: string
  description: string | null
}

interface GalleryCategoryRow {
  id: string
  name: string
  slug: string
  headline: string
  description: string | null
  sort_order: number
}

interface GalleryPhotoRow {
  id: string
  category_id: string
  image_url: string
  is_cover: boolean
  created_at: string
}

interface PublicTestimonialRow {
  id: string
  client_name: string
  shoot_type: string
  rating: number
  feedback: string
  event_location: string | null
}

const SERVICE_ACCENT_CLASSES = [
  'hover:border-amber-400/50 hover:shadow-lg hover:shadow-amber-500/10',
  'hover:border-sky-400/50 hover:shadow-lg hover:shadow-sky-500/10',
  'hover:border-emerald-400/50 hover:shadow-lg hover:shadow-emerald-500/10',
  'hover:border-rose-400/50 hover:shadow-lg hover:shadow-rose-500/10',
  'hover:border-violet-400/50 hover:shadow-lg hover:shadow-violet-500/10',
] as const

const FALLBACK_PORTFOLIO_CATEGORIES = [
  {
    id: 'fallback-graduation',
    name: 'Graduation',
    slug: 'graduation',
    headline: 'Convocation Portraits',
    description: 'Golden-hour campus sessions and family keepsakes.',
    photoCount: 0,
    coverUrl: null as string | null,
  },
  {
    id: 'fallback-birthdays',
    name: 'Birthdays',
    slug: 'birthdays',
    headline: 'Milestone Celebrations',
    description: 'Candid coverage capturing every laugh and toast.',
    photoCount: 0,
    coverUrl: null as string | null,
  },
  {
    id: 'fallback-events',
    name: 'Events & Functions',
    slug: 'events-functions',
    headline: 'Corporate & Cultural',
    description: 'Multi-hour event storytelling with crisp lighting.',
    photoCount: 0,
    coverUrl: null as string | null,
  },
  {
    id: 'fallback-portraits',
    name: 'Portraits',
    slug: 'portraits',
    headline: 'Editorial & Studio',
    description: 'Refined lighting for individual and couple shoots.',
    photoCount: 0,
    coverUrl: null as string | null,
  },
]

async function ClientTestimonials() {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('testimonials')
    .select('id, client_name, shoot_type, rating, feedback, event_location')
    .eq('is_featured', true)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error loading featured testimonials:', error)
  }

  const testimonials = (!error && data ? data : []) as PublicTestimonialRow[]

  return (
    <section
      id="reviews"
      className="border-t border-neutral-800/80 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Client Stories
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Words from Happy Clients
          </h2>
        </div>
        <Link
          href="/book"
          className="self-start sm:self-auto inline-flex items-center rounded-xl border border-amber-500/40 dark:border-amber-400/40 bg-amber-400/10 px-4 py-2 text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-400 hover:text-neutral-950 transition-all duration-200"
        >
          Book a Similar Shoot
        </Link>
      </div>

      {testimonials.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <p className="text-sm sm:text-base text-stone-600 dark:text-neutral-300">
            Client stories from recent graduation, birthday, and event shoots
            will appear here soon.
          </p>
          <Link
            href="/book"
            className="shrink-0 inline-flex items-center rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-all duration-200"
          >
            Request a Custom Quote
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {testimonials.map((review) => {
            const stars = Math.min(
              5,
              Math.max(1, Math.round(review.rating || 5))
            )
            return (
              <blockquote
                key={review.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 transition-colors hover:border-stone-300 dark:hover:border-neutral-700"
              >
                <div className="space-y-3">
                  <p
                    aria-label={`${stars} out of 5 stars`}
                    className="text-sm tracking-wide text-amber-500 dark:text-amber-400"
                  >
                    {'★'.repeat(stars)}
                    {'☆'.repeat(5 - stars)}
                  </p>
                  <p className="text-sm leading-relaxed text-stone-700 dark:text-neutral-300">
                    &ldquo;{review.feedback}&rdquo;
                  </p>
                </div>
                <footer className="mt-6 border-t border-stone-200 dark:border-neutral-800/80 pt-4">
                  <p className="text-sm font-medium text-stone-900 dark:text-neutral-100">
                    {review.client_name}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-neutral-400">
                    {review.shoot_type}
                    {review.event_location ? ` • ${review.event_location}` : ''}
                  </p>
                </footer>
              </blockquote>
            )
          })}
        </div>
      )}
    </section>
  )
}

async function ServicesList() {
  const supabase = await createClient()
  const { data: servicesData, error: servicesError } = await supabase
    .from('services')
    .select('id, name, description')
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  const services: ServiceRow[] =
    servicesError || !servicesData ? [] : (servicesData as ServiceRow[])

  if (services.length === 0) {
    return (
      <div className="mt-12 rounded-2xl border border-neutral-800 bg-neutral-900/50 p-10 text-center">
        <p className="text-base font-medium text-neutral-200">
          Custom photography packages are available on request.
        </p>
        <p className="mt-2 text-sm text-neutral-400">
          Share your shoot details and we will send a tailored quotation for
          your event.
        </p>
        <Link
          href="/book"
          className="group mt-6 inline-flex items-center gap-2.5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors"
        >
          <span>Request Quote</span>
          <CircularChevron variant="gold" />
        </Link>
      </div>
    )
  }

  return (
    <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {services.map((service, index) => {
        const accentClass =
          SERVICE_ACCENT_CLASSES[index % SERVICE_ACCENT_CLASSES.length]
        return (
          <article
            key={service.id}
            className={`group flex flex-col justify-between rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 transition-all duration-200 ${accentClass}`}
          >
            <div>
              <h3 className="text-lg font-semibold text-stone-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-300 transition-colors">
                {service.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-neutral-400">
                {service.description ||
                  'Tailored photography coverage designed around your schedule and creative preferences.'}
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-stone-200 dark:border-neutral-800/80">
              <Link
                href={`/book?service=${encodeURIComponent(service.id)}`}
                className="inline-flex items-center justify-between w-full px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-neutral-900 border border-stone-200 dark:border-neutral-800 text-sm text-amber-700 dark:text-amber-400 group-hover:bg-amber-400 group-hover:text-neutral-950 group-hover:border-amber-400 font-medium transition-all duration-200"
              >
                <span>Request Quote</span>
                <CircularChevron />
              </Link>
            </div>
          </article>
        )
      })}
    </div>
  )
}

async function PortfolioCategories() {
  const supabase = await createClient()

  const [categoriesResult, photosResult] = await Promise.all([
    supabase
      .from('gallery_categories')
      .select('id, name, slug, headline, description, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('gallery_photos')
      .select('id, category_id, image_url, is_cover, created_at')
      .order('created_at', { ascending: false }),
  ])

  const photos = (photosResult.data ?? []) as GalleryPhotoRow[]
  const photosByCategory = new Map<string, GalleryPhotoRow[]>()
  for (const photo of photos) {
    const list = photosByCategory.get(photo.category_id) ?? []
    list.push(photo)
    photosByCategory.set(photo.category_id, list)
  }

  const cards =
    categoriesResult.error || !categoriesResult.data
      ? FALLBACK_PORTFOLIO_CATEGORIES
      : (categoriesResult.data as GalleryCategoryRow[]).map((cat) => {
          const catPhotos = photosByCategory.get(cat.id) ?? []
          const coverPhoto =
            catPhotos.find((p) => p.is_cover) ?? catPhotos[0] ?? null
          return {
            id: cat.id,
            name: cat.name,
            slug: cat.slug,
            headline: cat.headline,
            description:
              cat.description ?? 'Curated photography from recent sessions.',
            photoCount: catPhotos.length,
            coverUrl: coverPhoto?.image_url ?? null,
          }
        })

  return (
    <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-start">
      {cards.map((item, index) => (
        <Link
          key={item.id}
          href={`/gallery?category=${encodeURIComponent(item.slug)}`}
          className={`group relative block min-h-[420px] sm:min-h-[460px] lg:min-h-[500px] overflow-hidden rounded-2xl border border-neutral-800/80 transition-colors hover:border-amber-400/50 ${
            index % 2 === 1 ? 'lg:mt-8' : 'lg:mt-0'
          } ${
            item.coverUrl
              ? 'bg-neutral-950'
              : 'bg-gradient-to-b from-neutral-900 to-neutral-950'
          }`}
        >
          {item.coverUrl && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.coverUrl}
                alt={item.headline}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15"
              />
            </>
          )}

          {item.photoCount > 1 && (
            <div className="absolute top-4 right-4 z-10 rounded-full border border-white/15 bg-black/45 backdrop-blur-sm px-3 py-1 text-xs font-semibold text-white">
              +{item.photoCount - 1}
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-6">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-400">
              {item.name}
            </span>
            <h3 className="mt-1 text-xl font-semibold text-white group-hover:text-amber-300 transition-colors">
              {item.headline}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-neutral-300 line-clamp-2">
              {item.description}
            </p>
          </div>
        </Link>
      ))}
    </div>
  )
}

async function RecentWorkGrid() {
  const supabase = await createClient()
  const { data: photosData, count } = await supabase
    .from('gallery_photos')
    .select('id, title, image_url', { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(9)

  const photos = (photosData ?? []) as {
    id: string
    title: string | null
    image_url: string
  }[]

  if (photos.length === 0) {
    return null
  }

  const totalPhotos = count ?? photos.length
  const extraCount = totalPhotos > 9 ? totalPhotos - 9 : 0

  return (
    <div className="mt-16 pt-12 border-t border-neutral-800/70">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
            Recent Work
          </p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-neutral-100">
            Latest frames from the studio
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/gallery"
            className="inline-flex items-center rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-medium text-amber-300 hover:bg-amber-400 hover:text-neutral-950 transition-all duration-200"
          >
            Open Gallery
          </Link>
          <Link
            href="/book"
            className="inline-flex items-center rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-all duration-200"
          >
            Book a Similar Shoot
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-3 gap-1.5 sm:gap-2">
        {photos.map((photo, index) => {
          const isNinthWithMore = index === 8 && extraCount > 0
          return (
            <Link
              key={photo.id}
              href="/gallery"
              className="aspect-square w-full overflow-hidden relative bg-neutral-900 group rounded-none sm:rounded-[2px] block"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.image_url}
                alt={photo.title || 'Studio photograph'}
                className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
              />
              {isNinthWithMore ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[1px] text-white text-2xl sm:text-3xl font-semibold">
                  +{extraCount}
                </div>
              ) : (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors"
                />
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 transition-colors">
      <PublicHeader />

      <main>
        {/* Hero Section with Multi-Tone Ambient Radial Glows */}
        <section className="relative overflow-hidden border-b border-stone-200 dark:border-neutral-800/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-amber-500/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-10 right-1/5 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 h-96 w-[36rem] rounded-full bg-indigo-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(251,191,36,0.10),_transparent_58%)]"
          />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-32">
            <p className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 dark:border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-medium tracking-wide text-amber-700 dark:text-amber-300">
              Custom Quotations &bull; Tailored Coverage
            </p>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100 sm:text-6xl leading-[1.1]">
              Timeless stories for your most{' '}
              <span className="text-amber-600 dark:text-amber-400">unforgettable</span> moments.
            </h1>
            <p className="mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-stone-600 dark:text-neutral-300/90">
              Specializing in{' '}
              <span className="text-stone-900 dark:text-neutral-100 font-medium">Graduation</span>,{' '}
              <span className="text-stone-900 dark:text-neutral-100 font-medium">Birthdays</span>,{' '}
              <span className="text-stone-900 dark:text-neutral-100 font-medium">
                Events &amp; Functions
              </span>
              , and{' '}
              <span className="text-stone-900 dark:text-neutral-100 font-medium">Portraits</span>.
              Tell us about your date, venue, and vision—we craft a custom
              quotation around what matters most to you.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row sm:items-center gap-4">
              <Link
                href="/book"
                className="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-6 py-3 text-sm font-semibold text-neutral-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300 hover:shadow-amber-400/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
              >
                <span>Request a Custom Quote</span>
                <CircularChevron variant="gold" />
              </Link>
              <a
                href="#services"
                className="inline-flex items-center justify-center rounded-xl border border-stone-300 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 px-6 py-3.5 text-sm font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-500/50 dark:hover:border-amber-400/50 hover:text-amber-600 dark:hover:text-amber-300 hover:shadow-lg hover:shadow-amber-500/10 transition-all duration-200"
              >
                Explore Services
              </a>
            </div>
          </div>
        </section>

        {/* Services Section */}
        <section
          id="services"
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
                Services
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                Photography built around your occasion
              </h2>
            </div>
            <p className="max-w-md text-sm text-stone-600 dark:text-neutral-400">
              Every session is quoted individually based on duration, location,
              and deliverables.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="mt-12 text-neutral-500 text-sm">
                Loading services...
              </div>
            }
          >
            <ServicesList />
          </Suspense>
        </section>

        {/* Portfolio Section */}
        <section
          id="portfolio"
          className="border-t border-stone-200 dark:border-neutral-800/80 bg-stone-100/60 dark:bg-neutral-900/20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-amber-600 dark:text-amber-400">
                  Portfolio
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
                  Selected categories
                </h2>
              </div>
              <Link
                href="/gallery"
                className="group self-start sm:self-auto inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl border border-amber-500/40 dark:border-amber-400/40 bg-amber-400/10 text-sm text-amber-700 dark:text-amber-300 hover:bg-amber-400 hover:text-neutral-950 font-medium transition-all duration-200"
              >
                <span>View Full Gallery</span>
                <CircularChevron />
              </Link>
            </div>

            <Suspense
              fallback={
                <div className="mt-10 text-neutral-500 text-sm">
                  Loading portfolio categories...
                </div>
              }
            >
              <PortfolioCategories />
            </Suspense>

            <Suspense fallback={null}>
              <RecentWorkGrid />
            </Suspense>
          </div>
        </section>

        {/* Reviews Section */}
        <Suspense fallback={null}>
          <ClientTestimonials />
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  )
}
