'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setNotice(null)

    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const fullName = formData.get('fullName') as string

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setNotice('Check your email for a confirmation link!')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSignup} className="flex flex-col gap-4">
      <div className="wall-card p-5 bg-card flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="signup-name"
            className="text-[13px] leading-[18px] font-semibold text-foreground"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="Saood Ghare"
            onFocus={(e) =>
              e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            }
            className="w-full h-11 px-3.5 rounded-xl bg-surface-raised border border-border-strong text-[15px] leading-[21px] text-foreground placeholder:text-secondary/75 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary transition-all"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="signup-email"
            className="text-[13px] leading-[18px] font-semibold text-foreground"
          >
            Email
          </label>
          <input
            id="signup-email"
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

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="signup-password"
            className="text-[13px] leading-[18px] font-semibold text-foreground"
          >
            Password
          </label>
          <div className="relative flex items-center">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 6 characters"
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

      {notice && (
        <p role="status" className="text-success text-[13px] leading-[18px] font-medium text-center px-2">
          {notice}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full h-12 rounded-2xl wall-btn-primary wall-focus text-[15px] leading-[21px] font-semibold cursor-pointer shadow-sm"
      >
        {loading ? 'Creating Account...' : 'Sign Up'}
      </button>

      <div className="flex items-center justify-center">
        <p className="text-[13px] leading-[18px] text-secondary flex items-center gap-1">
          <span>Already have an account?</span>
          <Link
            href="/login"
            className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center text-primary-text font-semibold hover:bg-primary-soft wall-focus transition-colors"
          >
            Log In
          </Link>
        </p>
      </div>
    </form>
  )
}
