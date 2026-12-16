import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { getVerifiedUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const user = await getVerifiedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('shortcut_keys')
    .select('id, label, key_prefix, last_used_at, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    // 42P01 / PGRST205 means public.shortcut_keys migration hasn't been applied in Supabase yet
    const isMissingTable =
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      error.message.includes('shortcut_keys')

    if (isMissingTable) {
      return NextResponse.json({ keys: [], needsMigration: true })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ keys: data || [], needsMigration: false })
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let label = 'iPhone Shortcut'
    try {
      const body = await request.json()
      if (typeof body?.label === 'string' && body.label.trim()) {
        label = body.label.trim().slice(0, 40)
      }
    } catch {
      // Optional JSON body
    }

    const rawSecret = crypto.randomBytes(24).toString('hex')
    const apiKey = `wall_sk_${rawSecret}`
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex')
    const keyPrefix = `${apiKey.slice(0, 14)}...${apiKey.slice(-4)}`

    const supabase = await createClient()
    const { data, error } = await supabase
      .from('shortcut_keys')
      .insert({
        user_id: user.id,
        label,
        key_hash: keyHash,
        key_prefix: keyPrefix,
      })
      .select('id, label, key_prefix, last_used_at, created_at')
      .single()

    if (error) {
      const isMissingTable =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        error.message.includes('shortcut_keys')
      if (isMissingTable) {
        return NextResponse.json(
          {
            error:
              'Shortcut keys table is not set up in Supabase yet. Tap "Copy Setup SQL" below and run it once in your Supabase SQL Editor.',
            needsMigration: true,
          },
          { status: 400 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      apiKey,
      keyRecord: data,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate Shortcut API key'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Key id is required' }, { status: 400 })
    }

    const supabase = await createClient()
    const { error } = await supabase
      .from('shortcut_keys')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to revoke Shortcut API key'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
