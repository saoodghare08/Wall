import { NextResponse } from 'next/server'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { getVerifiedUser } from '@/lib/supabase/auth'

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
}

const MAX_FILE_SIZE = 3 * 1024 * 1024 // 3 MB

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('icon')
    const previousIcon = formData.get('previousIcon')

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No icon image provided' }, { status: 400 })
    }

    const ext = ALLOWED_TYPES[file.type]
    if (!ext) {
      return NextResponse.json(
        { error: 'Unsupported format. Use PNG, JPG, WEBP, SVG, GIF, or AVIF.' },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Icon must be under 3MB.' }, { status: 400 })
    }

    const iconsDir = path.join(process.cwd(), 'public', 'uploads', 'accounts')
    await mkdir(iconsDir, { recursive: true })

    // Clean up previous custom uploaded icon if it belonged to this user
    if (
      typeof previousIcon === 'string' &&
      previousIcon.startsWith(`/uploads/accounts/${user.id}-`)
    ) {
      const oldName = path.basename(previousIcon)
      await unlink(path.join(iconsDir, oldName)).catch(() => undefined)
    }

    const filename = `${user.id}-${Date.now()}.${ext}`
    const filePath = path.join(iconsDir, filename)
    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(filePath, buffer)

    return NextResponse.json({ iconUrl: `/uploads/accounts/${filename}` })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload icon'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
