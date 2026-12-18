'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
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

const SHOOT_TYPE_SUGGESTIONS = [
  'Graduation',
  'Birthday',
  'Events & Functions',
  'Portrait',
] as const

function renderStars(rating: number): string {
  const clamped = Math.min(5, Math.max(1, Math.round(rating)))
  return '★'.repeat(clamped) + '☆'.repeat(5 - clamped)
}

export default function FeedbacksManager({
  testimonials,
}: FeedbacksManagerProps) {
  const router = useRouter()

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
  const [isBusy, setIsBusy] = useState(false)

  function resetForm() {
    setEditingId(null)
    setClientName('')
    setShootType('Graduation')
    setRating(5)
    setEventLocation('')
    setFeedbackQuote('')
    setIsFeatured(true)
  }

  function startEdit(item: TestimonialRow) {
    setEditingId(item.id)
    setClientName(item.client_name)
    setShootType(item.shoot_type)
    setRating(item.rating)
    setEventLocation(item.event_location ?? '')
    setFeedbackQuote(item.feedback)
    setIsFeatured(item.is_featured)
    setAlert(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAlert(null)
    setIsBusy(true)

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
      setAlert({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setAlert({
        type: 'error',
        text: 'An unexpected error occurred while saving feedback.',
      })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleToggleFeatured(item: TestimonialRow) {
    setAlert(null)
    setIsBusy(true)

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
      setIsBusy(false)
    }
  }

  async function handleDelete(item: TestimonialRow) {
    if (
      !window.confirm(`Delete feedback from "${item.client_name}"?`)
    ) {
      return
    }
    setAlert(null)
    setIsBusy(true)

    try {
      const result = await deleteTestimonial(item.id)
      if (!result.success) {
        setAlert({ type: 'error', text: result.error })
        return
      }
      if (editingId === item.id) {
        resetForm()
      }
      setAlert({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setAlert({ type: 'error', text: 'Failed to delete feedback.' })
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      {alert && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            alert.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {alert.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Add / Edit Form */}
        <section className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
              {editingId ? 'Edit Client Feedback' : 'Add Client Feedback'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-stone-600 dark:text-neutral-400 hover:text-neutral-200 cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
            Featured reviews appear in the Client Stories section on the public
            homepage.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="fb_client_name"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Client Name <span className="text-amber-400">*</span>
              </label>
              <input
                id="fb_client_name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Nethmi Perera"
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fb_shoot_type"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Shoot Type / Package <span className="text-amber-400">*</span>
                </label>
                <input
                  id="fb_shoot_type"
                  type="text"
                  list="shoot_type_suggestions"
                  required
                  value={shootType}
                  onChange={(e) => setShootType(e.target.value)}
                  placeholder="e.g. Graduation"
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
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
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Star Rating (1–5)
                </label>
                <select
                  id="fb_rating"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-amber-300 focus:border-amber-400/70 focus:outline-none"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Star' : 'Stars'} ({'★'.repeat(n)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="fb_location"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Campus / Location{' '}
                <span className="text-stone-500 dark:text-neutral-500 font-normal">(optional)</span>
              </label>
              <input
                id="fb_location"
                type="text"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="e.g. NSBM Green University"
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="fb_quote"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Feedback Quote <span className="text-amber-400">*</span>
              </label>
              <textarea
                id="fb_quote"
                rows={4}
                required
                value={feedbackQuote}
                onChange={(e) => setFeedbackQuote(e.target.value)}
                placeholder="Share what the client loved about the shoot and final gallery..."
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none resize-y"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-stone-700 dark:text-neutral-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 dark:border-neutral-700 bg-stone-50 dark:bg-neutral-950 accent-amber-400"
              />
              Show on Homepage (Featured)
            </label>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isBusy
                ? 'Saving...'
                : editingId
                ? 'Update Feedback'
                : 'Save Client Feedback'}
            </button>
          </form>
        </section>

        {/* Saved Testimonials List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
              Saved Client Feedbacks
            </h3>
            <span className="text-xs text-stone-500 dark:text-neutral-500">
              {testimonials.length} total
            </span>
          </div>

          {testimonials.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-stone-100 dark:bg-neutral-900/40 p-10 text-center text-sm text-stone-500 dark:text-neutral-500">
              No client feedbacks recorded yet. Add your first happy client
              review on the left!
            </div>
          ) : (
            <div className="space-y-4">
              {testimonials.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      aria-label={`${item.rating} out of 5 stars`}
                      className="text-sm tracking-wide text-amber-400"
                    >
                      {renderStars(item.rating)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        item.is_featured
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-stone-300 dark:border-neutral-700 bg-neutral-800/70 text-stone-600 dark:text-neutral-400'
                      }`}
                    >
                      {item.is_featured ? 'Featured' : 'Hidden'}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-stone-800 dark:text-neutral-200">
                    &ldquo;{item.feedback}&rdquo;
                  </p>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-neutral-800/80">
                    <div className="text-xs">
                      <p className="font-semibold text-stone-900 dark:text-neutral-100">
                        {item.client_name}
                      </p>
                      <p className="text-stone-600 dark:text-neutral-400">
                        {item.shoot_type}
                        {item.event_location
                          ? ` • ${item.event_location}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(item)}
                        className="rounded-lg border border-stone-300 dark:border-neutral-700 px-2.5 py-1 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-300 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleFeatured(item)}
                        className="rounded-lg border border-stone-300 dark:border-neutral-700 px-2.5 py-1 text-xs font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-300 cursor-pointer"
                      >
                        {item.is_featured ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                        className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
