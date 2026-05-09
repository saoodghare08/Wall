'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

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
      // Supabase sends a confirmation email by default
      setError('Check your email for a confirmation link!')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSignup} className="space-y-4">
      <div className="ios-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <input
            name="fullName"
            type="text"
            placeholder="Full Name"
            className="w-full outline-none bg-transparent"
            required
          />
        </div>
        <div className="px-4 py-3 border-b border-border">
          <input
            name="email"
            type="email"
            placeholder="Email"
            className="w-full outline-none bg-transparent"
            required
          />
        </div>
        <div className="px-4 py-3">
          <input
            name="password"
            type="password"
            placeholder="Password"
            className="w-full outline-none bg-transparent"
            required
          />
        </div>
      </div>

      {error && <p className="text-danger text-sm text-center">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 bg-primary text-white font-semibold rounded-xl active:opacity-70 transition-opacity disabled:opacity-50"
      >
        {loading ? 'Creating Account...' : 'Sign Up'}
      </button>

      <p className="text-center text-sm text-secondary">
        Already have an account?{' '}
        <Link href="/login" className="text-primary font-medium">
          Log In
        </Link>
      </p>
    </form>
  )
}
