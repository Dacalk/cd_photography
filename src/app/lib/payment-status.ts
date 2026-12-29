export type PaymentVerificationStatus =
  | 'pending_verification'
  | 'verified'
  | 'rejected'

export function getPaymentVerificationStatus(
  notes: string | null | undefined
): PaymentVerificationStatus {
  const lower = String(notes ?? '').toLowerCase()
  if (lower.includes('status: pending_verification')) {
    return 'pending_verification'
  }
  if (lower.includes('status: rejected')) {
    return 'rejected'
  }
  return 'verified'
}

export function isVerifiedPayment(notes: string | null | undefined): boolean {
  return getPaymentVerificationStatus(notes) === 'verified'
}

export function extractSlipPath(notes: string | null | undefined): string | null {
  const match = String(notes ?? '').match(/Slip:\s*([^|\n]+)/i)
  const path = match?.[1]?.trim()
  return path || null
}

export function sumVerifiedPayments(
  payments: Array<{ amount?: number | string | null; notes?: string | null }>
): number {
  return payments.reduce((sum, row) => {
    if (!isVerifiedPayment(row.notes)) return sum
    return sum + Number(row.amount ?? 0)
  }, 0)
}

export function calculateRemainingBalance(
  effectiveTotal: number,
  payments: Array<{ amount?: number | string | null; notes?: string | null }>
): number {
  const verifiedPaid = sumVerifiedPayments(payments)
  return Math.max(0, Number(effectiveTotal || 0) - verifiedPaid)
}

export function replacePaymentStatusInNotes(
  notes: string | null | undefined,
  nextStatus: PaymentVerificationStatus,
  extras?: Record<string, string | number | null | undefined>
): string {
  const parts = String(notes ?? '')
    .split('|')
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !/^status:/i.test(p))

  parts.push(`Status: ${nextStatus}`)

  if (extras) {
    for (const [key, value] of Object.entries(extras)) {
      if (value !== null && value !== undefined && String(value).trim() !== '') {
        parts.push(`${key}: ${String(value).trim()}`)
      }
    }
  }

  return parts.join(' | ')
}
