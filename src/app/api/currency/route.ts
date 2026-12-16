import { NextResponse } from 'next/server'
import { getVerifiedUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { getLiveRatesPerAED } from '@/lib/currency'
import { resolveEffectiveRates, type CurrencyPreferences } from '@/lib/currency-rates'

export async function GET(request: Request) {
  const user = await getVerifiedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const refresh = searchParams.get('refresh') === '1'

  const live = await getLiveRatesPerAED(refresh)
  const prefs = (user.userMetadata?.currency_preferences || null) as Partial<CurrencyPreferences> | null
  const effective = resolveEffectiveRates(live.ratesPerAED, prefs)

  return NextResponse.json({
    liveRatesPerAED: live.ratesPerAED,
    effectiveRatesPerAED: effective.ratesPerAED,
    mode: effective.mode,
    fetchedAt: live.fetchedAt,
    isLive: live.isLive,
  })
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await request.json()) as Partial<CurrencyPreferences>
    const mode = body.mode === 'manual' ? 'manual' : 'live'
    const aedToInr = Number(body.aedToInr)
    const usdToAed = Number(body.usdToAed)

    if (mode === 'manual' && (!Number.isFinite(aedToInr) || aedToInr <= 0 || !Number.isFinite(usdToAed) || usdToAed <= 0)) {
      return NextResponse.json(
        { error: 'Manual exchange rates must be positive numbers.' },
        { status: 400 }
      )
    }

    const nextPrefs: CurrencyPreferences = {
      mode,
      aedToInr: Number.isFinite(aedToInr) && aedToInr > 0 ? aedToInr : 23.15,
      usdToAed: Number.isFinite(usdToAed) && usdToAed > 0 ? usdToAed : 3.6725,
    }

    const supabase = await createClient()
    const { error } = await supabase.auth.updateUser({
      data: {
        currency_preferences: nextPrefs,
      },
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const live = await getLiveRatesPerAED(false)
    const effective = resolveEffectiveRates(live.ratesPerAED, nextPrefs)

    return NextResponse.json({
      success: true,
      preferences: nextPrefs,
      effectiveRatesPerAED: effective.ratesPerAED,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update currency preferences'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
