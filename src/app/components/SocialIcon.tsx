export type SocialPlatform =
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'whatsapp'
  | 'x'
  | 'linkedin'
  | 'behance'
  | 'pinterest'
  | 'globe'

export interface SocialLinkItem {
  id: string
  label: string
  url: string
}

export function detectSocialPlatform(
  url: string,
  label?: string
): SocialPlatform {
  const combined = `${url} ${label ?? ''}`.toLowerCase()

  if (combined.includes('instagram.com') || combined.includes('instagr.am')) {
    return 'instagram'
  }
  if (
    combined.includes('facebook.com') ||
    combined.includes('fb.com') ||
    combined.includes('fb.watch')
  ) {
    return 'facebook'
  }
  if (combined.includes('tiktok.com')) return 'tiktok'
  if (combined.includes('youtube.com') || combined.includes('youtu.be')) {
    return 'youtube'
  }
  if (combined.includes('wa.me') || combined.includes('whatsapp.com')) {
    return 'whatsapp'
  }
  if (combined.includes('x.com') || combined.includes('twitter.com')) {
    return 'x'
  }
  if (combined.includes('linkedin.com')) return 'linkedin'
  if (combined.includes('behance.net')) return 'behance'
  if (combined.includes('pinterest.com')) return 'pinterest'

  const lbl = (label ?? '').toLowerCase()
  if (lbl.includes('instagram')) return 'instagram'
  if (lbl.includes('facebook')) return 'facebook'
  if (lbl.includes('tiktok')) return 'tiktok'
  if (lbl.includes('youtube')) return 'youtube'
  if (lbl.includes('whatsapp')) return 'whatsapp'
  if (lbl === 'x' || lbl.includes('twitter')) return 'x'
  if (lbl.includes('linkedin')) return 'linkedin'
  if (lbl.includes('behance')) return 'behance'
  if (lbl.includes('pinterest')) return 'pinterest'

  return 'globe'
}

export function getDefaultPlatformLabel(platform: SocialPlatform): string {
  switch (platform) {
    case 'instagram':
      return 'Instagram'
    case 'facebook':
      return 'Facebook'
    case 'tiktok':
      return 'TikTok'
    case 'youtube':
      return 'YouTube'
    case 'whatsapp':
      return 'WhatsApp'
    case 'x':
      return 'X'
    case 'linkedin':
      return 'LinkedIn'
    case 'behance':
      return 'Behance'
    case 'pinterest':
      return 'Pinterest'
    default:
      return 'Website'
  }
}

export function getSocialHoverClass(platform: SocialPlatform): string {
  switch (platform) {
    case 'instagram':
      return 'hover:border-pink-500/60 hover:bg-gradient-to-tr hover:from-amber-500/20 hover:via-pink-500/20 hover:to-purple-500/20 hover:text-pink-600 dark:hover:text-white'
    case 'facebook':
      return 'hover:border-blue-500/60 hover:bg-blue-500/15 hover:text-blue-600 dark:hover:text-blue-400'
    case 'youtube':
      return 'hover:border-red-500/60 hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400'
    case 'whatsapp':
      return 'hover:border-emerald-500/60 hover:bg-emerald-500/15 hover:text-emerald-600 dark:hover:text-emerald-400'
    case 'tiktok':
      return 'hover:border-cyan-400/60 hover:bg-gradient-to-tr hover:from-cyan-500/15 hover:to-rose-500/15 hover:text-stone-900 dark:hover:text-white'
    case 'x':
      return 'hover:border-stone-400 dark:hover:border-neutral-500 hover:bg-stone-200/60 dark:hover:bg-neutral-800 hover:text-stone-900 dark:hover:text-white'
    case 'linkedin':
      return 'hover:border-sky-500/60 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-400'
    case 'behance':
      return 'hover:border-indigo-500/60 hover:bg-indigo-500/15 hover:text-indigo-600 dark:hover:text-indigo-400'
    case 'pinterest':
      return 'hover:border-rose-500/60 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400'
    default:
      return 'hover:border-amber-500/60 hover:bg-amber-400/15 hover:text-amber-600 dark:hover:text-amber-300'
  }
}

export function normalizeExternalUrl(raw?: string | null): string | null {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return null
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
  try {
    const parsed = new URL(withProtocol)
    const path = parsed.pathname.replace(/\/+$/, '')
    if (!path && !parsed.search) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function SocialIcon({
  platform,
  className = 'w-5 h-5',
}: {
  platform: SocialPlatform
  className?: string
}) {
  switch (platform) {
    case 'instagram':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      )
    case 'facebook':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
        </svg>
      )
    case 'tiktok':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298 0 .593.048.87.14V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66 6.34 6.34 0 0 0 9.34 22a6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.78 1.52V6.79a4.85 4.85 0 0 1-.87-.1z" />
        </svg>
      )
    case 'youtube':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" />
        </svg>
      )
    case 'whatsapp':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      )
    case 'x':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      )
    case 'linkedin':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      )
    case 'behance':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M7.5 11.2c1.1 0 1.8-.5 1.8-1.5 0-.9-.6-1.4-1.8-1.4H4.5v2.9h3zm.3 4.5c1.2 0 1.9-.6 1.9-1.6s-.7-1.6-1.9-1.6H4.5v3.2h3.3zM2 6h5.8c2.3 0 3.9 1.1 3.9 3.1 0 1.2-.6 2.1-1.6 2.5 1.3.4 2 1.4 2 2.8 0 2.2-1.7 3.6-4.2 3.6H2V6zm12.8 2.2h4.9V9.6h-4.9V8.2zm2.5 2.4c2.6 0 4.3 1.8 4.3 4.5v.6h-6.4c.2 1.1 1 1.8 2.2 1.8.9 0 1.6-.4 2-.9l1.5 1.1c-.8 1-2 1.6-3.6 1.6-2.7 0-4.5-1.8-4.5-4.4 0-2.5 1.8-4.3 4.5-4.3zm-2.1 3.4h4.1c-.2-1.1-.9-1.8-2-1.8-1.1 0-1.9.7-2.1 1.8z" />
        </svg>
      )
    case 'pinterest':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2C6.48 2 2 6.48 2 12c0 4.24 2.65 7.86 6.39 9.29-.09-.79-.17-2 .04-2.86.18-.78 1.2-5.08 1.2-5.08s-.31-.61-.31-1.52c0-1.42.82-2.48 1.85-2.48.87 0 1.29.65 1.29 1.44 0 .88-.56 2.19-.85 3.41-.24 1.02.51 1.85 1.52 1.85 1.82 0 3.22-1.92 3.22-4.69 0-2.45-1.76-4.17-4.28-4.17-2.92 0-4.63 2.19-4.63 4.45 0 .88.34 1.83.76 2.34.08.1.1.19.07.29-.08.32-.25 1.02-.29 1.16-.04.19-.15.23-.35.14-1.31-.61-2.13-2.52-2.13-4.06 0-3.31 2.4-6.35 6.93-6.35 3.64 0 6.47 2.59 6.47 6.06 0 3.61-2.28 6.52-5.44 6.52-1.06 0-2.06-.55-2.4-1.2l-.65 2.49c-.24.91-.88 2.05-1.31 2.75.99.31 2.03.47 3.12.47 5.52 0 10-4.48 10-10S17.52 2 12 2z" />
        </svg>
      )
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      )
  }
}
