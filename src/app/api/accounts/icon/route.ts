import { NextResponse } from 'next/server'
import { getVerifiedUser } from '@/lib/supabase/auth'

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
])

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('icon')

    if (!(file instanceof File) || !ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: 'Unsupported icon format' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    if (buffer.byteLength > 100 * 1024) {
      return NextResponse.json({ error: 'Icon must be under 100KB' }, { status: 400 })
    }

    const iconUrl = `data:${file.type};base64,${buffer.toString('base64')}`
    return NextResponse.json({ iconUrl })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to process icon'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
