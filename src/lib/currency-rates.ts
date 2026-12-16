export type SupportedCurrency = 'AED' | 'INR' | 'USD'

/**
 * Rates expressed relative to 1 AED:
 * e.g. { AED: 1, INR: 23.15, USD: 0.272294 }
 * (meaning 1 AED = 23.15 INR, and 1 USD = 1 / 0.272294 = 3.6725 AED)
 */
export type RatesPerAED = Record<string, number>

export const FALLBACK_RATES_PER_AED: RatesPerAED = {
  AED: 1,
  INR: 23.15,
  USD: 1 / 3.6725, // ~0.272294
}

export interface CurrencyPreferences {
  mode: 'live' | 'manual'
  /** Direct rate: 1 AED = X INR (e.g. 23.15) */
  aedToInr?: number
  /** Direct peg: 1 USD = X AED (e.g. 3.6725) */
  usdToAed?: number
}

export const DEFAULT_CURRENCY_PREFS: CurrencyPreferences = {
  mode: 'live',
  aedToInr: 23.15,
  usdToAed: 3.6725,
}

export function resolveEffectiveRates(
  liveRatesPerAED: RatesPerAED,
  prefs?: Partial<CurrencyPreferences> | null
): {
  ratesPerAED: RatesPerAED
  mode: 'live' | 'manual'
} {
  const mergedLive: RatesPerAED = {
    ...FALLBACK_RATES_PER_AED,
    ...liveRatesPerAED,
    AED: 1,
  }

  if (prefs?.mode === 'manual') {
    const aedToInr =
      typeof prefs.aedToInr === 'number' && prefs.aedToInr > 0
        ? prefs.aedToInr
        : mergedLive.INR
    const usdToAed =
      typeof prefs.usdToAed === 'number' && prefs.usdToAed > 0
        ? prefs.usdToAed
        : 1 / (mergedLive.USD || FALLBACK_RATES_PER_AED.USD)

    return {
      mode: 'manual',
      ratesPerAED: {
        ...mergedLive,
        AED: 1,
        INR: aedToInr,
        USD: 1 / usdToAed,
      },
    }
  }

  return {
    mode: 'live',
    ratesPerAED: mergedLive,
  }
}

/**
 * Computes exact directional multiplier from `fromCurrency` to `toCurrency`.
 * Example:
 * - AED -> INR = 23.15
 * - INR -> AED = 1 / 23.15 (~0.043197)
 * - USD -> INR = 23.15 / 0.272294 (~85.02)
 */
export function getCrossRate(
  fromCurrency: string,
  toCurrency: string,
  ratesPerAED: RatesPerAED = FALLBACK_RATES_PER_AED
): number {
  const from = (fromCurrency || 'AED').toUpperCase()
  const to = (toCurrency || 'AED').toUpperCase()
  if (from === to) return 1

  const fromPerAED = ratesPerAED[from] || FALLBACK_RATES_PER_AED[from] || 1
  const toPerAED = ratesPerAED[to] || FALLBACK_RATES_PER_AED[to] || 1

  if (fromPerAED <= 0) return 1
  return toPerAED / fromPerAED
}

export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesPerAED: RatesPerAED = FALLBACK_RATES_PER_AED
): number {
  const num = Number(amount) || 0
  if (num === 0) return 0
  return num * getCrossRate(fromCurrency, toCurrency, ratesPerAED)
}
