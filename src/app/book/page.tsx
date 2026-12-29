import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import RequestShootClient from '@/components/RequestShootClient';
import { createClient } from '@/app/lib/supabase/server';

export const dynamic = 'force-dynamic';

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

export default async function BookPage() {
  let unavailableDates: string[] = [];
  let bankDetails: {
    bank_name: string;
    account_name: string;
    account_number: string;
    branch_name: string | null;
  } | null = null;

  try {
    const supabase = await createClient();
    const todayIso = new Date().toISOString();
    const [{ data }, { data: settings }] = await Promise.all([
      supabase
        .from('availability_blocks')
        .select('starts_at, ends_at')
        .gte('ends_at', todayIso)
        .order('starts_at', { ascending: true }),
      supabase
        .from('studio_settings')
        .select('bank_name, account_name, account_number, branch_name')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const dateSet = new Set<string>();
    for (const row of data ?? []) {
      for (const d of expandDateRange(row.starts_at, row.ends_at)) {
        dateSet.add(d);
      }
    }
    unavailableDates = Array.from(dateSet).sort();

    if (settings?.account_number) {
      bankDetails = {
        bank_name: settings.bank_name,
        account_name: settings.account_name,
        account_number: settings.account_number,
        branch_name: settings.branch_name ?? null,
      };
    }
  } catch (err) {
    console.error('Load unavailable dates error:', err);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#141417] text-white">
      <SiteHeader />
      <RequestShootClient
        initialUnavailableDates={unavailableDates}
        bankDetails={bankDetails}
      />
      <SiteFooter />
    </div>
  );
}
