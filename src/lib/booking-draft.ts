'use client'

export type BookingService = 'graduation' | 'event' | 'birthday' | 'portrait'
export type BookingFormat = 'Individual' | 'Couple' | 'Group'

export interface BookingDraft {
  draftId: string
  service: BookingService
  format: BookingFormat
  university: string
  preferredDate: string
  preferredTime: string
  venue: string
  details: string
  clientName: string
  clientEmail: string
  clientPhone: string
  notes: string
  depositRef: string
  slipFileName: string
  slipDataUrl: string
  slipMimeType: string
  slipPath?: string
  bookingRef?: string
}

export const DRAFT_STORAGE_KEY = 'cd_booking_draft'
export const PREFILL_STORAGE_KEY = 'cd_booking_prefill'
export const DEFAULT_UNIVERSITY = 'Wayamba University of Sri Lanka'

function createDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `cd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function getDefaultDraft(): BookingDraft {
  return {
    draftId: createDraftId(),
    service: 'graduation',
    format: 'Individual',
    university: DEFAULT_UNIVERSITY,
    preferredDate: '',
    preferredTime: '09:00',
    venue: '',
    details: '',
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    notes: '',
    depositRef: '',
    slipFileName: '',
    slipDataUrl: '',
    slipMimeType: '',
  }
}

export function normalizeService(value?: string | null): BookingService {
  const lower = (value ?? '').trim().toLowerCase()
  if (lower.startsWith('event')) return 'event'
  if (lower.startsWith('birth')) return 'birthday'
  if (lower.startsWith('port')) return 'portrait'
  return 'graduation'
}

export function normalizeFormat(value?: string | null): BookingFormat {
  const lower = (value ?? '').trim().toLowerCase()
  if (lower.includes('couple')) return 'Couple'
  if (lower.includes('group')) return 'Group'
  return 'Individual'
}

export function loadBookingDraft(): BookingDraft {
  const fallback = getDefaultDraft()
  if (typeof window === 'undefined') return fallback

  let draft: BookingDraft = { ...fallback }

  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BookingDraft>
      draft = {
        ...fallback,
        ...parsed,
        draftId: parsed.draftId || fallback.draftId,
        service: normalizeService(parsed.service ?? fallback.service),
        format: normalizeFormat(parsed.format ?? fallback.format),
      }
    }
  } catch {
    // ignore storage parse errors
  }

  // Backward-compatible prefill from LandingPage configurator popup
  try {
    const rawPrefill = window.sessionStorage.getItem(PREFILL_STORAGE_KEY)
    if (rawPrefill) {
      const prefill = JSON.parse(rawPrefill) as {
        session?: string
        format?: string
        location?: string
      }
      if (prefill.session) draft.service = normalizeService(prefill.session)
      if (prefill.format) draft.format = normalizeFormat(prefill.format)
      if (prefill.location && !draft.venue.trim()) {
        draft.venue = prefill.location.trim()
      }
    }
  } catch {
    // ignore prefill errors
  }

  // Query param prefill (only fill venue if empty)
  try {
    const params = new URLSearchParams(window.location.search)
    const sessionParam = params.get('session') ?? params.get('service')
    const formatParam = params.get('format')
    const locParam = params.get('location') ?? params.get('venue')
    if (sessionParam) draft.service = normalizeService(sessionParam)
    if (formatParam) draft.format = normalizeFormat(formatParam)
    if (locParam && !draft.venue.trim()) {
      draft.venue = locParam.trim()
    }
  } catch {
    // ignore URL errors
  }

  if (draft.service === 'graduation' && !draft.university.trim()) {
    draft.university = DEFAULT_UNIVERSITY
  }

  return draft
}

export function saveBookingDraft(next: BookingDraft): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore storage quota errors
  }
}

export function clearBookingDraft(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY)
    window.sessionStorage.removeItem(PREFILL_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export const SERVICE_LABELS: Record<BookingService, string> = {
  graduation: 'Graduation Shoot',
  event: 'Event Coverage',
  birthday: 'Birthday Shoot',
  portrait: 'Portrait Session',
}
