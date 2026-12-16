import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from './server'
import {
  getCachedJwks,
  VERIFIED_USER_ID_HEADER,
  VERIFIED_USER_EMAIL_HEADER,
  VERIFIED_USER_META_HEADER,
} from './proxy'

export interface VerifiedUser {
  id: string
  email?: string
  role?: string
  userMetadata?: Record<string, unknown>
}

/**
 * Request-memoized JWT verification for Server Components & Route Handlers.
 * 1. If `proxy.ts` already cryptographically verified the JWT on this request, reads the
 *    proxy-sanitized header in 0ms (saving a second Auth round-trip during SSR).
 * 2. Otherwise (e.g. prefetch requests), verifies the JWT directly via `getClaims()`.
 */
export const getVerifiedUser = cache(async (): Promise<VerifiedUser | null> => {
  const reqHeaders = await headers()
  const proxyVerifiedUid = reqHeaders.get(VERIFIED_USER_ID_HEADER)

  if (proxyVerifiedUid) {
    let userMetadata: Record<string, unknown> | undefined
    const rawMeta = reqHeaders.get(VERIFIED_USER_META_HEADER)
    if (rawMeta) {
      try {
        userMetadata = JSON.parse(decodeURIComponent(rawMeta))
      } catch {
        userMetadata = undefined
      }
    }

    return {
      id: proxyVerifiedUid,
      email: reqHeaders.get(VERIFIED_USER_EMAIL_HEADER) || undefined,
      role: 'authenticated',
      userMetadata,
    }
  }

  const supabase = await createClient()
  const jwks = await getCachedJwks()

  const { data, error } = await supabase.auth.getClaims(
    undefined,
    jwks ? { jwks: jwks as never } : undefined
  )

  if (error || !data?.claims?.sub) {
    return null
  }

  const { claims } = data
  if (claims.role !== 'authenticated') {
    return null
  }

  return {
    id: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : undefined,
    role: typeof claims.role === 'string' ? claims.role : undefined,
    userMetadata:
      claims.user_metadata && typeof claims.user_metadata === 'object'
        ? (claims.user_metadata as Record<string, unknown>)
        : undefined,
  }
})

/**
 * Enforces JWT authentication in Server Components, redirecting unauthenticated requests to /login.
 */
export async function requireUser(): Promise<VerifiedUser> {
  const user = await getVerifiedUser()
  if (!user) {
    redirect('/login')
  }
  return user
}
