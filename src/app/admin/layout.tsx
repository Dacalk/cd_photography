import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/server'
import { getAllowedSections, isOwnerUser } from '@/lib/admin-rbac'
import AdminShell from './AdminShell'

export const dynamic = 'force-dynamic'

async function signOut() {
  'use server'
  const serverSupabase = await createClient()
  await serverSupabase.auth.signOut()
  redirect('/login')
}

export default async function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <AdminShell
      userEmail={user.email ?? ''}
      isOwner={isOwnerUser(user)}
      allowedSections={getAllowedSections(user)}
      signOutAction={signOut}
    >
      {children}
    </AdminShell>
  )
}
