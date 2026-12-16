import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { formatCurrency } from '@/lib/utils'

function extractApiKey(request: Request, body?: Record<string, unknown>): string | null {
  const authHeader = request.headers.get('authorization')
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim()
    if (token) return token
  }

  const headerKey =
    request.headers.get('x-api-key') || request.headers.get('x-shortcut-key')
  if (headerKey?.trim()) {
    return headerKey.trim()
  }

  if (typeof body?.key === 'string' && body.key.trim()) {
    return body.key.trim()
  }

  const { searchParams } = new URL(request.url)
  const queryKey = searchParams.get('key')
  if (queryKey?.trim()) {
    return queryKey.trim()
  }

  return null
}

/**
 * Parses numeric amount even when Apple Pay / iOS Wallet Automation passes
 * formatted currency strings such as "AED 28.50", "$12.99", or "1,250.00 dirhams".
 */
function parseSmartAmount(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null
  }
  if (typeof raw !== 'string') return null

  const trimmed = raw.trim()
  if (!trimmed) return null

  // Match number with optional thousands separators and decimal fraction
  const cleaned = trimmed.replace(/[^0-9.,-]/g, '')
  if (!cleaned) return null

  // Handle European comma decimal (e.g. "28,50") vs US/UAE thousands comma ("1,250.50")
  let normalized = cleaned
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/,/g, '')
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',')
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = `${parts[0]}.${parts[1]}`
    } else {
      normalized = cleaned.replace(/,/g, '')
    }
  }

  const num = Math.abs(parseFloat(normalized))
  return Number.isFinite(num) && num > 0 ? num : null
}

export async function GET() {
  return NextResponse.json({
    endpoint: '/api/shortcuts/transaction',
    method: 'POST',
    auth: 'Authorization: Bearer wall_sk_<your_key> (or x-api-key header)',
    exampleBody: {
      amount: 28.5,
      type: 'expense',
      account: 'DIB',
      category: 'Food & Drink',
      note: 'Coffee via iPhone Shortcut',
    },
  })
}

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown> = {}
    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('application/json')) {
      body = (await request.json()) as Record<string, unknown>
    } else if (
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data')
    ) {
      const form = await request.formData()
      form.forEach((value, key) => {
        if (typeof value === 'string') body[key] = value
      })
    } else {
      const rawText = await request.text()
      if (rawText.trim()) {
        try {
          body = JSON.parse(rawText)
        } catch {
          return NextResponse.json(
            { error: 'Invalid JSON payload. Set Request Body to JSON in iPhone Shortcuts.' },
            { status: 400 }
          )
        }
      }
    }

    const apiKey = extractApiKey(request, body)
    if (!apiKey || !apiKey.startsWith('wall_sk_')) {
      return NextResponse.json(
        {
          error:
            'Missing or invalid Shortcut API key. Pass Authorization: Bearer wall_sk_... in headers.',
        },
        { status: 401 }
      )
    }

    const amount = parseSmartAmount(body.amount)
    if (!amount) {
      return NextResponse.json(
        {
          error:
            'Valid positive "amount" is required (e.g. 28.50 or "AED 28.50").',
        },
        { status: 400 }
      )
    }

    const type = typeof body.type === 'string' ? body.type.trim().toLowerCase() : 'expense'
    const account =
      typeof body.account === 'string'
        ? body.account
        : typeof body.card === 'string'
        ? body.card
        : null
    const category = typeof body.category === 'string' ? body.category : null
    const toAccount =
      typeof body.to_account === 'string'
        ? body.to_account
        : typeof body.toAccount === 'string'
        ? body.toAccount
        : null

    // Support `note` or `merchant` (handy for Apple Pay Wallet automations)
    const note =
      typeof body.note === 'string' && body.note.trim()
        ? body.note.trim()
        : typeof body.merchant === 'string' && body.merchant.trim()
        ? body.merchant.trim()
        : null

    let dateStr: string | null = null
    if (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(body.date.trim())) {
      dateStr = body.date.trim().slice(0, 10)
    }

    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex')

    const supabase = createSupabaseJsClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    )

    const { data, error } = await supabase.rpc('create_shortcut_transaction', {
      p_key_hash: keyHash,
      p_amount: amount,
      p_type: type,
      p_account: account,
      p_category: category,
      p_note: note,
      p_date: dateStr || new Date().toLocaleDateString('en-CA'),
      p_to_account: toAccount,
    })

    if (error) {
      const status = error.message.includes('Invalid or revoked') ? 401 : 400
      return NextResponse.json({ error: error.message }, { status })
    }

    const result = data as {
      id: string
      type: string
      amount: number
      currency: string
      account: string
      new_balance: number
      category?: string | null
      to_account?: string | null
      note?: string | null
      date: string
    }

    const formattedAmt = formatCurrency(result.amount, result.currency || 'AED')
    const formattedBal = formatCurrency(result.new_balance, result.currency || 'AED')
    const sign = result.type === 'expense' ? '-' : result.type === 'income' ? '+' : ''
    const labelPart =
      result.type === 'transfer'
        ? `→ ${result.to_account}`
        : result.category
        ? `(${result.category})`
        : ''
    const notePart = result.note ? ` • ${result.note}` : ''

    const message = `Logged ${sign}${formattedAmt} ${labelPart} on ${result.account}${notePart} • Balance: ${formattedBal}`

    return NextResponse.json(
      {
        success: true,
        message,
        transaction: result,
      },
      { status: 201 }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to post transaction'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
