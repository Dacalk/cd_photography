import { Suspense } from 'react'
import Link from 'next/link'
import { createAdminClient } from '@/app/lib/supabase/admin'
import BrandLogo from './BrandLogo'
import {
  SocialIcon,
  detectSocialPlatform,
  getDefaultPlatformLabel,
  getSocialHoverClass,
  normalizeExternalUrl,
  type SocialLinkItem,
} from './SocialIcon'

interface StudioContactRow {
  studio_phone?: string | null
  studio_email?: string | null
  instagram_url?: string | null
  facebook_url?: string | null
  social_links?: unknown
}

async function FooterContent() {
  const admin = createAdminClient()
  const { data } = await admin
    .from('studio_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  const settings = (data ?? {}) as StudioContactRow
  const studioPhone = settings.studio_phone?.trim() || ''
  const studioEmail =
    settings.studio_email?.trim() || 'charithadissanayaka5290@gmail.com'

  const socialItems: {
    id: string
    label: string
    url: string
    platform: ReturnType<typeof detectSocialPlatform>
  }[] = []

  if (Array.isArray(settings.social_links)) {
    for (let i = 0; i < settings.social_links.length; i++) {
      const entry = settings.social_links[i] as Partial<SocialLinkItem> | null
      if (!entry || typeof entry.url !== 'string') continue
      const normalized = normalizeExternalUrl(entry.url)
      if (!normalized) continue
      const platform = detectSocialPlatform(normalized, entry.label)
      socialItems.push({
        id: entry.id || `social-${i}`,
        label: entry.label?.trim() || getDefaultPlatformLabel(platform),
        url: normalized,
        platform,
      })
    }
  }

  if (socialItems.length === 0) {
    const ig = normalizeExternalUrl(settings.instagram_url)
    if (ig) {
      socialItems.push({
        id: 'legacy-instagram',
        label: 'Instagram',
        url: ig,
        platform: 'instagram',
      })
    }
    const fb = normalizeExternalUrl(settings.facebook_url)
    if (fb) {
      socialItems.push({
        id: 'legacy-facebook',
        label: 'Facebook',
        url: fb,
        platform: 'facebook',
      })
    }
  }

  return (
    <footer className="border-t border-stone-200 dark:border-neutral-800/90 bg-stone-100/80 dark:bg-neutral-950/90 transition-colors">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 grid gap-10 md:grid-cols-3">
        {/* Left Column: Signature Logo & Tagline */}
        <div className="space-y-4">
          <Link
            href="/"
            aria-label="Charitha Dissanayaka Photography"
            className="inline-block hover:opacity-90 transition-opacity"
          >
            <BrandLogo size="xl" />
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-stone-600 dark:text-neutral-400">
            Capturing timeless graduation, celebration, and portrait stories
            across Sri Lanka.
          </p>
        </div>

        {/* Middle Column: Quick Links */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
            Explore
          </p>
          <ul className="space-y-2.5 text-sm text-stone-700 dark:text-neutral-300">
            <li>
              <Link
                href="/#services"
                className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
              >
                Services
              </Link>
            </li>
            <li>
              <Link
                href="/#portfolio"
                className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
              >
                Portfolio
              </Link>
            </li>
            <li>
              <Link
                href="/gallery"
                className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
              >
                Gallery
              </Link>
            </li>
            <li>
              <Link
                href="/#reviews"
                className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
              >
                Reviews
              </Link>
            </li>
            <li>
              <Link
                href="/book"
                className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
              >
                Request a Shoot
              </Link>
            </li>
          </ul>
        </div>

        {/* Right Column: Direct Contact & Action */}
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
            Get in Touch
          </p>
          <div className="space-y-2 text-sm text-stone-700 dark:text-neutral-300">
            {studioPhone && (
              <p>
                <a
                  href={`tel:${studioPhone.replace(/\s+/g, '')}`}
                  className="hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
                >
                  {studioPhone}
                </a>
              </p>
            )}
            <p>
              <a
                href={`mailto:${studioEmail}`}
                className="break-all hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
              >
                {studioEmail}
              </a>
            </p>
          </div>

          {socialItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              {socialItems.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.label}
                  title={item.label}
                  className={`w-11 h-11 rounded-full border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/90 text-stone-700 dark:text-neutral-200 inline-flex items-center justify-center hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ${getSocialHoverClass(
                    item.platform
                  )}`}
                >
                  <SocialIcon platform={item.platform} className="w-5 h-5" />
                </a>
              ))}
            </div>
          )}

          <div className="pt-1">
            <Link
              href="/book"
              className="inline-flex items-center rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300 hover:shadow-amber-400/35 hover:-translate-y-0.5 transition-all duration-200"
            >
              Book Your Session
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-stone-200 dark:border-neutral-800/80 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center sm:text-left text-xs text-stone-500 dark:text-neutral-500">
          &copy; 2026 Charitha Dissanayaka Photography. All rights reserved.
        </div>
      </div>
    </footer>
  )
}

export default function PublicFooter() {
  return (
    <Suspense
      fallback={
        <footer className="border-t border-neutral-800/90 bg-neutral-950/90 py-10 text-center text-xs text-neutral-500">
          &copy; 2026 Charitha Dissanayaka Photography. All rights reserved.
        </footer>
      }
    >
      <FooterContent />
    </Suspense>
  )
}
