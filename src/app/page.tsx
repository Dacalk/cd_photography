import LandingPage, {
  type LandingPhotoInput,
  type LandingReviewInput,
} from '../components/LandingPage';
import { createClient } from '@/app/lib/supabase/server';
import { resolveGalleryImageUrl } from '@/app/lib/gallery';
import { getPublicStudioConfig } from '@/lib/studio-public';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let reviews: LandingReviewInput[] = [];
  let photos: LandingPhotoInput[] = [];
  const packageCovers: Record<string, string> = {};
  const studioConfig = await getPublicStudioConfig();

  try {
    const supabase = await createClient();
    const [
      { data: testimonialRows },
      { data: galleryPhotoRows },
      { data: galleryCategoryRows },
    ] = await Promise.all([
      supabase
        .from('testimonials')
        .select('id, client_name, shoot_type, feedback, event_location, rating, is_featured')
        .eq('is_featured', true)
        .order('created_at', { ascending: false }),
      supabase
        .from('gallery_photos')
        .select('id, category_id, title, caption, image_url, storage_path, is_cover, created_at')
        .order('is_cover', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(60),
      supabase
        .from('gallery_categories')
        .select('id, name, slug'),
    ]);

    if (testimonialRows && testimonialRows.length > 0) {
      reviews = testimonialRows.map((row) => ({
        id: String(row.id),
        reviewer_name: String(row.client_name ?? 'Verified Client'),
        venue_campus: row.event_location ?? null,
        category: String(row.shoot_type ?? 'GRADUATION'),
        rating: Number(row.rating ?? 5),
        comment: String(row.feedback ?? ''),
        status: row.is_featured ? 'approved' : 'pending',
      }));
    }

    if (galleryPhotoRows && galleryPhotoRows.length > 0) {
      const categoryById = new Map<string, string>();
      for (const cat of galleryCategoryRows ?? []) {
        categoryById.set(String(cat.id), String(cat.name ?? cat.slug ?? ''));
      }

      const packageMatchers: { key: string; match: string }[] = [
        { key: 'Graduation', match: 'graduation' },
        { key: 'Event', match: 'event' },
        { key: 'Birthday', match: 'birthday' },
        { key: 'Portrait', match: 'portrait' },
      ];
      for (const { key, match } of packageMatchers) {
        const matchedCat = (galleryCategoryRows ?? []).find(
          (c) =>
            String(c.slug ?? '').toLowerCase().includes(match) ||
            String(c.name ?? '').toLowerCase().includes(match)
        );
        if (!matchedCat) continue;
        const coverRow =
          galleryPhotoRows.find(
            (p) => String(p.category_id) === String(matchedCat.id) && p.is_cover
          ) ??
          galleryPhotoRows.find(
            (p) => String(p.category_id) === String(matchedCat.id)
          );
        if (coverRow) {
          const resolved = resolveGalleryImageUrl(
            supabase,
            coverRow.image_url,
            coverRow.storage_path
          );
          if (resolved) {
            packageCovers[key] = resolved;
          }
        }
      }

      photos = galleryPhotoRows
        .map((row): LandingPhotoInput | null => {
          const src = resolveGalleryImageUrl(
            supabase,
            row.image_url,
            row.storage_path
          );
          if (!src) return null;
          return {
            id: String(row.id),
            src,
            title: String(row.title ?? '').trim() || 'Studio Frame',
            caption: row.caption ? String(row.caption).trim() : null,
            category: categoryById.get(String(row.category_id)) ?? 'Portraits',
          };
        })
        .filter((item): item is LandingPhotoInput => item !== null)
        .slice(0, 18);
    }
  } catch {
    reviews = [];
    photos = [];
  }

  return (
    <LandingPage
      reviews={reviews}
      photos={photos}
      packageCovers={packageCovers}
      studioConfig={studioConfig}
    />
  );
}
