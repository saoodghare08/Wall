import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { getUserExchangeContext } from '@/lib/currency'
import { AnalyticsClient } from '@/components/stats/AnalyticsClient'

export default async function StatsPage() {
  const [user, supabase] = await Promise.all([requireUser(), createClient()])

  const [txRes, accountsRes, categoriesRes, profileRes, exchangeCtx] = await Promise.all([
    supabase
      .from('transactions')
      .select(
        `
        id,
        amount,
        type,
        date,
        note,
        account_id,
        category_id,
        transfer_to_account_id,
        transfer_amount,
        exchange_rate,
        category:categories(id, name, icon, color, type),
        account:accounts!account_id(id, name, currency, color, icon, type),
        to_account:accounts!transfer_to_account_id(id, name, currency)
      `
      )
      .order('date', { ascending: false }),
    supabase
      .from('accounts')
      .select('id, name, type, balance, currency, color, icon, is_default')
      .order('is_default', { ascending: false })
      .order('name'),
    supabase
      .from('categories')
      .select('id, name, icon, color, type')
      .order('name'),
    supabase
      .from('profiles')
      .select('default_currency')
      .eq('id', user.id)
      .maybeSingle(),
    getUserExchangeContext(user.userMetadata),
  ])

  const metaCurrency =
    typeof user.userMetadata?.default_currency === 'string'
      ? user.userMetadata.default_currency
      : null
  const baseCurrency = profileRes.data?.default_currency || metaCurrency || 'AED'

  return (
    <AnalyticsClient
      transactions={(txRes.data as never[]) || []}
      accounts={(accountsRes.data as never[]) || []}
      categories={(categoriesRes.data as never[]) || []}
      baseCurrency={baseCurrency}
      ratesPerAED={exchangeCtx.ratesPerAED}
    />
  )
}
