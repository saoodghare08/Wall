'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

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

  return (
    <form onSubmit={handleLogin} className="space-y-4">
      <div className="ios-card overflow-hidden">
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
        {loading ? 'Logging in...' : 'Log In'}
      </button>

      <p className="text-center text-sm text-secondary">
        Don't have an account?{' '}
        <Link href="/signup" className="text-primary font-medium">
          Sign Up
        </Link>
      </p>
    </form>
  )
}
