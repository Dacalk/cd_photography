'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

interface BookingSummary {
  id: string;
  bookingRef: string;
  status: string;
  clientName: string;
  clientEmail: string;
  shootLabel: string;
  eventDate: string | null;
  totalFee: number;
  advancePaid: number;
  remainingBalance: number;
}

const STEPS = [
  { num: 1, label: 'Lookup', sub: 'Find booking' },
  { num: 2, label: 'Invoice', sub: 'Balance & bank' },
  { num: 3, label: 'Upload Slip', sub: 'Submit proof' },
  { num: 4, label: 'Thank You', sub: 'Confirmed' },
];

function formatLkr(amount: number) {
  return `LKR ${Math.max(0, Math.round(amount)).toLocaleString('en-US')}`;
}

interface StudioBankDetails {
  bank_name: string;
  account_name: string;
  account_number: string;
  branch_name: string | null;
}

export default function PayBalanceClient({
  bankDetails,
}: {
  bankDetails?: StudioBankDetails | null;
}) {
  const bankName = bankDetails?.bank_name || 'Bank of Ceylon (BOC)';
  const accountName = bankDetails?.account_name || 'D M C D B DISSANAYAKA';
  const accountNumber = bankDetails?.account_number || '84729105';
  const branchName = bankDetails?.branch_name || 'Rikillagaskada';
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [bookingRef, setBookingRef] = useState('');
  const [contact, setContact] = useState('');
  const [booking, setBooking] = useState<BookingSummary | null>(null);

  const [transferRef, setTransferRef] = useState('');
  const [depositedAmount, setDepositedAmount] = useState('');
  const [slip, setSlip] = useState<File | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const copyValue = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        ref: bookingRef.trim(),
        contact: contact.trim(),
      });
      const res = await fetch(`/api/balance-payments?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Could not locate booking.');
        return;
      }

      setBooking(data.booking);
      if (data.booking?.remainingBalance > 0) {
        setDepositedAmount(String(Math.round(data.booking.remainingBalance)));
      }
      setStep(2);
    } catch {
      setError('Network error while checking your booking.');
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Payment slip must be 5 MB or smaller.');
      return;
    }
    setError(null);
    setSlip(file);
  };

  const handleSubmitSlip = async () => {
    if (!booking) return;
    const parsedAmount = Number(depositedAmount);
    if (!depositedAmount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid Deposited Amount (LKR) greater than 0.');
      return;
    }
    if (!slip) {
      setError('Please attach your bank transfer receipt before submitting.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('bookingId', booking.id);
      formData.append('bookingRef', booking.bookingRef);
      formData.append('depositedAmount', String(parsedAmount));
      formData.append('amount', String(parsedAmount));
      formData.append('transferRef', transferRef.trim());
      formData.append('paymentSlip', slip);

      const res = await fetch('/api/balance-payments', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Could not submit balance payment.');
        return;
      }

      setStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Network error while uploading your transfer slip.');
    } finally {
      setLoading(false);
    }
  };

  const firstName = booking?.clientName.trim().split(/\s+/)[0] || 'Client';

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      {step < 4 && (
        <>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
            Balance Settlement
          </p>
          <h1 className="mt-1 text-3xl font-bold text-white">Complete Your Payment</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {step === 1 &&
              'Enter your booking reference to view your remaining 50% balance and upload your transfer slip.'}
            {step === 2 &&
              'Review your verified 50% advance and transfer the remaining balance using the bank details below.'}
            {step === 3 &&
              'Attach your bank transfer slip so our studio team can verify and finalize your booking.'}
          </p>
        </>
      )}

      {/* Stepper */}
      <div className="relative mx-auto my-8 grid max-w-xl grid-cols-4 gap-2">
        <div className="absolute left-[12.5%] right-[12.5%] top-5 h-px bg-white/10" />
        <div
          className="absolute left-[12.5%] top-5 h-px bg-[#D4AF37] transition-all duration-300"
          style={{ width: `${((step - 1) / 3) * 75}%` }}
        />
        {STEPS.map((s) => {
          const done = step > s.num;
          const active = step === s.num;
          return (
            <div key={s.num} className="relative flex flex-col items-center text-center">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold transition ${
                  done
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#141417]'
                    : active
                    ? 'border-[#D4AF37] bg-[#141417] text-[#D4AF37] ring-4 ring-[#D4AF37]/15'
                    : 'border-white/15 bg-[#1B1B1F] text-zinc-400'
                }`}
              >
                {done ? (
                  <span className="material-symbols-outlined text-[16px]">check</span>
                ) : (
                  String(s.num).padStart(2, '0')
                )}
              </div>
              <p className={`mt-2 text-xs font-semibold ${active || done ? 'text-white' : 'text-zinc-400'}`}>
                {s.label}
              </p>
              <p className="text-[10px] text-zinc-500">{s.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-6 sm:p-8">
        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* STEP 1: LOOKUP */}
        {step === 1 && (
          <form onSubmit={handleLookup}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">1. Find Your Booking</h2>
                <p className="text-xs text-zinc-400">
                  Look up your studio quotation using your reference ID and contact.
                </p>
              </div>
              <span className="font-mono text-xs text-[#D4AF37]">Step 01 / 04</span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Booking Reference ID
                </label>
                <input
                  type="text"
                  required
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value)}
                  placeholder="CDP-2026-014"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Email or Phone Number
                </label>
                <input
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+94 71 842 9910"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053] disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Searching...' : 'Find Booking'}
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: INVOICE & BANK DETAILS */}
        {step === 2 && booking && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">2. Invoice & Bank Details</h2>
                <p className="text-xs text-zinc-400">
                  Review your 50% advance verification and remaining balance.
                </p>
              </div>
              <span className="font-mono text-xs text-[#D4AF37]">Step 02 / 04</span>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#141417] p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#D4AF37]">
                    Ref · {booking.bookingRef}
                  </p>
                  <p className="mt-1 text-lg font-bold text-white">{booking.clientName}</p>
                  <p className="text-xs text-zinc-400">
                    {booking.shootLabel}
                    {booking.eventDate ? ` · ${booking.eventDate}` : ''}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
                  Booking Active
                </span>
              </div>

              <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4 text-sm">
                <div className="flex justify-between text-zinc-300">
                  <span>Total Fee</span>
                  <span className="font-mono">{formatLkr(booking.totalFee)}</span>
                </div>
                <div className="flex items-center justify-between text-emerald-400">
                  <span className="inline-flex items-center gap-2">
                    Advance Paid (50%)
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px]">
                      Verified
                    </span>
                  </span>
                  <span className="font-mono">- {formatLkr(booking.advancePaid)}</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-white/10 pt-3">
                  <span className="text-sm font-semibold text-white">Remaining Balance (50%)</span>
                  <span className="font-mono text-2xl font-bold text-[#D4AF37]">
                    {formatLkr(booking.remainingBalance)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                Bank Transfer Details
              </p>
              <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#141417]">
                {[
                  { key: 'bank', label: 'Bank Name', value: bankName },
                  { key: 'name', label: 'Account Name', value: accountName },
                  { key: 'acc', label: 'Account Number', value: accountNumber, highlight: true },
                  { key: 'branch', label: 'Branch', value: branchName },
                ].map((row) => (
                  <div key={row.key} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        {row.label}
                      </p>
                      <p
                        className={`mt-0.5 text-sm font-semibold ${
                          row.highlight ? 'font-mono text-[#D4AF37]' : 'text-white'
                        }`}
                      >
                        {row.value}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyValue(row.key, row.value)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1B1B1F] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#D4AF37]/50"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {copiedField === row.key ? 'check' : 'content_copy'}
                      </span>
                      {copiedField === row.key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-4 py-2 text-xs font-semibold text-white hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Previous
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053]"
              >
                Upload Transfer Slip
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: UPLOAD SLIP */}
        {step === 3 && booking && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">3. Upload Payment Slip</h2>
                <p className="text-xs text-zinc-400">
                  Attach your bank transfer receipt for{' '}
                  <span className="font-mono text-[#D4AF37]">
                    {formatLkr(booking.remainingBalance)}
                  </span>
                  .
                </p>
              </div>
              <span className="font-mono text-xs text-[#D4AF37]">Step 03 / 04</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141417] px-4 py-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[#D4AF37]">{booking.bookingRef}</span>
                <span className="text-zinc-500">·</span>
                <span className="font-semibold text-white">{booking.clientName}</span>
              </div>
              <span className="font-mono text-zinc-400">
                {bankName} · Acct #{accountNumber}
              </span>
            </div>

            <div className="mt-5">
              <label
                htmlFor="balance-deposited-amount"
                className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
              >
                Deposited Amount (LKR) *
              </label>
              <input
                id="balance-deposited-amount"
                type="number"
                min="1"
                step="1"
                required
                value={depositedAmount}
                onChange={(e) => {
                  setDepositedAmount(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., 6500"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none tabular-nums"
              />
              <p className="mt-1.5 text-[11px] text-zinc-400">
                This amount will be reviewed and verified by the studio before being deducted from your remaining balance.
              </p>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files?.[0] ?? null);
              }}
              className="mt-5 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#141417] px-4 py-10 text-center transition hover:border-[#D4AF37]/60"
            >
              <span className="material-symbols-outlined text-[28px] text-[#D4AF37]">
                cloud_upload
              </span>
              <p className="mt-2.5 text-sm font-semibold text-white">
                {slip
                  ? `${slip.name} (${(slip.size / (1024 * 1024)).toFixed(2)} MB)`
                  : 'Drag & drop your payment receipt here, or click to browse'}
              </p>
              <p className="mt-1 text-xs text-zinc-500">Supports JPG, PNG, or PDF up to 5 MB</p>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />

            <div className="mt-5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Transfer Reference / Note (Optional)
              </label>
              <input
                type="text"
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
                placeholder="e.g., BOC Online Transfer Ref #992841"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-4 py-2 text-xs font-semibold text-white hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Previous
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleSubmitSlip}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053] disabled:opacity-60"
              >
                {loading ? 'Submitting...' : 'Submit Balance Payment'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: THANK YOU */}
        {step === 4 && booking && (
          <div className="py-2 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]">
              <span className="material-symbols-outlined text-[28px]">check_circle</span>
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
              Balance Payment Received
            </p>
            <h1 className="mt-2 text-3xl font-bold text-white">Thank You, {firstName}!</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              Your remaining 50% transfer slip has been submitted. Once verified, we&apos;ll email
              your final paid receipt and full gallery access.
            </p>

            <div className="mx-auto mt-6 flex max-w-md items-center justify-between rounded-xl border border-white/10 bg-[#141417] px-5 py-3.5 text-left">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Booking Reference
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#D4AF37]">
                  {booking.bookingRef}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyValue('ref', booking.bookingRef)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1B1B1F] px-3 py-1.5 text-xs font-medium text-white hover:border-[#D4AF37]/50"
              >
                <span className="material-symbols-outlined text-[14px]">
                  {copiedField === 'ref' ? 'check' : 'content_copy'}
                </span>
                {copiedField === 'ref' ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="mt-6 grid gap-4 rounded-xl border border-white/10 bg-[#141417] p-5 text-left sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Client & Session
                </p>
                <p className="mt-1 text-sm font-semibold text-white">{booking.clientName}</p>
                <p className="text-xs text-zinc-400">· {booking.shootLabel}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Amount Settled
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#D4AF37]">
                  {formatLkr(booking.remainingBalance)} (Remaining 50%)
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Attached Slip
                </p>
                <p className="mt-1 font-mono text-xs text-zinc-200">{slip?.name ?? 'Attached'}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Status
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Submitted for Verification
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-5 py-2.5 text-xs font-semibold text-white hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Back to Home
              </Link>
              <Link
                href="/reviews"
                className="inline-flex items-center gap-2 rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] hover:bg-[#e0c053]"
              >
                <span className="material-symbols-outlined text-[15px]">rate_review</span>
                Leave Feedback
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
