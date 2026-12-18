import { NextResponse } from 'next/server'
import { getVerifiedUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

const MAX_DATA_URL_LENGTH = 150 * 1024 // ~110 KB decoded safety ceiling

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let avatarUrl: string | null = null
    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('application/json')) {
      const body = (await request.json()) as { avatarUrl?: string }
      if (typeof body.avatarUrl === 'string' && body.avatarUrl.startsWith('data:image/')) {
        if (body.avatarUrl.length > MAX_DATA_URL_LENGTH) {
          return NextResponse.json(
            { error: 'Compressed avatar is too large. Please try a smaller image.' },
            { status: 400 }
          )
        }
        avatarUrl = body.avatarUrl
      }
    } else {
      const formData = await request.formData()
      const file = formData.get('avatar')
      if (file instanceof File && ALLOWED_TYPES.has(file.type)) {
        const buffer = Buffer.from(await file.arrayBuffer())
        if (buffer.byteLength > 110 * 1024) {
          return NextResponse.json(
            { error: 'Image must be compressed below 110KB.' },
            { status: 400 }
          )
        }
        avatarUrl = `data:${file.type};base64,${buffer.toString('base64')}`
      }
    }

    if (!avatarUrl) {
      return NextResponse.json({ error: 'No valid image provided' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: updatedRows, error: dbError } = await supabase
      .from('profiles')
      .update({ avatar_url: avatarUrl })
      .eq('id', user.id)
      .select('id')

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 500 })
    }

    if (!updatedRows || updatedRows.length === 0) {
      const { error: insertErr } = await supabase
        .from('profiles')
        .insert({ id: user.id, avatar_url: avatarUrl })
      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 })
      }
    }

    // Keep base64 strings OUT of auth.user_metadata so JWT cookies stay tiny (<1KB) on Vercel!
    await supabase.auth.updateUser({
      data: { avatar_url: null },
    })

    return NextResponse.json({ avatarUrl })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save avatar'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = await createClient()
    await supabase.from('profiles').update({ avatar_url: null }).eq('id', user.id)
    await supabase.auth.updateUser({ data: { avatar_url: null } })

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to remove avatar'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
