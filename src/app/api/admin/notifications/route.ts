import { NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export interface AdminNotificationItem {
  id: string
  type: 'booking' | 'review'
  title: string
  subtitle: string
  href: string
  createdAt: string
}

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const admin = createAdminClient()
    const [{ data: bookings }, { data: reviews }] = await Promise.all([
      admin
        .from('bookings')
        .select('id, client_name, session_type, status, created_at')
        .order('created_at', { ascending: false })
        .limit(5),
      admin
        .from('testimonials')
        .select('id, client_name, shoot_type, rating, is_featured, created_at')
        .order('created_at', { ascending: false })
        .limit(5),
    ])

    const items: AdminNotificationItem[] = [
      ...(bookings ?? []).map((b) => ({
        id: `booking-${b.id}`,
        type: 'booking' as const,
        title: `New booking: ${b.client_name || 'Client'}`,
        subtitle: `${b.session_type || 'Session'} • ${b.status || 'pending'}`,
        href: `/admin/bookings/${b.id}`,
        createdAt: String(b.created_at ?? new Date().toISOString()),
      })),
      ...(reviews ?? []).map((r) => ({
        id: `review-${r.id}`,
        type: 'review' as const,
        title: `Feedback from ${r.client_name || 'Client'}`,
        subtitle: `${r.shoot_type || 'Session'} • ${r.rating ?? 5}★${r.is_featured ? ' • Featured' : ''}`,
        href: '/admin/feedbacks',
        createdAt: String(r.created_at ?? new Date().toISOString()),
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 8)

    return NextResponse.json({ items })
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load notifications.'
    return NextResponse.json({ error: message, items: [] }, { status: 500 })
  }
}
