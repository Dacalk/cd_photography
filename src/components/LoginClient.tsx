'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { createClient } from '@/app/lib/supabase/client'
import BrandLogo from '@/app/components/BrandLogo'

interface LoginSlide {
  url: string
  alt: string
  title?: string | null
  caption?: string | null
}

interface LoginClientProps {
  slides?: LoginSlide[]
  coverImageUrl?: string | null
  coverAlt?: string
}

export default function LoginClient({
  slides = [],
  coverImageUrl,
  coverAlt = 'Charitha Dissanayaka Photography',
}: LoginClientProps) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const resolvedSlides: LoginSlide[] =
    slides.length > 0
      ? slides
      : coverImageUrl
        ? [{ url: coverImageUrl, alt: coverAlt, title: null, caption: null }]
        : []

  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (resolvedSlides.length <= 1) return
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % resolvedSlides.length)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [resolvedSlides.length])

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
    <div className="min-h-screen lg:h-screen w-full bg-[#F5F3EE] text-[#141416] dark:bg-[#141416] dark:text-neutral-100 flex flex-col lg:flex-row relative overflow-hidden transition-colors">
      {/* Left Editorial Photography Showcase (~55% desktop, hidden on mobile, always dark-scrimmed) */}
      <aside className="always-dark hidden lg:flex lg:w-[55%] lg:h-full relative overflow-hidden select-none bg-[#111113]">
        {resolvedSlides.length > 0 ? (
          resolvedSlides.map((slide, idx) => (
            <img
              key={`${slide.url}-${idx}`}
              src={slide.url}
              alt={slide.alt}
              className={`login-ken-burns absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ease-in-out ${
                idx === activeIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          ))
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(212,175,55,0.18),transparent_55%),linear-gradient(145deg,#1a1a1f_0%,#111113_60%,#0c0c0e_100%)]"
          />
        )}

        {/* Graceful dark gradient overlays */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#141416]/95 via-[#141416]/35 to-[#141416]/55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#141416]/30 via-transparent to-[#141416]/85"
        />

        {/* Subtle champagne-gold hairline divider on the right edge */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[#D4AF37]/35 to-transparent"
        />

        {/* Editorial Content */}
        <div className="relative z-10 flex flex-col justify-between w-full p-12 xl:p-16">
          <div className="inline-flex items-center gap-2.5 self-start rounded-full border border-white/15 bg-black/35 px-4 py-1.5 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#EAE6DF]">
              Studio Portal · Sri Lanka
            </span>
          </div>

          <div className="max-w-lg">
            <div className="mb-4 h-px w-10 bg-[#D4AF37]/80" />
            <p className="font-display text-3xl xl:text-4xl font-semibold leading-[1.18] tracking-tight text-white">
              Crafted in Light.
              <br />
              <span className="text-[#EAE6DF]/90">Managed with Precision.</span>
            </p>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.24em] text-[#D4AF37]/90">
              Charitha Dissanayaka Photography · Est. 2023
            </p>
          </div>
        </div>
      </aside>

      {/* Right Authentication Panel (~45% desktop, full width mobile, theme-aware) */}
      <main className="flex-1 lg:w-[45%] flex flex-col justify-between min-h-screen lg:min-h-0 lg:h-full px-6 py-8 sm:px-10 lg:px-14 xl:px-20 relative overflow-hidden lg:overflow-y-auto bg-[#F5F3EE] dark:bg-[#141416] transition-colors">
        {/* Subtle low-opacity radial champagne-gold ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(212,175,55,0.08),_transparent_62%)] dark:bg-[radial-gradient(ellipse_at_center,_rgba(212,175,55,0.09),_transparent_62%)]"
        />

        {/* Top spacer for vertical centering balance */}
        <div className="hidden sm:block h-4" />

        {/* Centered Form Card / Container */}
        <div className="relative z-10 w-full max-w-[400px] mx-auto my-auto py-8">
          <div className="mb-9 flex flex-col items-start">
            <Link
              href="/"
              aria-label="Charitha Dissanayaka Photography"
              className="inline-flex items-center hover:opacity-90 transition-opacity"
            >
              <BrandLogo size="lg" />
            </Link>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.28em] text-[#B08D1E] dark:text-[#D4AF37]">
              Studio Admin Portal
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.07] bg-white/90 dark:bg-[#18181B]/70 p-7 sm:p-8 backdrop-blur-md shadow-xl shadow-black/5 dark:shadow-2xl dark:shadow-black/40 lg:border-0 lg:bg-transparent lg:dark:bg-transparent lg:p-0 lg:backdrop-blur-none lg:shadow-none">
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              Welcome back
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-neutral-400">
              Sign in to manage bookings, quotations, and your portfolio.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-6 rounded-xl border border-red-500/30 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-200 backdrop-blur-sm"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="block font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-600 dark:text-neutral-400 mb-2"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 dark:text-neutral-500"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@cdphotography.lk"
                    className="login-input w-full rounded-xl border border-zinc-300 dark:border-white/[0.08] bg-white dark:bg-[#1B1B1F] pl-10 pr-4 py-3 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-neutral-500 focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-600 dark:text-neutral-400 mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 dark:text-neutral-500"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="login-input w-full rounded-xl border border-zinc-300 dark:border-white/[0.08] bg-white dark:bg-[#1B1B1F] pl-10 pr-11 py-3 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-neutral-500 focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 dark:text-neutral-400 hover:text-[#B08D1E] dark:hover:text-[#D4AF37] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="group relative mt-2 w-full overflow-hidden rounded-xl bg-[#D4AF37] px-4 py-3.5 text-xs font-bold uppercase tracking-[0.22em] text-[#141416] shadow-lg shadow-[#D4AF37]/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#e1be4d] hover:shadow-xl hover:shadow-[#D4AF37]/25 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:ring-offset-2 focus:ring-offset-[#F5F3EE] dark:focus:ring-offset-[#141416] disabled:translate-y-0 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
              >
                <span className="relative z-10 inline-flex items-center justify-center gap-2">
                  {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isLoading ? 'Signing in...' : 'Sign in'}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Footer pinned cleanly */}
        <footer className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-zinc-200 dark:border-white/[0.06] w-full max-w-[400px] mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-600 dark:text-neutral-400 hover:text-[#B08D1E] dark:hover:text-[#D4AF37] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Back to Portfolio
          </Link>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500 dark:text-neutral-500">
            <Lock className="h-3 w-3 text-[#B08D1E] dark:text-[#D4AF37]/75" strokeWidth={1.75} />
            Protected Access · Role-Based Security
          </span>
        </footer>
      </main>
    </div>
  )
}
