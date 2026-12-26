'use client'

import { useMemo, useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import {
  createTestimonial,
  updateTestimonial,
  toggleTestimonialFeatured,
  deleteTestimonial,
} from './actions'

export interface TestimonialRow {
  id: string
  client_name: string
  shoot_type: string
  rating: number
  feedback: string
  event_location: string | null
  is_featured: boolean
  created_at: string
}

interface FeedbacksManagerProps {
  testimonials: TestimonialRow[]
}

type StatusFilter = 'all' | 'pending' | 'published' | 'hidden'

const SHOOT_TYPE_SUGGESTIONS = [
  'Graduation',
  'Birthday',
  'Events & Functions',
  'Portraits',
] as const

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function categoryBadgeClasses(shootType: string): string {
  const lower = shootType.toLowerCase()
  if (lower.includes('grad')) {
    return 'border-indigo-400/30 bg-indigo-500/15 text-indigo-300'
  }
  if (lower.includes('birth')) {
    return 'border-pink-400/30 bg-pink-500/15 text-pink-300'
  }
  if (lower.includes('event') || lower.includes('club')) {
    return 'border-sky-400/30 bg-sky-500/15 text-sky-300'
  }
  if (lower.includes('nature') || lower.includes('land')) {
    return 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
  }
  return 'border-teal-400/30 bg-teal-500/15 text-teal-300'
}

function StarRating({ rating, showValue = false }: { rating: number; showValue?: boolean }) {
  const clamped = Math.min(5, Math.max(1, Math.round(rating)))
  return (
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`${clamped} out of 5 stars`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${
            i < clamped
              ? 'fill-[#D4AF37] text-[#D4AF37]'
              : 'fill-transparent text-[#2A2A32]'
          }`}
          strokeWidth={1.75}
        />
      ))}
      {showValue && (
        <span className="ml-1.5 text-xs font-mono tabular-nums text-[#9E9EA8]">
          {clamped}.0
        </span>
      )}
    </div>
  )
}

export default function FeedbacksManager({
  testimonials,
}: FeedbacksManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(
    testimonials[0]?.id ?? null
  )
  const [showForm, setShowForm] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [clientName, setClientName] = useState('')
  const [shootType, setShootType] = useState('Graduation')
  const [rating, setRating] = useState(5)
  const [eventLocation, setEventLocation] = useState('')
  const [feedbackQuote, setFeedbackQuote] = useState('')
  const [isFeatured, setIsFeatured] = useState(true)

  const [alert, setAlert] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  const stats = useMemo(() => {
    const total = testimonials.length
    const published = testimonials.filter((t) => t.is_featured).length
    const hidden = total - published
    const avg =
      total > 0
        ? testimonials.reduce((sum, t) => sum + Number(t.rating || 5), 0) / total
        : 0
    return { total, published, hidden, avg }
  }, [testimonials])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const item of testimonials) {
      if (item.shoot_type.trim()) set.add(item.shoot_type.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [testimonials])

  const filteredTestimonials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return testimonials.filter((item) => {
      if (statusFilter === 'pending') return false
      if (statusFilter === 'published' && !item.is_featured) return false
      if (statusFilter === 'hidden' && item.is_featured) return false
      if (categoryFilter !== 'all' && item.shoot_type !== categoryFilter) {
        return false
      }
      if (!q) return true
      return (
        item.client_name.toLowerCase().includes(q) ||
        item.shoot_type.toLowerCase().includes(q) ||
        item.feedback.toLowerCase().includes(q) ||
        (item.event_location ?? '').toLowerCase().includes(q)
      )
    })
  }, [testimonials, statusFilter, categoryFilter, searchQuery])

  const selectedItem = useMemo(() => {
    if (!selectedId) return filteredTestimonials[0] ?? null
    return (
      filteredTestimonials.find((t) => t.id === selectedId) ??
      filteredTestimonials[0] ??
      null
    )
  }, [filteredTestimonials, selectedId])

  function resetForm() {
    setEditingId(null)
    setClientName('')
    setShootType('Graduation')
    setRating(5)
    setEventLocation('')
    setFeedbackQuote('')
    setIsFeatured(true)
  }

  function openAddForm() {
    resetForm()
    setShowForm(true)
    setAlert(null)
  }

  function startEdit(item: TestimonialRow) {
    setEditingId(item.id)
    setClientName(item.client_name)
    setShootType(item.shoot_type)
    setRating(item.rating)
    setEventLocation(item.event_location ?? '')
    setFeedbackQuote(item.feedback)
    setIsFeatured(item.is_featured)
    setShowForm(true)
    setAlert(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAlert(null)
    setActiveId(editingId ?? 'new')

    startTransition(async () => {
      try {
        const payload = {
          client_name: clientName,
          shoot_type: shootType,
          rating,
          feedback: feedbackQuote,
          event_location: eventLocation,
          is_featured: isFeatured,
        }

        const result = editingId
          ? await updateTestimonial(editingId, payload)
          : await createTestimonial(payload)

        if (!result.success) {
          setAlert({ type: 'error', text: result.error })
          return
        }

        resetForm()
        setShowForm(false)
        setAlert({ type: 'success', text: result.message })
        router.refresh()
      } catch {
        setAlert({
          type: 'error',
          text: 'An unexpected error occurred while saving feedback.',
        })
      } finally {
        setActiveId(null)
      }
    })
  }

  function handleToggleFeatured(item: TestimonialRow) {
    setAlert(null)
    setActiveId(item.id)

    startTransition(async () => {
      try {
        const result = await toggleTestimonialFeatured(
          item.id,
          !item.is_featured
        )
        if (!result.success) {
          setAlert({ type: 'error', text: result.error })
          return
        }
        setAlert({ type: 'success', text: result.message })
        router.refresh()
      } catch {
        setAlert({ type: 'error', text: 'Failed to update visibility.' })
      } finally {
        setActiveId(null)
      }
    })
  }

  function handleDelete(item: TestimonialRow) {
    if (!window.confirm(`Delete feedback from "${item.client_name}"?`)) {
      return
    }
    setAlert(null)
    setActiveId(item.id)

    startTransition(async () => {
      try {
        const result = await deleteTestimonial(item.id)
        if (!result.success) {
          setAlert({ type: 'error', text: result.error })
          return
        }
        if (editingId === item.id) {
          resetForm()
          setShowForm(false)
        }
        if (selectedId === item.id) {
          setSelectedId(null)
        }
        setAlert({ type: 'success', text: result.message })
        router.refresh()
      } catch {
        setAlert({ type: 'error', text: 'Failed to delete feedback.' })
      } finally {
        setActiveId(null)
      }
    })
  }

  const filterPills: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'published', label: 'Published' },
    { key: 'hidden', label: 'Hidden' },
  ]

  return (
    <div className="space-y-5">
      {alert && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            alert.type === 'success'
              ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
              : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
          }`}
        >
          <span className="flex items-center gap-2">
            {alert.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {alert.text}
          </span>
          <button
            type="button"
            onClick={() => setAlert(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-current opacity-80 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E9EA8]">
            Average Rating
          </p>
          <div className="mt-2 flex items-center gap-1.5 font-mono text-2xl font-semibold tabular-nums text-[#D4AF37]">
            <span>{stats.total > 0 ? stats.avg.toFixed(1) : '—'}</span>
            {stats.total > 0 && (
              <Star className="h-5 w-5 fill-[#D4AF37] text-[#D4AF37]" aria-hidden="true" />
            )}
          </div>
          <p className="mt-1 text-xs text-[#9E9EA8]">
            Across all verified shoots
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E9EA8]">
            Total Received
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EAE6DF]">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-[#9E9EA8]">Client submissions</p>
        </div>

        <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E9EA8]">
            Published
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#34D399]">
            {stats.published}
          </p>
          <p className="mt-1 text-xs text-[#9E9EA8]">Live on landing page</p>
        </div>

        <div className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E9EA8]">
            Hidden
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#FBBF24]">
            {stats.hidden}
          </p>
          <p className="mt-1 text-xs text-[#9E9EA8]">Unpublished / hidden</p>
        </div>
      </div>

      {/* Collapsible Add / Edit Form */}
      {showForm && (
        <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#2A2A32] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#EAE6DF]">
                {editingId ? 'Edit Client Feedback' : 'Add Client Feedback'}
              </h2>
              <p className="mt-0.5 text-xs text-[#9E9EA8]">
                Published reviews appear in the Client Stories section on the
                landing page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm()
                setShowForm(false)
              }}
              aria-label="Close feedback form"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#2A2A32] text-[#9E9EA8] transition-colors motion-reduce:transition-none hover:border-[#D4AF37]/40 hover:text-[#EAE6DF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="fb_client_name"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9EA8]"
                >
                  Client Name <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  id="fb_client_name"
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Nethmi Perera"
                  className="min-h-10 w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                />
              </div>

              <div>
                <label
                  htmlFor="fb_shoot_type"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9EA8]"
                >
                  Category / Shoot Type <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  id="fb_shoot_type"
                  type="text"
                  list="shoot_type_suggestions"
                  required
                  value={shootType}
                  onChange={(e) => setShootType(e.target.value)}
                  placeholder="e.g. Graduation"
                  className="min-h-10 w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                />
                <datalist id="shoot_type_suggestions">
                  {SHOOT_TYPE_SUGGESTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="fb_rating"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9EA8]"
                >
                  Star Rating
                </label>
                <select
                  id="fb_rating"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="min-h-10 w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 font-mono text-sm tabular-nums text-[#E5B94C] focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}.0 — {n === 1 ? '1 Star' : `${n} Stars`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fb_location"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9EA8]"
                >
                  Location{' '}
                  <span className="font-normal normal-case tracking-normal text-[#9E9EA8]/70">
                    (optional)
                  </span>
                </label>
                <input
                  id="fb_location"
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  placeholder="e.g. BMICH"
                  className="min-h-10 w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="fb_quote"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9EA8]"
              >
                Feedback Quote <span className="text-[#D4AF37]">*</span>
              </label>
              <textarea
                id="fb_quote"
                rows={3}
                required
                value={feedbackQuote}
                onChange={(e) => setFeedbackQuote(e.target.value)}
                placeholder="Share what the client loved about the shoot and final gallery..."
                className="w-full resize-y rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-[#9E9EA8]/60 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
              />
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs text-[#EAE6DF]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-[#2A2A32] bg-[#141416] accent-[#D4AF37]"
                />
                Publish on landing showcase
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetForm()
                    setShowForm(false)
                  }}
                  className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[#2A2A32] bg-[#141416] px-4 text-xs font-medium text-[#9E9EA8] transition-colors motion-reduce:transition-none hover:border-[#D4AF37]/40 hover:text-[#EAE6DF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isPending && (activeId === 'new' || activeId === editingId)
                  }
                  className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[#D4AF37] px-5 text-xs font-semibold text-[#141416] transition-colors motion-reduce:transition-none hover:bg-[#E5B94C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer disabled:opacity-60"
                >
                  {isPending && (activeId === 'new' || activeId === editingId)
                    ? 'Saving...'
                    : editingId
                    ? 'Update Feedback'
                    : 'Save Feedback'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Split Master-Detail Layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Feedback List Card */}
        <section className="overflow-hidden rounded-2xl border border-[#2A2A32] bg-[#1C1C21] lg:col-span-7 xl:col-span-8">
          {/* List Toolbar */}
          <div className="flex flex-col gap-3 border-b border-[#2A2A32] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {filterPills.map((pill) => {
                const isActive = statusFilter === pill.key
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(pill.key)}
                    className={`inline-flex min-h-8 items-center rounded-lg border px-3 text-xs font-medium transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer ${
                      isActive
                        ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#E5B94C]'
                        : 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8] hover:border-[#D4AF37]/30 hover:text-[#EAE6DF]'
                    }`}
                  >
                    {pill.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-44 sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9E9EA8]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search client feedbacks"
                  className="min-h-8 w-full rounded-lg border border-[#2A2A32] bg-[#141416] pl-8 pr-2.5 text-xs text-[#EAE6DF] placeholder:text-[#9E9EA8]/70 focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="min-h-8 rounded-lg border border-[#2A2A32] bg-[#141416] px-2.5 text-xs text-[#EAE6DF] focus:border-[#D4AF37]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={openAddForm}
                aria-label="Add new feedback"
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 text-xs font-semibold text-[#141416] transition-colors motion-reduce:transition-none hover:bg-[#E5B94C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Add</span>
              </button>
            </div>
          </div>

          {/* Feedback Rows */}
          {filteredTestimonials.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2A2A32] bg-[#141416] text-[#9E9EA8]">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-[#EAE6DF]">
                No client feedbacks match
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#9E9EA8]">
                {testimonials.length === 0
                  ? 'No reviews have been submitted yet.'
                  : 'Try clearing your search or status filter.'}
              </p>
              {(statusFilter !== 'all' ||
                categoryFilter !== 'all' ||
                searchQuery.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all')
                    setCategoryFilter('all')
                    setSearchQuery('')
                  }}
                  className="mt-4 inline-flex min-h-8 items-center rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3.5 text-xs font-medium text-[#E5B94C] hover:bg-[#D4AF37]/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[#2A2A32]" role="listbox" aria-label="Client feedback submissions">
              {filteredTestimonials.map((item) => {
                const isSelected = selectedItem?.id === item.id
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full border-l-2 px-4 py-4 text-left transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4AF37]/70 cursor-pointer sm:px-5 ${
                        isSelected
                          ? 'border-l-[#D4AF37] bg-[#D4AF37]/[0.07]'
                          : 'border-l-transparent hover:bg-[#141416]/50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#EAE6DF]">
                            {item.client_name}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-medium ${categoryBadgeClasses(
                              item.shoot_type
                            )}`}
                          >
                            {item.shoot_type}
                          </span>
                          <StarRating rating={item.rating} />
                          {item.is_featured && (
                            <span className="inline-flex items-center rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#E5B94C]">
                              Featured
                            </span>
                          )}
                        </div>

                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            item.is_featured
                              ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                              : 'border-[#2A2A32] bg-[#141416] text-[#9E9EA8]'
                          }`}
                        >
                          {item.is_featured ? 'Published' : 'Hidden'}
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#C8C4BC]">
                        &ldquo;{item.feedback}&rdquo;
                      </p>

                      <p className="mt-2 font-mono text-[11px] tabular-nums text-[#9E9EA8]">
                        {item.event_location ? `${item.event_location} • ` : ''}
                        {formatDate(item.created_at)}
                      </p>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* Right: Review Inspector Panel */}
        <aside className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-5 lg:sticky lg:top-6 lg:col-span-5 xl:col-span-4">
          {!selectedItem ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <MessageSquare
                className="mb-2.5 h-6 w-6 text-[#9E9EA8]/60"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[#EAE6DF]">
                Review Inspector
              </p>
              <p className="mt-1 text-xs text-[#9E9EA8]">
                Select a client feedback from the list to inspect and moderate.
              </p>
            </div>
          ) : (
            (() => {
              const busy = isPending && activeId === selectedItem.id
              return (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E9EA8]">
                        Review Inspector
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-[#EAE6DF]">
                        {selectedItem.client_name}
                      </h2>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9E9EA8]">
                        {selectedItem.shoot_type} • Submitted{' '}
                        {formatDate(selectedItem.created_at)}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        selectedItem.is_featured
                          ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                          : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
                      }`}
                    >
                      {selectedItem.is_featured ? 'Published' : 'Hidden'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A2A32] pt-3.5">
                    <StarRating rating={selectedItem.rating} showValue />
                    {selectedItem.event_location && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#2A2A32] bg-[#141416] px-2.5 py-1 text-[11px] text-[#9E9EA8]">
                        <MapPin className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
                        {selectedItem.event_location}
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#2A2A32] bg-[#141416] p-4">
                    <p className="text-sm leading-relaxed text-[#EAE6DF]">
                      &ldquo;{selectedItem.feedback}&rdquo;
                    </p>
                  </div>

                  <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs text-[#EAE6DF]">
                    <input
                      type="checkbox"
                      checked={selectedItem.is_featured}
                      disabled={busy}
                      onChange={() => handleToggleFeatured(selectedItem)}
                      className="h-4 w-4 rounded border-[#2A2A32] bg-[#141416] accent-[#D4AF37] disabled:opacity-60"
                    />
                    Publish & feature on landing showcase
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A2A32] pt-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEdit(selectedItem)}
                        aria-label={`Edit feedback from ${selectedItem.client_name}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#2A2A32] bg-[#141416] px-3 text-xs font-medium text-[#EAE6DF] transition-colors motion-reduce:transition-none hover:border-[#D4AF37]/50 hover:text-[#E5B94C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer disabled:opacity-60"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(selectedItem)}
                        aria-label={`Delete feedback from ${selectedItem.client_name}`}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-2.5 text-[#FB7185] transition-colors motion-reduce:transition-none hover:bg-[#FB7185]/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleFeatured(selectedItem)}
                      className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 cursor-pointer disabled:opacity-60 ${
                        selectedItem.is_featured
                          ? 'border border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185] hover:bg-[#FB7185]/20'
                          : 'bg-[#D4AF37] text-[#141416] hover:bg-[#E5B94C]'
                      }`}
                    >
                      {selectedItem.is_featured ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{busy ? 'Updating...' : 'Hide'}</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            {busy ? 'Publishing...' : 'Approve & Publish'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            })()
          )}
        </aside>
      </div>
    </div>
  )
}
