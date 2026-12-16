import {
  FALLBACK_RATES_PER_AED,
  resolveEffectiveRates,
  getCrossRate,
  convertAmount,
  type CurrencyPreferences,
  type RatesPerAED,
} from './currency-rates'

const SIX_HOURS_MS = 6 * 60 * 60 * 1000

let memoryRates: RatesPerAED | null = null
let memoryFetchedAt = 0
let inflightPromise: Promise<{ ratesPerAED: RatesPerAED; fetchedAt: string; isLive: boolean }> | null =
  null

/**
 * Fetches live exchange rates normalized to `1 AED` using EXCHANGE_RATE_API_KEY
 * (with fallback to open.er-api.com if no key is set), cached in memory & Next Data Cache for 6 hours
 * so SSR renders experience 0ms network overhead.
 */
export async function getLiveRatesPerAED(forceRefresh = false): Promise<{
  ratesPerAED: RatesPerAED
  fetchedAt: string
  isLive: boolean
}> {
  const now = Date.now()
  if (!forceRefresh && memoryRates && now - memoryFetchedAt < SIX_HOURS_MS) {
    return {
      ratesPerAED: memoryRates,
      fetchedAt: new Date(memoryFetchedAt).toISOString(),
      isLive: true,
    }
  }

  if (!forceRefresh && inflightPromise) {
    return inflightPromise
  }

  const apiKey = process.env.EXCHANGE_RATE_API_KEY
  const endpoint = apiKey
    ? `https://v6.exchangerate-api.com/v6/${apiKey}/latest/AED`
    : 'https://open.er-api.com/v6/latest/AED'

  inflightPromise = fetch(endpoint, {
    ...(forceRefresh ? { cache: 'no-store' as const } : { next: { revalidate: 21600 } }),
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Exchange API HTTP ${res.status}`)
      const data = await res.json()
      const rawRates = data?.conversion_rates || data?.rates
      if (data?.result === 'success' && rawRates && typeof rawRates === 'object') {
        const normalized: RatesPerAED = {
          ...FALLBACK_RATES_PER_AED,
          ...rawRates,
          AED: 1,
        }
        memoryRates = normalized
        memoryFetchedAt = Date.now()
        return {
          ratesPerAED: normalized,
          fetchedAt: new Date(memoryFetchedAt).toISOString(),
          isLive: true,
        }
      }
      throw new Error('Unexpected exchange API payload')
    })
    .catch((err) => {
      console.warn('Using fallback exchange rates:', err instanceof Error ? err.message : err)
      return {
        ratesPerAED: memoryRates || FALLBACK_RATES_PER_AED,
        fetchedAt: memoryFetchedAt
          ? new Date(memoryFetchedAt).toISOString()
          : new Date().toISOString(),
        isLive: Boolean(memoryRates),
      }
    })
    .finally(() => {
      inflightPromise = null
    })

  return inflightPromise
}

/**
 * Resolves the user's active exchange rate map (merging Live API rates with
 * any manual overrides stored in verified JWT user_metadata.currency_preferences).
 */
export async function getUserExchangeContext(userMetadata?: Record<string, unknown>) {
  const live = await getLiveRatesPerAED(false)
  const rawPrefs = (userMetadata?.currency_preferences || null) as Partial<CurrencyPreferences> | null
  const { ratesPerAED, mode } = resolveEffectiveRates(live.ratesPerAED, rawPrefs)

  return {
    ratesPerAED,
    liveRatesPerAED: live.ratesPerAED,
    fetchedAt: live.fetchedAt,
    isLive: live.isLive,
    mode,
    preferences: {
      mode,
      aedToInr:
        typeof rawPrefs?.aedToInr === 'number' && rawPrefs.aedToInr > 0
          ? rawPrefs.aedToInr
          : Number((live.ratesPerAED.INR || FALLBACK_RATES_PER_AED.INR).toFixed(4)),
      usdToAed:
        typeof rawPrefs?.usdToAed === 'number' && rawPrefs.usdToAed > 0
          ? rawPrefs.usdToAed
          : Number((1 / (live.ratesPerAED.USD || FALLBACK_RATES_PER_AED.USD)).toFixed(4)),
    } satisfies CurrencyPreferences,
  }
}

export async function getExchangeRate(from: string, to: string): Promise<number> {
  const { ratesPerAED } = await getLiveRatesPerAED(false)
  return getCrossRate(from, to, ratesPerAED)
}

export async function convertCurrency(amount: number, from: string, to: string): Promise<number> {
  const { ratesPerAED } = await getLiveRatesPerAED(false)
  return convertAmount(amount, from, to, ratesPerAED)
}
