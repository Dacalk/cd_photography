'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { CustomDatePicker, CustomTimePicker } from './DateTimePickers';

type SessionCategory = 'Graduation Shoot' | 'Event' | 'Birthday' | 'Portrait';
type GraduationTier = 'Individual' | 'Couple' | 'Group';

interface StudioBankDetails {
  bank_name: string;
  account_name: string;
  account_number: string;
  branch_name: string | null;
}

interface RequestShootClientProps {
  initialUnavailableDates: string[];
  bankDetails?: StudioBankDetails | null;
}

const SESSION_OPTIONS: {
  id: SessionCategory;
  title: string;
  subtitle: string;
  icon: string;
}[] = [
  {
    id: 'Graduation Shoot',
    title: 'Graduation Shoot',
    subtitle: 'Convocation, individual & group portraits',
    icon: 'school',
  },
  {
    id: 'Event',
    title: 'Event',
    subtitle: 'Corporate, live concerts & university galas',
    icon: 'celebration',
  },
  {
    id: 'Birthday',
    title: 'Birthday',
    subtitle: 'Milestone dinners & candid celebrations',
    icon: 'cake',
  },
  {
    id: 'Portrait',
    title: 'Portrait',
    subtitle: 'Editorial studio & outdoor golden-hour',
    icon: 'photo_camera',
  },
];

const STEPS = [
  { num: 1, label: 'Session', sub: 'Service & package' },
  { num: 2, label: 'Schedule', sub: 'Date & venue' },
  { num: 3, label: 'Details & Slip', sub: 'Contact & deposit' },
  { num: 4, label: 'Review', sub: 'Confirm & submit' },
];

function formatDisplayDate(iso: string) {
  if (!iso) return 'Not selected';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function formatDisplayTime(time24: string) {
  if (!time24) return 'Flexible';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function readPrefill(): {
  category?: SessionCategory;
  tier?: GraduationTier;
  location?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    let cat = params.get('category') ?? '';
    let fmt = params.get('format') ?? '';
    let loc = params.get('location') ?? '';

    if (!cat && !fmt && !loc) {
      const raw = sessionStorage.getItem('cd_booking_prefill');
      if (raw) {
        const parsed = JSON.parse(raw) as {
          session?: string;
          format?: string;
          location?: string;
        };
        cat = parsed.session ?? '';
        fmt = parsed.format ?? '';
        loc = parsed.location ?? '';
      }
    }

    const result: {
      category?: SessionCategory;
      tier?: GraduationTier;
      location?: string;
    } = {};

    if (cat) {
      const lower = cat.toLowerCase();
      if (lower.includes('event')) result.category = 'Event';
      else if (lower.includes('birthday')) result.category = 'Birthday';
      else if (lower.includes('portrait')) result.category = 'Portrait';
      else if (lower.includes('grad')) result.category = 'Graduation Shoot';
    }
    if (fmt) {
      const lowerFmt = fmt.toLowerCase();
      if (lowerFmt.includes('couple')) result.tier = 'Couple';
      else if (lowerFmt.includes('group')) result.tier = 'Group';
      else if (lowerFmt.includes('individual')) result.tier = 'Individual';
    }
    if (loc) result.location = loc;
    return result;
  } catch {
    return {};
  }
}

export default function RequestShootClient({
  initialUnavailableDates,
  bankDetails,
}: RequestShootClientProps) {
  const bankName = bankDetails?.bank_name || 'Bank of Ceylon';
  const accountName = bankDetails?.account_name || 'D M C D B DISSANAYAKA';
  const accountNumber = bankDetails?.account_number || '84729105';
  const branchName = bankDetails?.branch_name || 'Rikillagaskada';
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [sessionCategory, setSessionCategory] = useState<SessionCategory>(
    () => readPrefill().category ?? 'Graduation Shoot'
  );
  const [graduationTier, setGraduationTier] = useState<GraduationTier>(
    () => readPrefill().tier ?? 'Individual'
  );
  const [university, setUniversity] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('12:30');
  const [venue, setVenue] = useState(() => readPrefill().location ?? '');
  const [details, setDetails] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [paymentSlip, setPaymentSlip] = useState<File | null>(null);
  const [depositedAmount, setDepositedAmount] = useState('');

  const [copiedAcc, setCopiedAcc] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bookingRef, setBookingRef] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopyAccount = async () => {
    await navigator.clipboard.writeText(accountNumber);
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  const handleCopyRef = async () => {
    if (!bookingRef) return;
    await navigator.clipboard.writeText(bookingRef);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file && file.size > 5 * 1024 * 1024) {
      setError('Payment slip must be 5 MB or smaller.');
      return;
    }
    setError(null);
    setPaymentSlip(file);
  };

  const goNextFromStep2 = () => {
    if (!preferredDate || !venue.trim()) {
      setError('Please select a preferred date and enter a venue.');
      return;
    }
    if (initialUnavailableDates.includes(preferredDate)) {
      setError('That date is already booked. Please choose another date.');
      return;
    }
    setError(null);
    setStep(3);
  };

  const goNextFromStep3 = () => {
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setError('Please fill in your full name, email address, and phone number.');
      return;
    }
    if (paymentSlip) {
      const amt = Number(depositedAmount);
      if (!depositedAmount.trim() || !Number.isFinite(amt) || amt <= 0) {
        setError('Please enter a valid Deposited Amount (LKR) greater than 0 for your attached slip.');
        return;
      }
    }
    setError(null);
    setStep(4);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('sessionCategory', sessionCategory);
      if (sessionCategory === 'Graduation Shoot') {
        formData.append('packageTier', graduationTier);
        formData.append('university', university.trim());
      }
      formData.append('preferredDate', preferredDate);
      formData.append('preferredTime', preferredTime);
      formData.append('venue', venue.trim());
      formData.append('details', details.trim());
      formData.append('fullName', fullName.trim());
      formData.append('email', email.trim());
      formData.append('phone', phone.trim());
      if (paymentSlip) {
        formData.append('paymentSlip', paymentSlip);
        formData.append('depositedAmount', depositedAmount.trim());
      }

      const res = await fetch('/api/shoot-requests', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit your booking request.');
        return;
      }

      setBookingRef(data.bookingRef);
      setStep(5);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Network error while submitting your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const firstName = fullName.trim().split(/\s+/)[0] || 'Client';

  if (step === 5) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-8 sm:p-10 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]">
            <span className="material-symbols-outlined text-[28px]">check_circle</span>
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
            Inquiry Received
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Thank You, {firstName}!
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
            Your quotation request has been received. A confirmation copy has been sent to{' '}
            <span className="text-zinc-200">{email}</span>.
          </p>

          <div className="mx-auto mt-6 flex max-w-md items-center justify-between rounded-xl border border-white/10 bg-[#141417] px-5 py-3.5 text-left">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Booking Reference
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-[#D4AF37]">
                {bookingRef}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1B1B1F] px-3 py-1.5 text-xs font-medium text-white transition hover:border-[#D4AF37]/50"
            >
              <span className="material-symbols-outlined text-[14px]">
                {copiedRef ? 'check' : 'content_copy'}
              </span>
              {copiedRef ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="mt-8 grid gap-4 rounded-xl border border-white/10 bg-[#141417] p-5 text-left sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Session & Package
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {sessionCategory}
                {sessionCategory === 'Graduation Shoot' ? ` · ${graduationTier}` : ''}
              </p>
              {university && <p className="text-xs text-zinc-400">{university}</p>}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Requested Date & Time
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {formatDisplayDate(preferredDate)} · {formatDisplayTime(preferredTime)} (+05:30)
              </p>
              <p className="text-xs text-zinc-400">{venue}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Deposit Slip
              </p>
              <p className="mt-1 text-xs font-medium text-zinc-200">
                {paymentSlip ? paymentSlip.name : 'Not attached'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Status
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF37]">
                <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
                Pending Studio Review
              </p>
            </div>
          </div>

          <div className="mt-8 text-left">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              What Happens Next
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  meta: '01 · Within 24 hrs',
                  title: 'Availability Check',
                  desc: 'Charitha reviews your requested date, timing, and venue logistics.',
                },
                {
                  meta: '02 · Custom Quote',
                  title: 'LKR Quotation Sent',
                  desc: 'Receive your tailored package breakdown via email and WhatsApp.',
                },
                {
                  meta: '03 · Confirmation',
                  title: 'Slot Locked In',
                  desc: 'Your session is officially reserved once the advance is verified.',
                },
              ].map((item) => (
                <div
                  key={item.meta}
                  className="rounded-xl border border-white/10 bg-[#141417] p-4"
                >
                  <p className="text-[10px] font-semibold text-[#D4AF37]">{item.meta}</p>
                  <p className="mt-1 text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#141417] px-5 py-2.5 text-xs font-semibold text-white transition hover:border-white/25"
            >
              <span className="material-symbols-outlined text-[15px]">chevron_left</span>
              Back to Home
            </Link>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-2 rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053]"
            >
              Explore Gallery
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
        Booking Inquiry
      </p>
      <h1 className="mt-1 text-3xl font-bold text-white">Request a Shoot</h1>
      <p className="mt-1 text-sm text-zinc-400">
        {step === 1 && 'Select your session type and package preferences to begin your custom quotation.'}
        {step === 2 && 'Choose your preferred date, start time (Asia/Colombo), and venue.'}
        {step === 3 && 'Share your contact details and optionally attach an advance deposit slip.'}
        {step === 4 && 'Review your session summary before submitting your quotation request.'}
      </p>

      {/* Notice Banner */}
      <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/5 px-4 py-3 text-xs text-zinc-300">
        <span className="material-symbols-outlined mt-0.5 text-[16px] text-[#D4AF37]">
          info
        </span>
        <p>
          Submitting this form requests a custom quotation and does not confirm your date until
          reviewed by the photographer.
        </p>
      </div>

      {/* Stepper */}
      <div className="relative mx-auto my-8 grid max-w-xl grid-cols-4 gap-2">
        <div className="absolute left-[12.5%] right-[12.5%] top-5 h-px bg-white/10" />
        <div
          className="absolute left-[12.5%] top-5 h-px bg-[#D4AF37] transition-all duration-300"
          style={{ width: `${((step - 1) / 3) * 75}%` }}
        />
        {STEPS.map((s) => {
          const isCompleted = step > s.num;
          const isActive = step === s.num;
          return (
            <div key={s.num} className="relative flex flex-col items-center text-center">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold transition ${
                  isCompleted
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#141417]'
                    : isActive
                    ? 'border-[#D4AF37] bg-[#141417] text-[#D4AF37] ring-4 ring-[#D4AF37]/15'
                    : 'border-white/15 bg-[#1B1B1F] text-zinc-400'
                }`}
              >
                {isCompleted ? (
                  <span className="material-symbols-outlined text-[16px]">check</span>
                ) : (
                  String(s.num).padStart(2, '0')
                )}
              </div>
              <p
                className={`mt-2 text-xs font-semibold ${
                  isActive || isCompleted ? 'text-white' : 'text-zinc-400'
                }`}
              >
                {s.label}
              </p>
              <p className="text-[10px] text-zinc-500">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Card Container */}
      <div className="rounded-2xl border border-white/10 bg-[#1B1B1F] p-6 sm:p-8">
        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div>
            <h2 className="text-lg font-bold text-white">1. Session & Package</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Choose the photography category that best fits your occasion.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {SESSION_OPTIONS.map((opt) => {
                const selected = sessionCategory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSessionCategory(opt.id)}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                        : 'border-white/10 bg-[#141417] hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined mt-0.5 text-[20px] ${
                        selected ? 'text-[#D4AF37]' : 'text-zinc-400'
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{opt.title}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">{opt.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {sessionCategory === 'Graduation Shoot' && (
              <div className="mt-5 rounded-xl border border-white/10 bg-[#141417] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Graduation Package Tier
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(['Individual', 'Couple', 'Group'] as GraduationTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setGraduationTier(tier)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        graduationTier === tier
                          ? 'bg-[#D4AF37] text-[#141417]'
                          : 'border border-white/10 bg-[#1B1B1F] text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>

                <label className="mt-4 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  University / Institute
                </label>
                <input
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="e.g., Wayamba University of Sri Lanka"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#1B1B1F] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            )}

            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-4 py-2 text-xs font-semibold text-white transition hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Back to portfolio
              </Link>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep(2);
                }}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053]"
              >
                Continue to Schedule
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div>
            <h2 className="text-lg font-bold text-white">2. Date, Time & Venue</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              All session times are scheduled in Asia/Colombo (IST, +05:30).
            </p>

            {initialUnavailableDates.length > 0 && (
              <div className="mt-5 rounded-xl border border-white/10 bg-[#141417] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Unavailable / Booked Dates (Asia/Colombo)
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {initialUnavailableDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#1B1B1F] px-3 py-1 text-[11px] text-zinc-300"
                    >
                      <span className="material-symbols-outlined text-[13px] text-zinc-400">
                        calendar_today
                      </span>
                      {formatDisplayDate(d)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="preferred-date"
                  className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  Preferred Date
                </label>
                <CustomDatePicker
                  id="preferred-date"
                  value={preferredDate}
                  onChange={(nextDate) => {
                    setPreferredDate(nextDate);
                    if (error) setError(null);
                  }}
                  unavailableDates={initialUnavailableDates}
                />
              </div>
              <div>
                <label
                  htmlFor="preferred-time"
                  className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  Preferred Start Time (IST / +05:30)
                </label>
                <CustomTimePicker
                  id="preferred-time"
                  value={preferredTime}
                  onChange={(nextTime) => {
                    setPreferredTime(nextTime);
                    if (error) setError(null);
                  }}
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Venue / Location
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., Wayamba University Campus, Kuliyapitiya"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Shoot Requirements & Details
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Tell us about preferred spots, duration, or group size..."
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-4 py-2 text-xs font-semibold text-white transition hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Previous
              </button>
              <button
                type="button"
                onClick={goNextFromStep2}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053]"
              >
                Continue to Details
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div>
            <h2 className="text-lg font-bold text-white">3. Contact & Advance Slip</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              We&apos;ll send your custom LKR quotation and invoice directly to these details.
            </p>

            <div className="mt-5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Tharindu Jayasinghe"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 7X XXX XXXX"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141417] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            {/* Bank Details Card */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141417] p-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                  {bankName} · Deposit Details
                </p>
                <p className="mt-1 text-sm font-bold text-white">{accountName}</p>
                <p className="text-xs text-zinc-400">
                  Branch: {branchName} · Acc:{' '}
                  <span className="font-mono text-zinc-200">{accountNumber}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyAccount}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#1B1B1F] px-3.5 py-2 text-xs font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37]/10"
              >
                <span className="material-symbols-outlined text-[14px]">
                  {copiedAcc ? 'check' : 'content_copy'}
                </span>
                {copiedAcc ? 'Copied!' : 'Copy Account No.'}
              </button>
            </div>

            {/* File Upload */}
            <div className="mt-5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Upload Payment Slip (Optional)
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#141417] px-4 py-8 text-center transition hover:border-[#D4AF37]/60"
              >
                <span className="material-symbols-outlined text-[26px] text-[#D4AF37]">
                  cloud_upload
                </span>
                <p className="mt-2 text-xs font-semibold text-white">
                  {paymentSlip
                    ? `${paymentSlip.name} (${(paymentSlip.size / (1024 * 1024)).toFixed(2)} MB)`
                    : 'Click to attach transfer receipt or screenshot'}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Image or PDF, max 5 MB, optional
                </p>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Deposited Amount (LKR) */}
            <div className="mt-5">
              <label
                htmlFor="deposited-amount"
                className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
              >
                Deposited Amount (LKR){paymentSlip ? ' *' : ' (Optional)'}
              </label>
              <input
                id="deposited-amount"
                type="number"
                min="1"
                step="1"
                required={Boolean(paymentSlip)}
                value={depositedAmount}
                onChange={(e) => {
                  setDepositedAmount(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., 10000"
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#141417] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25 transition-all"
              />
              <p className="mt-1.5 text-[11px] text-zinc-400">
                This amount will be reviewed and verified by the studio before being deducted from your package price.
              </p>
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-4 py-2 text-xs font-semibold text-white transition hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Previous
              </button>
              <button
                type="button"
                onClick={goNextFromStep3}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053]"
              >
                Review Request
              </button>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div>
            <h2 className="text-lg font-bold text-white">4. Review & Submit</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Verify your details below or jump back to edit any section.
            </p>

            <div className="mt-5 space-y-3">
              {[
                {
                  title: 'Session & Package',
                  editStep: 1 as const,
                  lines: [
                    `${sessionCategory}${
                      sessionCategory === 'Graduation Shoot' ? ` · ${graduationTier}` : ''
                    }`,
                    university || '—',
                  ],
                },
                {
                  title: 'Date, Time & Venue',
                  editStep: 2 as const,
                  lines: [
                    `${formatDisplayDate(preferredDate)} · ${formatDisplayTime(preferredTime)} (+05:30)`,
                    venue,
                    details,
                  ].filter(Boolean),
                },
                {
                  title: 'Contact Details',
                  editStep: 3 as const,
                  lines: [fullName, `${email} · ${phone}`],
                },
                {
                  title: 'Payment Slip Attachment',
                  editStep: 3 as const,
                  lines: paymentSlip
                    ? [
                        `${paymentSlip.name} (${(paymentSlip.size / (1024 * 1024)).toFixed(2)} MB)`,
                        `Claimed Deposit: LKR ${Number(depositedAmount || 0).toLocaleString('en-LK')}`,
                      ]
                    : ['No slip attached (optional)'],
                },
              ].map((block) => (
                <div
                  key={block.title}
                  className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-[#141417] p-4"
                >
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {block.title}
                    </p>
                    {block.lines.map((line, i) => (
                      <p
                        key={i}
                        className={
                          i === 0
                            ? 'mt-1 text-sm font-semibold text-white'
                            : 'mt-0.5 text-xs text-zinc-400'
                        }
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(block.editStep)}
                    className="text-xs font-semibold text-[#D4AF37] hover:underline"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141417] px-4 py-2 text-xs font-semibold text-white transition hover:border-white/25"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                Previous
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-full bg-[#D4AF37] px-6 py-2.5 text-xs font-bold text-[#141417] transition hover:bg-[#e0c053] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Request Custom Quote'}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
