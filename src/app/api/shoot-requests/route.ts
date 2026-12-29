import { NextResponse } from 'next/server';
import { createClient } from '@/app/lib/supabase/server';
import { createAdminClient } from '@/app/lib/supabase/admin';

function expandDateRange(startsAt: string, endsAt: string): string[] {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime())) return [];

  const last = Number.isNaN(end.getTime()) ? start : end;
  const dates: string[] = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const endDay = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate()));

  while (cursor <= endDay) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const todayIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('availability_blocks')
      .select('starts_at, ends_at')
      .gte('ends_at', todayIso)
      .order('starts_at', { ascending: true });

    if (error) {
      return NextResponse.json({ unavailableDates: [] });
    }

    const dateSet = new Set<string>();
    for (const row of data ?? []) {
      for (const d of expandDateRange(row.starts_at, row.ends_at)) {
        dateSet.add(d);
      }
    }

    return NextResponse.json({
      unavailableDates: Array.from(dateSet).sort(),
    });
  } catch {
    return NextResponse.json({ unavailableDates: [] });
  }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();

    const sessionCategory = String(formData.get('sessionCategory') ?? 'Graduation Shoot').trim();
    const packageTier = String(formData.get('packageTier') ?? '').trim() || null;
    const university = String(formData.get('university') ?? '').trim() || null;
    const preferredDate = String(formData.get('preferredDate') ?? '').trim();
    const preferredTime = String(formData.get('preferredTime') ?? '').trim() || '09:00';
    const venue = String(formData.get('venue') ?? '').trim();
    const details = String(formData.get('details') ?? '').trim() || null;
    const fullName = String(formData.get('fullName') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const phone = String(formData.get('phone') ?? '').trim();
    const slip = formData.get('paymentSlip') as File | null;
    const rawDepositedAmount = String(formData.get('depositedAmount') ?? '').trim();
    const depositedAmount = rawDepositedAmount ? Number(rawDepositedAmount) : 0;

    if (!preferredDate || !venue || !fullName || !email || !phone) {
      return NextResponse.json(
        { error: 'Please complete all required booking details.' },
        { status: 400 }
      );
    }

    if (slip && slip.size > 0) {
      if (!rawDepositedAmount || !Number.isFinite(depositedAmount) || depositedAmount <= 0) {
        return NextResponse.json(
          { error: 'Please enter a valid Deposited Amount (LKR) greater than 0.' },
          { status: 400 }
        );
      }
    }

    const refSuffix = preferredDate.replaceAll('-', '').slice(4) || String(Date.now()).slice(-4);
    const bookingRef = `CDP-${new Date().getFullYear()}-${refSuffix}`;
    const admin = createAdminClient();

    // 1. Upload payment slip to `booking-slips` bucket (matching /api/bookings/route.ts)
    let paymentSlipPath: string | null = null;
    if (slip && slip.size > 0) {
      if (slip.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Payment slip must be 5 MB or smaller.' },
          { status: 400 }
        );
      }

      const safeName = slip.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${bookingRef}/${Date.now()}-${safeName}`;
      const buffer = Buffer.from(await slip.arrayBuffer());

      const { error: uploadError } = await admin.storage
        .from('booking-slips')
        .upload(storagePath, buffer, {
          contentType: slip.type || 'application/octet-stream',
          upsert: false,
        });

      if (!uploadError) {
        paymentSlipPath = storagePath;
      }
    }

    // 2. Look up or insert client in `clients` by email
    const { data: existingClient, error: clientLookupError } = await admin
      .from('clients')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (clientLookupError) {
      return NextResponse.json({ error: `Client lookup error: ${clientLookupError.message}` }, { status: 500 });
    }

    let clientId: string;
    if (existingClient) {
      clientId = existingClient.id;
    } else {
      const { data: newClient, error: clientInsertError } = await admin
        .from('clients')
        .insert({
          full_name: fullName,
          email,
          phone,
        })
        .select('id')
        .single();

      if (clientInsertError || !newClient) {
        return NextResponse.json(
          { error: `Client error: ${clientInsertError?.message ?? 'Could not save client.'}` },
          { status: 500 }
        );
      }
      clientId = newClient.id;
    }

    // 3. Look up matching `service_id` from `services`
    const { data: serviceRows } = await admin
      .from('services')
      .select('id, name');

    const normalizedCategory = sessionCategory.toLowerCase();
    const matchedService =
      (serviceRows ?? []).find((s) =>
        normalizedCategory.includes(String(s.name ?? '').toLowerCase()) ||
        String(s.name ?? '').toLowerCase().includes(normalizedCategory.split(' ')[0])
      ) ?? (serviceRows ?? [])[0];

    const serviceId = matchedService?.id ?? null;

    // 4. Format requirements & requested_start matching src/app/book/actions.ts
    const requestedStart = `${preferredDate}T${preferredTime.length === 5 ? preferredTime : '09:00'}:00+05:30`;
    const metaParts = [
      `Ref: ${bookingRef}`,
      `Category: ${sessionCategory}`,
      packageTier ? `Package: ${packageTier}` : null,
      university ? `University: ${university}` : null,
      paymentSlipPath ? `Slip: ${paymentSlipPath}` : null,
      depositedAmount > 0 ? `Claimed Deposit: LKR ${depositedAmount}` : null,
    ].filter(Boolean);

    const formattedRequirements = `[${metaParts.join(' | ')}]\n\n${details || 'No additional notes'}`;

    const { data: bookingRow, error: insertError } = await admin
      .from('bookings')
      .insert({
        client_id: clientId,
        service_id: serviceId,
        event_title: packageTier ? `${sessionCategory} — ${packageTier}` : sessionCategory,
        requested_start: requestedStart,
        location: venue,
        guest_count: null,
        requirements: formattedRequirements,
        status: 'pending',
      })
      .select('id')
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    // Record client-claimed deposit as pending_verification (not counted toward revenue until verified)
    if (bookingRow?.id && paymentSlipPath && depositedAmount > 0) {
      await admin.from('payments').insert({
        booking_id: bookingRow.id,
        amount: depositedAmount,
        payment_method: 'bank_transfer',
        notes: [
          'Payment type: deposit',
          'Status: pending_verification',
          `Slip: ${paymentSlipPath}`,
        ].join(' | '),
        paid_at: new Date().toISOString(),
      });
    }

    return NextResponse.json(
      {
        bookingRef,
        bookingId: bookingRow?.id ?? null,
        paymentSlipName: slip && slip.size > 0 ? slip.name : null,
        paymentSlipPath,
        depositedAmount: depositedAmount > 0 ? depositedAmount : null,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit booking inquiry.' },
      { status: 500 }
    );
  }
}
