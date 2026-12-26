import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { createClient } from '@/app/lib/supabase/server';
import ReviewExperienceClient, {
  type ReviewCategory,
  type ReviewItem,
} from '@/components/ReviewExperienceClient';

const CATEGORIES: ReviewCategory[] = ['GRADUATION', 'EVENT', 'BIRTHDAY', 'PORTRAIT'];

function normalizeCategory(value: unknown): ReviewCategory {
  const upper = String(value ?? 'GRADUATION').toUpperCase();
  return CATEGORIES.includes(upper as ReviewCategory)
    ? (upper as ReviewCategory)
    : 'GRADUATION';
}

export const dynamic = 'force-dynamic';

export default async function ReviewsPage() {
  let reviews: ReviewItem[] = [];
  let average = 0;
  let count = 0;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('testimonials')
      .select('id, client_name, shoot_type, feedback, event_location, rating, is_featured')
      .eq('is_featured', true)
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      reviews = data.map((row) => ({
        id: String(row.id),
        reviewer_name: String(row.client_name ?? 'Verified Client'),
        category: normalizeCategory(row.shoot_type),
        rating: Number(row.rating ?? 5),
        venue_campus: row.event_location ?? null,
        comment: String(row.feedback ?? ''),
        status: row.is_featured ? 'approved' : 'pending',
      }));
      count = reviews.length;
      average = Number(
        (reviews.reduce((sum, row) => sum + Number(row.rating || 0), 0) / count).toFixed(2)
      );
    }
  } catch {
    reviews = [];
    average = 0;
    count = 0;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#141416] text-neutral-100">
      <SiteHeader />
      <ReviewExperienceClient
        initialReviews={reviews}
        initialAverage={average}
        initialCount={count}
      />
      <SiteFooter />
    </div>
  );
}
