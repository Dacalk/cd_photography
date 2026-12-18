'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { updateBankDetails } from './actions'
import {
  SocialIcon,
  detectSocialPlatform,
  getDefaultPlatformLabel,
  type SocialLinkItem,
} from '@/app/components/SocialIcon'

export interface StudioBankDetails {
  bank_name: string
  account_name: string
  account_number: string
  branch_name: string
  payment_instructions: string
  studio_phone?: string
  studio_email?: string
  social_links?: SocialLinkItem[]
}

interface BankDetailsFormProps {
  initialDetails: StudioBankDetails
}

export default function BankDetailsForm({
  initialDetails,
}: BankDetailsFormProps) {
  const router = useRouter()
  const [bankName, setBankName] = useState(initialDetails.bank_name)
  const [accountName, setAccountName] = useState(initialDetails.account_name)
  const [accountNumber, setAccountNumber] = useState(
    initialDetails.account_number
  )
  const [branchName, setBranchName] = useState(initialDetails.branch_name)
  const [paymentInstructions, setPaymentInstructions] = useState(
    initialDetails.payment_instructions
  )
  const [studioPhone, setStudioPhone] = useState(
    initialDetails.studio_phone ?? ''
  )
  const [studioEmail, setStudioEmail] = useState(
    initialDetails.studio_email ?? 'charithadissanayaka5290@gmail.com'
  )
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(
    initialDetails.social_links ?? []
  )
  const [linkSeq, setLinkSeq] = useState(
    (initialDetails.social_links ?? []).length
  )
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    setIsSaving(true)

    try {
      const result = await updateBankDetails({
        bank_name: bankName,
        account_name: accountName,
        account_number: accountNumber,
        branch_name: branchName,
        payment_instructions: paymentInstructions,
        studio_phone: studioPhone,
        studio_email: studioEmail,
        social_links: socialLinks,
      })

      if (!result.success) {
        setFeedback({ type: 'error', text: result.error })
        return
      }

      setFeedback({ type: 'success', text: result.message })
      router.refresh()
    } catch {
      setFeedback({
        type: 'error',
        text: 'An unexpected error occurred while saving bank details.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleCopyPreview() {
    if (!accountNumber.trim()) return
    try {
      await navigator.clipboard.writeText(accountNumber.trim())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Edit Form */}
        <section className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-6 sm:p-7">
          <h3 className="text-base font-semibold text-stone-900 dark:text-neutral-100">
            Bank Transfer Details
          </h3>
          <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
            These details are shown to clients on the booking page for 50%
            advance deposit transfers.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="bank_name"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Bank Name <span className="text-amber-400">*</span>
                </label>
                <input
                  id="bank_name"
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Bank of Ceylon / Commercial Bank"
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="branch_name"
                  className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                >
                  Branch Name
                </label>
                <input
                  id="branch_name"
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="e.g. Rikillagaskada / Homagama"
                  className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="account_name"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Account Holder Name <span className="text-amber-400">*</span>
              </label>
              <input
                id="account_name"
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="e.g. D.M.C.D.B. Dissanayaka"
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="account_number"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Account Number <span className="text-amber-400">*</span>
              </label>
              <input
                id="account_number"
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g. 000123456789"
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm font-mono text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="payment_instructions"
                className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
              >
                Deposit Instructions for Clients
              </label>
              <textarea
                id="payment_instructions"
                rows={4}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                placeholder="e.g. Please transfer the 50% advance deposit once your custom quotation is approved, and share the slip via WhatsApp."
                className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none resize-y"
              />
            </div>

            <div className="border-t border-stone-200 dark:border-neutral-800/80 pt-5 space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                  Public Footer Contact &amp; Socials
                </h4>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-neutral-400">
                  Displayed in the website footer across /, /gallery, and /book.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="studio_phone"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                  >
                    Studio Phone / WhatsApp
                  </label>
                  <input
                    id="studio_phone"
                    type="tel"
                    value={studioPhone}
                    onChange={(e) => setStudioPhone(e.target.value)}
                    placeholder="e.g. +94 77 123 4567"
                    className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio_email"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400 mb-1.5"
                  >
                    Studio Email
                  </label>
                  <input
                    id="studio_email"
                    type="email"
                    value={studioEmail}
                    onChange={(e) => setStudioEmail(e.target.value)}
                    placeholder="charithadissanayaka5290@gmail.com"
                    className="w-full rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-3.5 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/70 focus:outline-none"
                  />
                </div>
              </div>

              {/* Dynamic Social Links */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-neutral-400">
                    Social Media Links
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSocialLinks((prev) => [
                        ...prev,
                        { id: `social-${linkSeq}`, label: '', url: '' },
                      ])
                      setLinkSeq((n) => n + 1)
                    }}
                    className="rounded-lg border border-amber-500/40 dark:border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-400/20 transition-colors cursor-pointer"
                  >
                    + Add Social Link
                  </button>
                </div>

                {socialLinks.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-neutral-500">
                    No social links added yet. Click &ldquo;+ Add Social
                    Link&rdquo; to add Instagram, Facebook, TikTok, YouTube, or
                    WhatsApp.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {socialLinks.map((link) => {
                      const detected = detectSocialPlatform(
                        link.url,
                        link.label
                      )
                      return (
                        <div
                          key={link.id}
                          className="flex flex-col sm:flex-row sm:items-center gap-2.5 rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/60 p-3"
                        >
                          <div className="flex items-center gap-2.5 sm:w-44 shrink-0">
                            <span className="w-9 h-9 rounded-full border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 inline-flex items-center justify-center text-stone-700 dark:text-amber-400 shrink-0">
                              <SocialIcon
                                platform={detected}
                                className="w-4 h-4"
                              />
                            </span>
                            <input
                              type="text"
                              value={link.label}
                              onChange={(e) =>
                                setSocialLinks((prev) =>
                                  prev.map((item) =>
                                    item.id === link.id
                                      ? { ...item, label: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="Platform (e.g. TikTok)"
                              className="w-full rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                            />
                          </div>

                          <input
                            type="text"
                            value={link.url}
                            onChange={(e) => {
                              const nextUrl = e.target.value
                              const autoPlatform = detectSocialPlatform(nextUrl)
                              setSocialLinks((prev) =>
                                prev.map((item) => {
                                  if (item.id !== link.id) return item
                                  const nextLabel =
                                    !item.label.trim() &&
                                    autoPlatform !== 'globe'
                                      ? getDefaultPlatformLabel(autoPlatform)
                                      : item.label
                                  return {
                                    ...item,
                                    url: nextUrl,
                                    label: nextLabel,
                                  }
                                })
                              )
                            }}
                            placeholder="https://instagram.com/..."
                            className="flex-1 rounded-lg border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs text-stone-900 dark:text-neutral-100 focus:border-amber-400/70 focus:outline-none"
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setSocialLinks((prev) =>
                                prev.filter((item) => item.id !== link.id)
                              )
                            }
                            className="self-end sm:self-center rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-500 dark:text-red-300 hover:bg-red-500/20 cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save Bank Details'}
            </button>
          </form>
        </section>

        {/* Live Client Preview Card */}
        <section className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-widest text-amber-400">
              Live Client Preview
            </p>
            <span className="text-[11px] text-stone-500 dark:text-neutral-500">/book</span>
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 p-5 space-y-4">
            <div>
              <h4 className="text-sm font-semibold text-stone-900 dark:text-neutral-100">
                50% Advance Deposit Payment
              </h4>
              <p className="mt-1 text-xs text-stone-600 dark:text-neutral-400">
                Bank transfer details for securing your confirmed shoot date.
              </p>
            </div>

            {!accountNumber.trim() ? (
              <p className="text-xs text-stone-600 dark:text-neutral-400 italic">
                Bank transfer details will be shared upon request review, or
                contact us directly.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500 dark:text-neutral-500">Bank</span>
                  <span className="font-medium text-stone-900 dark:text-neutral-100 text-right">
                    {bankName || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500 dark:text-neutral-500">Account Name</span>
                  <span className="font-medium text-stone-900 dark:text-neutral-100 text-right">
                    {accountName || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-500 dark:text-neutral-500">Account No.</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-amber-300">
                      {accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPreview}
                      className="rounded-md border border-stone-300 dark:border-neutral-700 bg-neutral-900 px-2 py-0.5 text-[11px] font-medium text-stone-800 dark:text-neutral-200 hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer"
                    >
                      {copied ? 'Copied!' : 'Copy Account No.'}
                    </button>
                  </div>
                </div>
                {branchName.trim() && (
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-500 dark:text-neutral-500">Branch</span>
                    <span className="font-medium text-stone-800 dark:text-neutral-200 text-right">
                      {branchName}
                    </span>
                  </div>
                )}
                {paymentInstructions.trim() && (
                  <div className="border-t border-stone-200 dark:border-neutral-800/80 pt-2.5 text-stone-700 dark:text-neutral-300 whitespace-pre-wrap leading-relaxed">
                    {paymentInstructions}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
