import { NextResponse } from 'next/server';
import { createAdminClient } from '@/app/lib/supabase/admin';

function normalizePhone(value: string) {
  return value.replace(/[^\d]/g, '');
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const ref = (searchParams.get('ref') ?? '').trim();
    const contact = (searchParams.get('contact') ?? '').trim();

    if (!ref || !contact) {
      return NextResponse.json(
        { error: 'Please enter both a booking reference and email or phone number.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const baseSelect = `
      id,
      status,
      event_title,
      location,
      requested_start,
      requirements,
      clients ( full_name, email, phone ),
      services ( name ),
      quotations ( id, total, deposit_required, created_at ),
      payments ( id, amount, paid_at, notes )
    `;

    const query = admin.from('bookings').select(baseSelect);
    const { data: booking, error } = UUID_REGEX.test(ref)
      ? await query.eq('id', ref).maybeSingle()
      : await query.ilike('requirements', `%Ref: ${ref}%`).maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!booking) {
      return NextResponse.json(
        { error: 'No matching booking was found for that reference.' },
        { status: 404 }
      );
    }

    const clientObj = Array.isArray(booking.clients) ? booking.clients[0] : booking.clients;
    const serviceObj = Array.isArray(booking.services) ? booking.services[0] : booking.services;

    const contactLower = contact.toLowerCase();
    const contactDigits = normalizePhone(contact);
    const emailMatch = clientObj?.email?.toLowerCase() === contactLower;
    const phoneMatch =
      contactDigits.length >= 7 &&
      normalizePhone(clientObj?.phone ?? '').endsWith(contactDigits.slice(-9));

    if (!emailMatch && !phoneMatch) {
      return NextResponse.json(
        { error: 'Email or phone number does not match this booking reference.' },
        { status: 403 }
      );
    }

    const quotes = Array.isArray(booking.quotations) ? booking.quotations : [];
    const latestQuote = [...quotes].sort((a, b) =>
      String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
    )[0];

    const paymentRows = Array.isArray(booking.payments) ? booking.payments : [];
    const totalFee = Number(latestQuote?.total ?? 0);
    // Only count verified payments (exclude pending_verification and rejected)
    let advancePaid = 0;
    let pendingReview = 0;
    for (const row of paymentRows) {
      const notes = String((row as { notes?: string | null }).notes ?? '').toLowerCase();
      if (notes.includes('status: pending_verification')) {
        pendingReview += Number(row.amount ?? 0);
      } else if (notes.includes('status: rejected')) {
        continue;
      } else {
        advancePaid += Number(row.amount ?? 0);
      }
    }
    const remainingBalance = Math.max(0, totalFee - advancePaid);

    const refMatch = String(booking.requirements ?? '').match(/Ref:\s*([A-Z0-9-]+)/i);
    const displayRef = refMatch?.[1] ?? ref.toUpperCase();

    return NextResponse.json({
      booking: {
        id: booking.id,
        bookingRef: displayRef,
        status: booking.status ?? 'pending',
        clientName: clientObj?.full_name ?? 'Client',
        clientEmail: clientObj?.email ?? '',
        shootLabel: booking.event_title ?? serviceObj?.name ?? 'Photography Session',
        eventDate: booking.requested_start ?? null,
        totalFee,
        advancePaid,
        pendingReview,
        remainingBalance,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to look up booking.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const bookingId = String(formData.get('bookingId') ?? '').trim();
    const bookingRef = String(formData.get('bookingRef') ?? '').trim().toUpperCase();
    const rawDeposited = formData.get('depositedAmount') ?? formData.get('amount') ?? 0;
    const amount = Number(rawDeposited);
    const transferRef = String(formData.get('transferRef') ?? '').trim() || null;
    const slip = formData.get('paymentSlip') as File | null;

    if (!bookingId || !bookingRef) {
      return NextResponse.json({ error: 'Missing booking reference.' }, { status: 400 });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Please enter a valid payment amount.' }, { status: 400 });
    }

    if (!slip || slip.size === 0) {
      return NextResponse.json(
        { error: 'Please attach your bank transfer receipt (JPG, PNG, or PDF).' },
        { status: 400 }
      );
    }

    if (slip.type && !ALLOWED_MIME_TYPES.has(slip.type)) {
      return NextResponse.json(
        { error: 'Payment slip must be a JPG, PNG, or PDF file.' },
        { status: 400 }
      );
    }

    if (slip.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Payment slip must be 5 MB or smaller.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const safeName = slip.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `balance-slips/${bookingRef}-${Date.now()}-${safeName}`;
    const buffer = Buffer.from(await slip.arrayBuffer());

    const { error: uploadError } = await admin.storage
      .from('booking-slips')
      .upload(storagePath, buffer, {
        contentType: slip.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const notesParts = [
      'Payment type: balance',
      'Status: pending_verification',
      `Slip: ${storagePath}`,
      transferRef ? `Transfer Ref: ${transferRef}` : null,
    ].filter(Boolean);

    const { data: insertedPayment, error: paymentError } = await admin
      .from('payments')
      .insert({
        booking_id: bookingId,
        amount,
        payment_method: 'bank_transfer',
        reference_no: transferRef,
        notes: notesParts.join(' | '),
        paid_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (paymentError) {
      return NextResponse.json({ error: paymentError.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        paymentId: insertedPayment?.id ?? null,
        status: 'Submitted for Verification',
        slipName: slip.name,
        slipPath: storagePath,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit balance payment.' },
      { status: 500 }
    );
  }
}
