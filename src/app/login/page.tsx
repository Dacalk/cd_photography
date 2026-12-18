'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/app/lib/supabase/client'
import BrandLogo from '../components/BrandLogo'
import ThemeToggle from '../components/ThemeToggle'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      const supabase = createClient()
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (signInError) {
        setError(signInError.message || 'Invalid email or password.')
        return
      }

      router.push('/admin')
      router.refresh()
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-neutral-950 text-stone-900 dark:text-neutral-100 flex flex-col justify-center items-center px-6 py-12 relative overflow-hidden transition-colors">
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(251,191,36,0.08),_transparent_55%)]"
      />

      <div className="w-full max-w-md relative z-10">
        <div className="mb-8 text-center">
          <Link
            href="/"
            aria-label="Charitha Dissanayaka Photography"
            className="inline-flex items-center justify-center hover:opacity-90 transition-opacity"
          >
            <BrandLogo size="lg" />
          </Link>
          <p className="mt-3 text-sm text-stone-600 dark:text-neutral-400">
            Studio Admin Sign In
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 backdrop-blur-sm p-8 shadow-2xl shadow-black/10 dark:shadow-black/40">
          <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-neutral-100">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-stone-600 dark:text-neutral-400">
            Enter your studio credentials to access the command center.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-stone-700 dark:text-neutral-300 mb-2"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@cdphotography.lk"
                className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-4 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:border-amber-500 dark:focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-stone-700 dark:text-neutral-300 mb-2"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-stone-300 dark:border-neutral-800 bg-stone-50 dark:bg-neutral-950/80 px-4 py-2.5 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:border-amber-500 dark:focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-neutral-900 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-neutral-500">
          <Link
            href="/"
            className="text-neutral-400 hover:text-amber-400 transition-colors"
          >
            &larr; Back to portfolio
          </Link>
        </p>
      </div>
    </div>
  )
}
