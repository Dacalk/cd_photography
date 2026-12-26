'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  createGalleryCategory,
  updateGalleryCategory,
  deleteGalleryCategory,
  uploadGalleryPhotos,
  setCategoryCover,
  deleteGalleryPhoto,
} from './actions'

export interface GalleryCategoryRow {
  id: string
  name: string
  slug: string
  headline: string
  description: string | null
  sort_order: number
  is_active: boolean
}

export interface GalleryPhotoRow {
  id: string
  category_id: string
  title: string | null
  caption: string | null
  image_url: string
  storage_path: string | null
  is_cover: boolean
  created_at: string
}

const MAX_EDGE_PX = 2200
const WEBP_QUALITY = 0.85

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error(`Could not decode image "${file.name}".`))
    }
    img.src = objectUrl
  })
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality)
  })
}

async function resizeAndConvertImage(file: File): Promise<File> {
  const img = await loadImageElement(file)
  const origW = img.naturalWidth
  const origH = img.naturalHeight
  const longestEdge = Math.max(origW, origH)

  let targetW = origW
  let targetH = origH
  if (longestEdge > MAX_EDGE_PX) {
    const scale = MAX_EDGE_PX / longestEdge
    targetW = Math.round(origW * scale)
    targetH = Math.round(origH * scale)
  }

  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return file
  }
  ctx.drawImage(img, 0, 0, targetW, targetH)

  let outputType = 'image/webp'
  let outputExt = '.webp'
  let blob = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY)

  if (!blob) {
    outputType = 'image/jpeg'
    outputExt = '.jpg'
    blob = await canvasToBlob(canvas, 'image/jpeg', WEBP_QUALITY)
  }

  if (!blob) {
    return file
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo'
  return new File([blob], `${baseName}${outputExt}`, {
    type: outputType,
    lastModified: Date.now(),
  })
}

interface GalleryManagerProps {
  categories: GalleryCategoryRow[]
  photos: GalleryPhotoRow[]
}

export default function GalleryManager({
  categories,
  photos,
}: GalleryManagerProps) {
  const router = useRouter()

  // Category Panel state
  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false)
  const [newName, setNewName] = useState('')
  const [newHeadline, setNewHeadline] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newSortOrder, setNewSortOrder] = useState('0')

  // Inline Edit Category state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editHeadline, setEditHeadline] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editSortOrder, setEditSortOrder] = useState('0')
  const [editIsActive, setEditIsActive] = useState(true)

  // Direct Package Cover Upload state
  const [uploadingPkgCode, setUploadingPkgCode] = useState<string | null>(null)

  async function handleDirectCoverUpload(
    pkgCode: string,
    categoryId: string,
    label: string,
    file: File | undefined
  ) {
    if (!file) return
    setUploadingPkgCode(pkgCode)
    setFeedback(null)
    try {
      const processed = await resizeAndConvertImage(file)
      const fd = new FormData()
      fd.append('category_id', categoryId)
      fd.append('title', `${label} Cover`)
      fd.append('caption', 'Session package cover image')
      fd.append('files', processed)
      const res = await uploadGalleryPhotos(fd)
      if (!res.success) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({ type: 'success', text: `Uploaded cover for ${label}.` })
      router.refresh()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload cover.',
      })
    } finally {
      setUploadingPkgCode(null)
    }
  }

  // Bulk Uploader state
  const [uploadCategoryId, setUploadCategoryId] = useState(
    categories[0]?.id ?? ''
  )
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadCaption, setUploadCaption] = useState('')
  const [selectedFileCount, setSelectedFileCount] = useState(0)
  const [selectedTotalBytes, setSelectedTotalBytes] = useState(0)
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)
  const [compressionSummary, setCompressionSummary] = useState<string | null>(
    null
  )

  // Grid filter & busy state
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all')
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]))
  const photoCounts = new Map<string, number>()
  for (const photo of photos) {
    photoCounts.set(
      photo.category_id,
      (photoCounts.get(photo.category_id) ?? 0) + 1
    )
  }

  const filteredPhotos =
    filterCategoryId === 'all'
      ? photos
      : photos.filter((p) => p.category_id === filterCategoryId)

  function startEditingCategory(cat: GalleryCategoryRow) {
    setEditingId(cat.id)
    setEditName(cat.name)
    setEditHeadline(cat.headline)
    setEditDescription(cat.description ?? '')
    setEditSortOrder(String(cat.sort_order))
    setEditIsActive(cat.is_active)
  }

  async function handleCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await createGalleryCategory({
        name: newName,
        headline: newHeadline,
        description: newDescription,
        sort_order: Number(newSortOrder) || 0,
      })
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setNewName('')
      setNewHeadline('')
      setNewDescription('')
      setNewSortOrder('0')
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to create category.' })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleSaveCategoryEdit(id: string) {
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await updateGalleryCategory(id, {
        name: editName,
        headline: editHeadline,
        description: editDescription,
        sort_order: Number(editSortOrder) || 0,
        is_active: editIsActive,
      })
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setEditingId(null)
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to update category.' })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleDeleteCategory(id: string, name: string) {
    if (
      !window.confirm(
        `Delete "${name}" and all photos inside this category? This cannot be undone.`
      )
    ) {
      return
    }
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await deleteGalleryCategory(id)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      if (filterCategoryId === id) {
        setFilterCategoryId('all')
      }
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to delete category.' })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleUploadPhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setCompressionSummary(null)
    setIsBusy(true)

    try {
      const formElement = event.currentTarget
      const fileInput = formElement.elements.namedItem(
        'files'
      ) as HTMLInputElement | null
      const rawFiles = fileInput?.files ? Array.from(fileInput.files) : []

      if (rawFiles.length === 0) {
        setFeedback({
          type: 'error',
          text: 'Please select at least one image to upload.',
        })
        return
      }

      const payload = new FormData()
      payload.set('category_id', uploadCategoryId)
      if (uploadTitle.trim()) payload.set('title', uploadTitle.trim())
      if (uploadCaption.trim()) payload.set('caption', uploadCaption.trim())

      let originalBytes = 0
      let optimizedBytes = 0

      for (let i = 0; i < rawFiles.length; i++) {
        const original = rawFiles[i]
        originalBytes += original.size
        setUploadProgress(
          `Optimizing ${i + 1}/${rawFiles.length} to WebP...`
        )
        const converted = await resizeAndConvertImage(original)
        optimizedBytes += converted.size
        payload.append('files', converted)
      }

      setUploadProgress(
        `Uploading ${rawFiles.length} ${
          rawFiles.length === 1 ? 'photo' : 'photos'
        }...`
      )

      const result = await uploadGalleryPhotos(payload)

      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      const savedPercent =
        originalBytes > 0
          ? Math.max(
              0,
              Math.round(((originalBytes - optimizedBytes) / originalBytes) * 100)
            )
          : 0

      setCompressionSummary(
        `Optimized ${rawFiles.length} ${
          rawFiles.length === 1 ? 'photo' : 'photos'
        }: ${formatBytes(originalBytes)} → ${formatBytes(
          optimizedBytes
        )} (${savedPercent}% smaller)`
      )

      formElement.reset()
      setUploadTitle('')
      setUploadCaption('')
      setSelectedFileCount(0)
      setSelectedTotalBytes(0)
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to optimize and upload photos.',
      })
    } finally {
      setUploadProgress(null)
      setIsBusy(false)
    }
  }

  async function handleSetCover(photoId: string, categoryId: string) {
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await setCategoryCover(photoId, categoryId)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to set cover photo.' })
    } finally {
      setIsBusy(false)
    }
  }

  async function handleDeletePhoto(id: string, storagePath: string | null) {
    setFeedback(null)
    setIsBusy(true)

    try {
      const result = await deleteGalleryPhoto(id, storagePath)
      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }
      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({ type: 'error', text: 'Failed to delete photo.' })
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
              : 'border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-[#9E9EA8]">
          {categories.length}{' '}
          {categories.length === 1 ? 'category' : 'categories'} &bull;{' '}
          {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
        </p>
        <button
          type="button"
          onClick={() => setShowCategoriesPanel((prev) => !prev)}
          className="rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-[#D4AF37]/20 transition-colors cursor-pointer"
        >
          {showCategoriesPanel
            ? 'Hide Categories Manager'
            : 'Manage Shoot Categories'}
        </button>
      </div>

      {/* Session Package Covers (4-Card Strip) */}
      <section
        aria-label="Session Package Covers"
        className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-5 lg:p-6 space-y-4"
      >
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#EAE6DF]">
            Session Package Covers
          </h2>
          <p className="mt-0.5 text-xs text-[#9E9EA8]">
            Select or replace the photos displayed on the landing page Session
            Packages cards.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { code: '01 · CONVOCATION', label: 'Graduation Shoot', match: 'graduation' },
            { code: '02 · LIVE & GALA', label: 'Event Coverage', match: 'event' },
            { code: '03 · CELEBRATION', label: 'Birthday Shoots', match: 'birthday' },
            { code: '04 · EDITORIAL', label: 'Portrait Sessions', match: 'portrait' },
          ].map((pkg) => {
            const matchedCat = categories.find(
              (c) =>
                c.slug.toLowerCase().includes(pkg.match) ||
                c.name.toLowerCase().includes(pkg.match)
            )
            const coverPhoto = matchedCat
              ? photos.find(
                  (p) => p.category_id === matchedCat.id && p.is_cover
                ) ?? photos.find((p) => p.category_id === matchedCat.id)
              : undefined

            return (
              <div
                key={pkg.code}
                className="flex items-center gap-3 rounded-xl border border-[#2A2A32] bg-[#141416] p-3"
              >
                {coverPhoto ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={coverPhoto.image_url}
                    alt={pkg.label}
                    className="h-14 w-16 shrink-0 rounded-lg border border-[#2A2A32] object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#2A2A32] bg-[#1C1C21] text-[10px] font-mono text-[#9E9EA8]">
                    No cover
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[10px] uppercase tracking-wider text-[#D4AF37]">
                    {pkg.code}
                  </p>
                  <p className="truncate text-sm font-semibold text-[#EAE6DF]">
                    {pkg.label}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingPkgCode === pkg.code}
                      onClick={() => {
                        if (matchedCat) setUploadCategoryId(matchedCat.id)
                      }}
                      className="inline-flex items-center rounded-md border border-[#2A2A32] bg-[#1C1C21] px-2.5 py-1 text-[11px] font-medium text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-[#E5B94C] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
                    >
                      {coverPhoto ? 'Change Image' : 'Select Image'}
                    </button>
                    {matchedCat && (
                      <label
                        aria-label={`Upload cover image for ${pkg.label}`}
                        className={`inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-medium text-[#E5B94C] hover:bg-[#D4AF37]/20 transition-colors cursor-pointer focus-within:ring-2 focus-within:ring-[#D4AF37]/70 ${
                          uploadingPkgCode === pkg.code ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={uploadingPkgCode === pkg.code}
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.target.value = ''
                            void handleDirectCoverUpload(
                              pkg.code,
                              matchedCat.id,
                              pkg.label,
                              f
                            )
                          }}
                        />
                        {uploadingPkgCode === pkg.code ? (
                          <span className="h-3 w-3 rounded-full border-2 border-[#D4AF37] border-t-transparent motion-safe:animate-spin" />
                        ) : null}
                        <span>
                          {uploadingPkgCode === pkg.code
                            ? 'Uploading...'
                            : 'Upload Cover'}
                        </span>
                      </label>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Manage Categories Panel */}
      {showCategoriesPanel && (
        <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6 space-y-6">
          <div>
            <h3 className="text-base font-semibold text-[#EAE6DF]">
              Shoot Categories
            </h3>
            <p className="mt-1 text-xs text-[#9E9EA8]">
              Categories appear dynamically on the homepage, in public /gallery
              tabs, and in the uploader below.
            </p>
          </div>

          <form
            onSubmit={handleCreateCategory}
            className="grid gap-4 sm:grid-cols-12 rounded-xl border border-[#2A2A32] bg-stone-100 dark:bg-neutral-950/60 p-4"
          >
            <div className="sm:col-span-3">
              <label
                htmlFor="new_cat_name"
                className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1"
              >
                Category Label *
              </label>
              <input
                id="new_cat_name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Weddings"
                className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3 py-2 text-sm text-[#EAE6DF] focus:border-amber-400/70 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label
                htmlFor="new_cat_headline"
                className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1"
              >
                Card Headline *
              </label>
              <input
                id="new_cat_headline"
                type="text"
                required
                value={newHeadline}
                onChange={(e) => setNewHeadline(e.target.value)}
                placeholder="e.g. Bridal & Homecoming"
                className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3 py-2 text-sm text-[#EAE6DF] focus:border-amber-400/70 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label
                htmlFor="new_cat_desc"
                className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1"
              >
                Short Description
              </label>
              <input
                id="new_cat_desc"
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Full-day ceremony & portrait coverage"
                className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-3 py-2 text-sm text-[#EAE6DF] focus:border-amber-400/70 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex items-end gap-2">
              <div className="w-20">
                <label
                  htmlFor="new_cat_order"
                  className="block text-[11px] uppercase tracking-wider text-[#9E9EA8] mb-1"
                >
                  Order
                </label>
                <input
                  id="new_cat_order"
                  type="number"
                  value={newSortOrder}
                  onChange={(e) => setNewSortOrder(e.target.value)}
                  className="w-full rounded-lg border border-[#2A2A32] bg-[#1C1C21] px-2.5 py-2 text-sm text-[#EAE6DF] focus:border-amber-400/70 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="flex-1 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60"
              >
                + Add
              </button>
            </div>
          </form>

          {categories.length > 0 && (
            <div className="divide-y divide-[#2A2A32] rounded-xl border border-[#2A2A32] bg-stone-100/80 dark:bg-neutral-950/40">
              {categories.map((cat) => {
                const isEditing = editingId === cat.id
                if (isEditing) {
                  return (
                    <div
                      key={cat.id}
                      className="p-4 grid gap-3 sm:grid-cols-12 items-end"
                    >
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                          Label
                        </label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded-lg border border-[#2A2A32] bg-neutral-900 px-2.5 py-1.5 text-xs text-[#EAE6DF]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                          Headline
                        </label>
                        <input
                          type="text"
                          value={editHeadline}
                          onChange={(e) => setEditHeadline(e.target.value)}
                          className="w-full rounded-lg border border-[#2A2A32] bg-neutral-900 px-2.5 py-1.5 text-xs text-[#EAE6DF]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                          Description
                        </label>
                        <input
                          type="text"
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full rounded-lg border border-[#2A2A32] bg-neutral-900 px-2.5 py-1.5 text-xs text-[#EAE6DF]"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="block text-[10px] uppercase text-[#9E9EA8] mb-1">
                          Order
                        </label>
                        <input
                          type="number"
                          value={editSortOrder}
                          onChange={(e) => setEditSortOrder(e.target.value)}
                          className="w-full rounded-lg border border-[#2A2A32] bg-neutral-900 px-2 py-1.5 text-xs text-[#EAE6DF]"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center justify-end gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-[#EAE6DF]/90 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editIsActive}
                            onChange={(e) => setEditIsActive(e.target.checked)}
                            className="accent-amber-400"
                          />
                          Active
                        </label>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveCategoryEdit(cat.id)}
                          className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-xs text-[#9E9EA8] hover:text-neutral-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )
                }

                return (
                  <div
                    key={cat.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#EAE6DF]">
                          {cat.name}
                        </span>
                        <span className="text-[#9E9EA8] font-mono">
                          /{cat.slug}
                        </span>
                        {!cat.is_active && (
                          <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-[10px] text-[#9E9EA8]">
                            Hidden
                          </span>
                        )}
                      </div>
                      <p className="text-[#EAE6DF]/90">
                        {cat.headline}
                        {cat.description ? ` — ${cat.description}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[#9E9EA8]">
                        Order: {cat.sort_order}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditingCategory(cat)}
                        className="rounded-lg border border-[#2A2A32] px-2.5 py-1 text-[#EAE6DF] hover:border-[#D4AF37]/60 hover:text-amber-300 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteCategory(cat.id, cat.name)}
                        className="rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/10 px-2.5 py-1 text-[#FB7185] hover:bg-red-500/20 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Bulk Photo Uploader */}
      <section className="rounded-2xl border border-[#2A2A32] bg-[#1C1C21] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#EAE6DF]">
              Bulk Photo Uploader
            </h3>
            <p className="mt-1 text-xs text-[#9E9EA8]">
              Upload JPG, PNG, or WEBP photos — automatically resized (max
              2200px) &amp; converted to WebP before upload.
            </p>
          </div>
          {categories.length === 0 && (
            <button
              type="button"
              onClick={() => setShowCategoriesPanel(true)}
              className="text-xs font-medium text-[#D4AF37] hover:text-amber-300 cursor-pointer"
            >
              + Create a category first
            </button>
          )}
        </div>

        <form onSubmit={handleUploadPhotos} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="upload_category"
                className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
              >
                Category <span className="text-[#D4AF37]">*</span>
              </label>
              <select
                id="upload_category"
                name="category_id"
                required
                value={uploadCategoryId}
                onChange={(e) => setUploadCategoryId(e.target.value)}
                disabled={categories.length === 0}
                className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] focus:border-amber-400/70 focus:outline-none disabled:opacity-60"
              >
                {categories.length === 0 ? (
                  <option value="">No categories available</option>
                ) : (
                  categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="upload_title"
                className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
              >
                Title (optional)
              </label>
              <input
                id="upload_title"
                name="title"
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g. NSBM Convocation 2026"
                className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload_caption"
                className="block text-xs font-medium uppercase tracking-wider text-[#9E9EA8] mb-1.5"
              >
                Caption (optional)
              </label>
              <input
                id="upload_caption"
                name="caption"
                type="text"
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Golden hour campus portrait"
                className="w-full rounded-xl border border-[#2A2A32] bg-[#141416] px-3.5 py-2.5 text-sm text-[#EAE6DF] placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-dashed border-[#2A2A32] bg-stone-100/80 dark:bg-neutral-950/40 p-4">
            <div className="w-full space-y-1.5">
              <input
                id="upload_files"
                name="files"
                type="file"
                multiple
                required
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : []
                  setSelectedFileCount(list.length)
                  setSelectedTotalBytes(
                    list.reduce((sum, f) => sum + f.size, 0)
                  )
                  setCompressionSummary(null)
                }}
                className="block w-full text-xs text-[#EAE6DF]/90 file:mr-4 file:rounded-lg file:border-0 file:bg-neutral-800 file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-amber-300 hover:file:bg-neutral-700 cursor-pointer"
              />
              {selectedFileCount > 0 && !uploadProgress && (
                <p className="text-[11px] text-[#9E9EA8]">
                  Selected {selectedFileCount}{' '}
                  {selectedFileCount === 1 ? 'file' : 'files'} (
                  {formatBytes(selectedTotalBytes)} original) &bull; will
                  auto-convert to WebP
                </p>
              )}
              {uploadProgress && (
                <p className="text-[11px] font-medium text-amber-300">
                  {uploadProgress}
                </p>
              )}
              {compressionSummary && (
                <p className="text-[11px] font-medium text-[#34D399]">
                  {compressionSummary}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={isBusy || categories.length === 0}
              className="shrink-0 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#141416] hover:bg-[#E5B94C] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isBusy
                ? uploadProgress || 'Uploading...'
                : selectedFileCount > 0
                ? `Upload ${selectedFileCount} ${
                    selectedFileCount === 1 ? 'Photo' : 'Photos'
                  }`
                : 'Upload Photos'}
            </button>
          </div>
        </form>
      </section>

      {/* Unified All-Photos Grid with Dynamic Filter Tabs */}
      <section className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCategoryId('all')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
              filterCategoryId === 'all'
                ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-amber-300'
                : 'border-[#2A2A32] bg-[#1C1C21] text-[#9E9EA8] hover:text-neutral-100'
            }`}
          >
            <span>All</span>
            <span className="rounded-full bg-neutral-800 px-1.5 py-0.5 text-[10px]">
              {photos.length}
            </span>
          </button>

          {categories.map((cat) => {
            const count = photoCounts.get(cat.id) ?? 0
            const isActive = filterCategoryId === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCategoryId(cat.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-amber-300'
                    : 'border-[#2A2A32] bg-[#1C1C21] text-[#9E9EA8] hover:text-neutral-100'
                }`}
              >
                <span>{cat.name}</span>
                <span className="rounded-full bg-neutral-800 px-1.5 py-0.5 text-[10px]">
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {filteredPhotos.length === 0 ? (
          <div className="rounded-2xl border border-[#2A2A32] bg-stone-100 dark:bg-neutral-900/40 p-12 text-center text-sm text-[#9E9EA8]">
            No photos in this category yet. Upload some above!
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPhotos.map((photo) => {
              const catName =
                categoryNameMap.get(photo.category_id) ?? 'Uncategorized'
              return (
                <article
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-[#2A2A32] bg-[#1C1C21] flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#141416] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.image_url}
                      alt={photo.title || catName}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="rounded-full bg-[#141416] backdrop-blur-sm border border-[#2A2A32] px-2.5 py-0.5 text-[11px] font-medium text-[#EAE6DF]">
                        {catName}
                      </span>
                      {photo.is_cover && (
                        <span className="rounded-full bg-[#D4AF37] px-2.5 py-0.5 text-[11px] font-semibold text-[#141416]">
                          Cover
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#EAE6DF] truncate">
                        {photo.title || 'Untitled Photo'}
                      </p>
                      {photo.caption && (
                        <p className="mt-1 text-xs text-[#9E9EA8] line-clamp-2">
                          {photo.caption}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2A2A32]">
                      <button
                        type="button"
                        disabled={isBusy || photo.is_cover}
                        onClick={() =>
                          handleSetCover(photo.id, photo.category_id)
                        }
                        className="rounded-lg border border-[#2A2A32] bg-[#141416] px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-[#D4AF37]/60 disabled:opacity-40 cursor-pointer"
                      >
                        {photo.is_cover ? 'Current Cover' : 'Set Cover'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleDeletePhoto(photo.id, photo.storage_path)
                        }
                        className="rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/10 px-3 py-1.5 text-xs font-medium text-[#FB7185] hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
