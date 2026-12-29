import PayBalanceClient from '@/components/PayBalanceClient';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { createClient } from '@/app/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function PayBalancePage() {
  let bankDetails: {
    bank_name: string;
    account_name: string;
    account_number: string;
    branch_name: string | null;
  } | null = null;

  try {
    const supabase = await createClient();
    const { data: settings } = await supabase
      .from('studio_settings')
      .select('bank_name, account_name, account_number, branch_name')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (settings?.account_number) {
      bankDetails = {
        bank_name: settings.bank_name,
        account_name: settings.account_name,
        account_number: settings.account_number,
        branch_name: settings.branch_name ?? null,
      };
    }
  } catch {
    // Gracefully fall back if settings table is unavailable
  }

  return (
    <div className="min-h-screen bg-[#141417] text-white">
      <SiteHeader />
      <PayBalanceClient bankDetails={bankDetails} />
      <SiteFooter />
    </div>
  );
}
