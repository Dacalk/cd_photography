import PayBalanceClient from '@/components/PayBalanceClient';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';

export const dynamic = 'force-dynamic';

export default function PayBalancePage() {
    return (
        <div className="min-h-screen bg-[#141417] text-white">
            <SiteHeader />
            <PayBalanceClient />
            <SiteFooter />
        </div>
    );
}
