import { createClient } from './supabase/server'

const API_KEY = process.env.EXCHANGE_RATE_API_KEY
const BASE_URL = `https://v6.exchangerate-api.com/v6/${API_KEY}/latest`

export async function getExchangeRate(from: string, to: string): Promise<number> {
  if (from === to) return 1

  const supabase = await createClient()

  // 1. Check Cache first
  const { data: cached } = await supabase
    .from('exchange_rate_cache')
    .select('rate, fetched_at')
    .eq('base_currency', from)
    .eq('target_currency', to)
    .single()

  // If cache is fresh (less than 6 hours old), return it
  if (cached) {
    const hoursSinceFetch = (Date.now() - new Date(cached.fetched_at).getTime()) / (1000 * 60 * 60)
    if (hoursSinceFetch < 6) {
      return Number(cached.rate)
    }
  }

  // 2. Fetch from API if no cache or stale
  if (!API_KEY) {
    console.warn('No EXCHANGE_RATE_API_KEY found, using mock rates')
    return from === 'AED' && to === 'INR' ? 22.5 : 1
  }

  try {
    const response = await fetch(`${BASE_URL}/${from}`)
    const data = await response.json()
    
    if (data.result === 'success') {
      const rate = data.conversion_rates[to]
      
      // Update cache
      await supabase.from('exchange_rate_cache').upsert({
        base_currency: from,
        target_currency: to,
        rate: rate,
        fetched_at: new Date().toISOString()
      }, { onConflict: 'base_currency,target_currency' })

      return rate
    }
  } catch (error) {
    console.error('Failed to fetch exchange rate:', error)
  }

  // Fallback
  return from === 'AED' && to === 'INR' ? 22.5 : 1
}

export async function convertCurrency(amount: number, from: string, to: string): Promise<number> {
  const rate = await getExchangeRate(from, to)
  return amount * rate
}
