import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Module-level JWKS cache — caches BOTH asymmetric key sets AND empty { keys: [] }
// responses (when project uses symmetric HS256), preventing repeated /.well-known/jwks.json probes.
const JWKS_TTL_MS = 10 * 60 * 1000 // 10 minutes
let cachedJwks: { keys: JsonWebKey[] } | null = null
let jwksFetched = false
let jwksFetchedAt = 0
let jwksFetchPromise: Promise<{ keys: JsonWebKey[] } | null> | null = null

export async function getCachedJwks(): Promise<{ keys: JsonWebKey[] } | null> {
  const now = Date.now()
  if (jwksFetched && now - jwksFetchedAt < JWKS_TTL_MS) {
    return cachedJwks
  }

  if (jwksFetchPromise) {
    return jwksFetchPromise
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !supabaseKey) return null

  jwksFetchPromise = fetch(`${supabaseUrl}/auth/v1/.well-known/jwks.json`, {
    headers: { apikey: supabaseKey },
    next: { revalidate: 600 },
  })
    .then(async (res) => {
      jwksFetched = true
      jwksFetchedAt = Date.now()
      if (!res.ok) {
        cachedJwks = null
        return null
      }
      const data = await res.json()
      cachedJwks =
        Array.isArray(data?.keys) && data.keys.length > 0 ? data : null
      return cachedJwks
    })
    .catch(() => {
      jwksFetched = true
      jwksFetchedAt = Date.now()
      cachedJwks = null
      return null
    })
    .finally(() => {
      jwksFetchPromise = null
    })

  return jwksFetchPromise
}

export const VERIFIED_USER_ID_HEADER = 'x-wall-verified-uid'
export const VERIFIED_USER_EMAIL_HEADER = 'x-wall-verified-email'
export const VERIFIED_USER_META_HEADER = 'x-wall-verified-meta'

const PUBLIC_PATHS = ['/login', '/signup', '/auth', '/api/shortcuts/transaction']

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl
  const publicRoute = isPublicPath(pathname)

  // Always strip any incoming client-spoofed internal auth headers at the proxy boundary
  const requestHeaders = new Headers(request.headers)
  requestHeaders.delete(VERIFIED_USER_ID_HEADER)
  requestHeaders.delete(VERIFIED_USER_EMAIL_HEADER)
  requestHeaders.delete(VERIFIED_USER_META_HEADER)

  // Fast-path: if there are no Supabase auth cookies at all, skip client setup & network calls
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith('sb-'))
  if (!hasAuthCookie) {
    if (!publicRoute) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  // Edge redirect '/' straight to '/dashboard' without an extra Server Component render pass
  if (pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  // Fast-path for background <Link prefetch> requests: avoid redundant Auth server calls during prefetch
  const isPrefetch =
    request.headers.get('purpose') === 'prefetch' ||
    request.headers.get('next-router-prefetch') !== null
  if (isPrefetch && !publicRoute) {
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  let pendingCookies: { name: string; value: string; options?: Record<string, unknown> }[] = []

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          pendingCookies = cookiesToSet as typeof pendingCookies
        },
      },
    }
  )

  const jwks = await getCachedJwks()
  const { data, error } = await supabase.auth.getClaims(
    undefined,
    jwks ? { jwks: jwks as never } : undefined
  )

  const claims = !error ? data?.claims : null
  const isAuthenticated = Boolean(claims?.sub && claims?.role === 'authenticated')

  if (!isAuthenticated && !publicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (isAuthenticated && (pathname === '/login' || pathname === '/signup')) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  // Forward verified claims to Server Components on this request so RSCs don't repeat a 2nd Auth verification
  if (isAuthenticated && claims?.sub) {
    requestHeaders.set(VERIFIED_USER_ID_HEADER, claims.sub)
    if (typeof claims.email === 'string') {
      requestHeaders.set(VERIFIED_USER_EMAIL_HEADER, claims.email)
    }
    if (claims.user_metadata && typeof claims.user_metadata === 'object') {
      try {
        requestHeaders.set(
          VERIFIED_USER_META_HEADER,
          encodeURIComponent(JSON.stringify(claims.user_metadata))
        )
      } catch {
        // Ignore serialization failure
      }
    }
  }

  const supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  })

  pendingCookies.forEach(({ name, value, options }) =>
    supabaseResponse.cookies.set(name, value, options)
  )

  return supabaseResponse
}
