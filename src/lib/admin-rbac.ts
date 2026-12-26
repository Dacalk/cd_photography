export const OWNER_EMAIL = 'charithadissanayaka5290@gmail.com'

export const ADMIN_SECTIONS = [
  'overview',
  'bookings',
  'quotations',
  'schedule',
  'finance',
  'gallery',
  'feedbacks',
  'settings',
] as const

export type AdminSection = (typeof ADMIN_SECTIONS)[number]

export const SECTION_ROUTES: Record<AdminSection, string> = {
  overview: '/admin',
  bookings: '/admin/bookings',
  quotations: '/admin/quotations',
  schedule: '/admin/schedule',
  finance: '/admin/finance',
  gallery: '/admin/gallery',
  feedbacks: '/admin/feedbacks',
  settings: '/admin/settings',
}

export interface RbacUserLike {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}

export function isOwnerUser(user: RbacUserLike | null | undefined): boolean {
  if (!user) return false
  const email = (user.email ?? '').trim().toLowerCase()
  if (email === OWNER_EMAIL) return true
  const meta = user.user_metadata ?? {}
  if (meta.role === 'owner' || meta.is_owner === true) return true
  return false
}

export function getAllowedSections(
  user: RbacUserLike | null | undefined
): AdminSection[] {
  if (!user) return []
  if (isOwnerUser(user)) return [...ADMIN_SECTIONS]
  const meta = user.user_metadata ?? {}
  const raw = Array.isArray(meta.allowed_sections)
    ? meta.allowed_sections.map((s) => String(s))
    : []
  const valid = raw.filter((s): s is AdminSection =>
    (ADMIN_SECTIONS as readonly string[]).includes(s)
  )
  return valid
}

export function canAccessSection(
  user: RbacUserLike | null | undefined,
  section: AdminSection
): boolean {
  if (!user) return false
  if (isOwnerUser(user)) return true
  return getAllowedSections(user).includes(section)
}

export function getFirstAllowedRoute(
  user: RbacUserLike | null | undefined
): string {
  const allowed = getAllowedSections(user)
  if (allowed.length === 0) return '/login'
  return SECTION_ROUTES[allowed[0]]
}

export function getSectionFromPathname(pathname: string): AdminSection | null {
  if (pathname === '/admin' || pathname === '/admin/') return 'overview'
  if (pathname.startsWith('/admin/bookings')) return 'bookings'
  if (pathname.startsWith('/admin/quotations')) return 'quotations'
  if (pathname.startsWith('/admin/schedule')) return 'schedule'
  if (pathname.startsWith('/admin/finance')) return 'finance'
  if (pathname.startsWith('/admin/gallery')) return 'gallery'
  if (pathname.startsWith('/admin/feedbacks')) return 'feedbacks'
  if (pathname.startsWith('/admin/settings')) return 'settings'
  return null
}
