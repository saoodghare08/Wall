import { NextResponse } from 'next/server'
import { mkdir, readdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { getVerifiedUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

async function removeExistingAvatars(avatarsDir: string, userId: string) {
  try {
    const files = await readdir(avatarsDir)
    await Promise.all(
      files
        .filter((file) => file.startsWith(`${userId}-`) || file.startsWith(`${userId}.`))
        .map((file) => unlink(path.join(avatarsDir, file)).catch(() => undefined))
    )
  } catch {
    // Directory might not exist yet
  }
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('avatar')

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 })
    }

    const ext = ALLOWED_TYPES[file.type]
    if (!ext) {
      return NextResponse.json(
        { error: 'Unsupported format. Please upload JPG, PNG, WEBP, GIF, or AVIF.' },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Image must be smaller than 5MB.' }, { status: 400 })
    }

    const avatarsDir = path.join(process.cwd(), 'public', 'uploads', 'avatars')
    await mkdir(avatarsDir, { recursive: true })
    await removeExistingAvatars(avatarsDir, user.id)

    const filename = `${user.id}-${Date.now()}.${ext}`
    const filePath = path.join(avatarsDir, filename)
    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(filePath, buffer)

    const avatarUrl = `/uploads/avatars/${filename}`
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
      await supabase.from('profiles').insert({ id: user.id, avatar_url: avatarUrl })
    }

    await supabase.auth.updateUser({
      data: { avatar_url: avatarUrl },
    })

    return NextResponse.json({ avatarUrl })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload avatar'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const avatarsDir = path.join(process.cwd(), 'public', 'uploads', 'avatars')
    await removeExistingAvatars(avatarsDir, user.id)

    const supabase = await createClient()
    await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', user.id)

    await supabase.auth.updateUser({
      data: { avatar_url: null },
    })

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to remove avatar'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
