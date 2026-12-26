import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/app/lib/supabase/server';
import { createAdminClient } from '@/app/lib/supabase/admin';

const CATEGORIES = ['GRADUATION', 'EVENT', 'BIRTHDAY', 'PORTRAIT'] as const;
type ReviewCategory = (typeof CATEGORIES)[number];

export interface PublicReview {
  id: string;
  reviewer_name: string;
  venue_campus?: string | null;
  category: ReviewCategory;
  rating: number;
  comment: string;
  status: 'approved' | 'pending';
  created_at?: string;
}

function normalizeCategory(value: unknown): ReviewCategory {
  const upper = String(value ?? 'GRADUATION').trim().toUpperCase();
  return CATEGORIES.includes(upper as ReviewCategory) ? (upper as ReviewCategory) : 'GRADUATION';
}

interface TestimonialRow {
  id: string;
  client_name: string;
  shoot_type: string;
  feedback: string;
  event_location?: string | null;
  rating: number;
  is_featured: boolean;
  created_at?: string;
}

function mapTestimonial(row: TestimonialRow): PublicReview {
  return {
    id: String(row.id),
    reviewer_name: row.client_name,
    venue_campus: row.event_location ?? null,
    category: normalizeCategory(row.shoot_type),
    rating: Number(row.rating || 5),
    comment: row.feedback,
    status: row.is_featured ? 'approved' : 'pending',
    created_at: row.created_at,
  };
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('testimonials')
      .select('id, client_name, shoot_type, feedback, event_location, rating, is_featured, created_at')
      .eq('is_featured', true)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = ((data ?? []) as TestimonialRow[]).map(mapTestimonial);
    const count = rows.length;
    const average =
      count > 0
        ? Number((rows.reduce((acc, row) => acc + Number(row.rating || 0), 0) / count).toFixed(2))
        : 0;

    return NextResponse.json({
      reviews: rows,
      average,
      count,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load reviews.' },
      { status: 500 }
    );
  }
}

interface ReviewPayload {
  reviewer_name?: string;
  venue_campus?: string | null;
  category?: string;
  rating?: number;
  comment?: string;
}

export async function POST(req: Request) {
  let body: ReviewPayload;
  try {
    body = (await req.json()) as ReviewPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const reviewerName = String(body.reviewer_name ?? '').trim();
  const venueCampus = String(body.venue_campus ?? '').trim() || null;
  const rawCategory = String(body.category ?? 'GRADUATION').trim().toUpperCase();
  const rating = Number(body.rating);
  const comment = String(body.comment ?? '').trim();

  if (!reviewerName) {
    return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
  }

  if (!CATEGORIES.includes(rawCategory as ReviewCategory)) {
    return NextResponse.json(
      { error: 'Category must be one of GRADUATION, EVENT, BIRTHDAY, or PORTRAIT.' },
      { status: 400 }
    );
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json(
      { error: 'Rating must be an integer between 1 and 5.' },
      { status: 400 }
    );
  }

  if (comment.length < 10) {
    return NextResponse.json(
      { error: 'Please write at least 10 characters in your review.' },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('testimonials')
      .insert({
        client_name: reviewerName,
        shoot_type: rawCategory as ReviewCategory,
        feedback: comment,
        event_location: venueCampus,
        rating,
        is_featured: false,
      })
      .select('id, client_name, shoot_type, feedback, event_location, rating, is_featured, created_at')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Failed to save review.' },
        { status: 500 }
      );
    }

    revalidatePath('/admin/feedbacks');

    return NextResponse.json(mapTestimonial(data as TestimonialRow), { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit review.' },
      { status: 500 }
    );
  }
}
