import { NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase/server'
import { createAdminClient } from '@/app/lib/supabase/admin'
import { ADMIN_SECTIONS, isOwnerUser } from '@/lib/admin-rbac'

export const dynamic = 'force-dynamic'

async function requireOwnerUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    }
  }
  if (!isOwnerUser(user)) {
    return {
      user: null,
      error: NextResponse.json(
        { error: 'Forbidden: only the studio owner can manage team members.' },
        { status: 403 }
      ),
    }
  }
  return { user, error: null }
}

export async function GET() {
  const { user, error: authError } = await requireOwnerUser()
  if (authError || !user) return authError

  try {
    const admin = createAdminClient()
    const { data, error } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 50,
    })
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const members = (data.users ?? []).map((u) => {
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>
      const ownerFlag = isOwnerUser(u)
      const rawSections = ownerFlag
        ? [...ADMIN_SECTIONS]
        : Array.isArray(meta.allowed_sections)
          ? meta.allowed_sections.map((s) => String(s))
          : []
      return {
        id: u.id,
        email: u.email ?? '',
        fullName:
          typeof meta.full_name === 'string' && meta.full_name.trim()
            ? meta.full_name
            : u.email?.split('@')[0] || 'Team Member',
        role: ownerFlag
          ? 'owner'
          : typeof meta.role === 'string'
            ? meta.role
            : 'manager',
        isOwner: ownerFlag,
        allowedSections: rawSections,
        createdAt: u.created_at,
        isCurrentUser: u.id === user.id,
      }
    })

    return NextResponse.json({ members })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to load team members.',
      },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  const { user, error: authError } = await requireOwnerUser()
  if (authError || !user) return authError

  try {
    const body = (await req.json()) as {
      email?: string
      fullName?: string
      password?: string
      allowedSections?: string[]
    }
    const email = String(body.email ?? '').trim().toLowerCase()
    const fullName = String(body.fullName ?? '').trim()
    const providedPassword = String(body.password ?? '').trim()
    const allowedSections = Array.isArray(body.allowedSections)
      ? body.allowedSections.filter((s) =>
          (ADMIN_SECTIONS as readonly string[]).includes(s)
        )
      : []

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      )
    }
    if (providedPassword && providedPassword.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      )
    }
    if (allowedSections.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one section for this member.' },
        { status: 400 }
      )
    }

    const password =
      providedPassword ||
      `CDP-${Math.random().toString(36).slice(2, 8)}${Math.floor(10 + Math.random() * 90)}`

    const admin = createAdminClient()
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName || email.split('@')[0],
        role: 'manager',
        is_owner: false,
        allowed_sections: allowedSections,
      },
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({
      ok: true,
      credentials: { email, password },
      member: {
        id: data.user?.id,
        email: data.user?.email ?? email,
        fullName: fullName || email.split('@')[0],
        role: 'manager',
        isOwner: false,
        allowedSections,
      },
    })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to create team member.',
      },
      { status: 500 }
    )
  }
}

export async function PATCH(req: Request) {
  const { user, error: authError } = await requireOwnerUser()
  if (authError || !user) return authError

  try {
    const body = (await req.json()) as {
      id?: string
      allowedSections?: string[]
    }
    const id = String(body.id ?? '').trim()
    if (!id) {
      return NextResponse.json({ error: 'Missing member id.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: targetData, error: targetErr } =
      await admin.auth.admin.getUserById(id)
    if (targetErr || !targetData?.user) {
      return NextResponse.json({ error: 'Member not found.' }, { status: 404 })
    }
    if (isOwnerUser(targetData.user)) {
      return NextResponse.json(
        { error: 'Forbidden: cannot modify the owner account.' },
        { status: 403 }
      )
    }

    const allowedSections = Array.isArray(body.allowedSections)
      ? body.allowedSections.filter((s) =>
          (ADMIN_SECTIONS as readonly string[]).includes(s)
        )
      : []

    if (allowedSections.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one section for this member.' },
        { status: 400 }
      )
    }

    const { error } = await admin.auth.admin.updateUserById(id, {
      user_metadata: {
        ...(targetData.user.user_metadata ?? {}),
        role: 'manager',
        is_owner: false,
        allowed_sections: allowedSections,
      },
    })
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ ok: true, allowedSections })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to update team member.',
      },
      { status: 500 }
    )
  }
}

export async function DELETE(req: Request) {
  const { user, error: authError } = await requireOwnerUser()
  if (authError || !user) return authError

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Missing member id.' }, { status: 400 })
    }
    if (id === user.id) {
      return NextResponse.json(
        { error: 'You cannot delete your own active admin account.' },
        { status: 400 }
      )
    }

    const admin = createAdminClient()
    const { data: targetData, error: targetErr } =
      await admin.auth.admin.getUserById(id)
    if (targetErr || !targetData?.user) {
      return NextResponse.json({ error: 'Member not found.' }, { status: 404 })
    }
    if (isOwnerUser(targetData.user)) {
      return NextResponse.json(
        { error: 'Forbidden: cannot delete the owner account.' },
        { status: 403 }
      )
    }

    const { error } = await admin.auth.admin.deleteUser(id)
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to remove team member.',
      },
      { status: 500 }
    )
  }
}
