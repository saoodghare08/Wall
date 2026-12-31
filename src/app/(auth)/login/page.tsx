'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const emailRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(false)
  const [resetSending, setResetSending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resetNotice, setResetNotice] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResetNotice(null)

    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string
    const password = formData.get('password') as string

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      router.push('/dashboard')
      router.refresh()
    }
  }

  const handleForgotPassword = async () => {
    setError(null)
    setResetNotice(null)
    const email = emailRef.current?.value?.trim() || ''
    if (!email) {
      setError('Enter your email address above first, then tap Forgot password.')
      emailRef.current?.focus()
      return
    }
    setResetSending(true)
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email)
    setResetSending(false)
    if (resetErr) {
      setError(resetErr.message)
    } else {
      setResetNotice('Password reset link sent — check your inbox.')
    }
  }

  return (
    <form onSubmit={handleLogin} className="flex flex-col gap-4">
      <div className="wall-card p-5 bg-card flex flex-col gap-4">
        {/* Email Field with Persistent Label */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="text-[13px] leading-[18px] font-semibold text-foreground"
          >
            Email
          </label>
          <input
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            onFocus={(e) =>
              e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            }
            className="w-full h-11 px-3.5 rounded-xl bg-surface-raised border border-border-strong text-[15px] leading-[21px] text-foreground placeholder:text-secondary/75 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary transition-all"
            required
          />
        </div>

        {/* Password Field with Persistent Label, Forgot Password, and Show/Hide Eye Toggle */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="text-[13px] leading-[18px] font-semibold text-foreground"
            >
              Password
            </label>
            <button
              type="button"
              disabled={resetSending}
              onClick={handleForgotPassword}
              className="min-h-[32px] px-1.5 -mr-1.5 rounded-lg text-[12px] leading-[16px] font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
            >
              {resetSending ? 'Sending...' : 'Forgot password?'}
            </button>
          </div>

          <div className="relative flex items-center">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              onFocus={(e) =>
                e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
              }
              className="w-full h-11 pl-3.5 pr-12 rounded-xl bg-surface-raised border border-border-strong text-[15px] leading-[21px] text-foreground placeholder:text-secondary/75 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary transition-all"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-0.5 w-11 h-11 rounded-xl flex items-center justify-center text-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-danger text-[13px] leading-[18px] font-medium text-center px-2">
          {error}
        </p>
      )}

      {resetNotice && (
        <p role="status" className="text-success text-[13px] leading-[18px] font-medium text-center px-2">
          {resetNotice}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full h-12 rounded-2xl wall-btn-primary wall-focus text-[15px] leading-[21px] font-semibold cursor-pointer shadow-sm"
      >
        {loading ? 'Logging in...' : 'Log In'}
      </button>

      <div className="flex items-center justify-center">
        <p className="text-[13px] leading-[18px] text-secondary flex items-center gap-1">
          <span>Don&apos;t have an account?</span>
          <Link
            href="/signup"
            className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center text-primary-text font-semibold hover:bg-primary-soft wall-focus transition-colors"
          >
            Sign Up
          </Link>
        </p>
      </div>
    </form>
  )
}
