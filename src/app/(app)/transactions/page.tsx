import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { getUserExchangeContext } from '@/lib/currency'
import { TransactionList } from '@/components/transactions/TransactionList'

export default async function TransactionsPage() {
  const [user, supabase] = await Promise.all([requireUser(), createClient()])

  const [txRes, accountsRes, categoriesRes, profileRes, exchangeCtx] = await Promise.all([
    supabase
      .from('transactions')
      .select(
        `
        *,
        category:categories(id, name, icon, color, type),
        account:accounts!account_id(id, name, currency, color),
        to_account:accounts!transfer_to_account_id(id, name, currency)
      `
      )
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('accounts')
      .select('id, name, currency, color')
      .order('is_default', { ascending: false })
      .order('name'),
    supabase
      .from('categories')
      .select('id, name, color, type')
      .order('name'),
    supabase
      .from('profiles')
      .select('default_currency')
      .eq('id', user.id)
      .maybeSingle(),
    getUserExchangeContext(user.userMetadata),
  ])

  if (txRes.error) {
    console.error('Transactions Fetch Error:', txRes.error)
  }

  const metaCurrency =
    typeof user.userMetadata?.default_currency === 'string'
      ? user.userMetadata.default_currency
      : null
  const baseCurrency = profileRes.data?.default_currency || metaCurrency || 'AED'

  return (
    <TransactionList
      initialTransactions={txRes.data || []}
      accounts={accountsRes.data || []}
      categories={categoriesRes.data || []}
      baseCurrency={baseCurrency}
      ratesPerAED={exchangeCtx.ratesPerAED}
      hasError={Boolean(txRes.error)}
    />
  )
}
