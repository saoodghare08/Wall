import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { getUserExchangeContext } from '@/lib/currency'
import { convertAmount } from '@/lib/currency-rates'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { BalanceCard, type SummaryTransaction } from '@/components/dashboard/BalanceCard'
import { AccountCarousel } from '@/components/dashboard/AccountCarousel'
import { DashboardTransactions } from '@/components/dashboard/DashboardTransactions'
import type { TransactionItemData } from '@/components/transactions/TransactionItem'

export default async function DashboardPage() {
  const [user, supabase] = await Promise.all([requireUser(), createClient()])

  // Execute all dashboard queries + exchange rate lookup in a single parallel round-trip
  const [profileRes, accountsRes, transactionsRes, summaryTransactionsRes, exchangeCtx] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, avatar_url, default_currency')
        .eq('id', user.id)
        .maybeSingle(),
      supabase.from('accounts').select('*').order('is_default', { ascending: false }),
      supabase
        .from('transactions')
        .select(
          `
          *,
          category:categories(name, icon, color),
          account:accounts!account_id(name, currency),
          to_account:accounts!transfer_to_account_id(name, currency)
        `
        )
        .order('date', { ascending: false })
        .limit(5),
      supabase
        .from('transactions')
        .select('amount, type, date, account:accounts!account_id(currency)')
        .in('type', ['income', 'expense'])
        .order('date', { ascending: false }),
      getUserExchangeContext(user.userMetadata),
    ])

  const profile = profileRes.data
  const accounts = accountsRes.data
  const transactions = transactionsRes.data

  if (transactionsRes.error) {
    console.error('Dashboard Transactions Error:', transactionsRes.error)
  }
  if (summaryTransactionsRes.error) {
    console.error('Summary Stats Error:', summaryTransactionsRes.error)
  }

  const meta = user.userMetadata || {}
  const baseCurrency =
    profile?.default_currency ||
    (typeof meta.default_currency === 'string' ? meta.default_currency : null) ||
    'AED'

  const summaryTransactions: SummaryTransaction[] = (summaryTransactionsRes.data || []).map(
    (tx) => {
      const account = Array.isArray(tx.account) ? tx.account[0] : tx.account
      return {
        amount: Number(tx.amount) || 0,
        type: tx.type,
        date: tx.date,
        currency: account?.currency || 'AED',
      }
    }
  )

  const totalBalanceInBase =
    accounts?.reduce((acc, curr) => {
      const bal = Number(curr.balance) || 0
      return acc + convertAmount(bal, curr.currency || 'AED', baseCurrency, exchangeCtx.ratesPerAED)
    }, 0) || 0

  return (
    <div className="max-w-[1200px] mx-auto px-4 lg:px-8 pt-5">
      <DashboardHeader
        fullName={profile?.full_name || (typeof meta.full_name === 'string' ? meta.full_name : null)}
        email={user.email}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
          <BalanceCard
            totalBalance={totalBalanceInBase}
            transactions={summaryTransactions}
            currency={baseCurrency}
            ratesPerAED={exchangeCtx.ratesPerAED}
            accountCount={accounts?.length || 0}
          />

          <AccountCarousel
            accounts={accounts || []}
            baseCurrency={baseCurrency}
            ratesPerAED={exchangeCtx.ratesPerAED}
          />
        </div>

        <div className="lg:col-span-5 min-w-0">
          <DashboardTransactions
            transactions={(transactions as TransactionItemData[]) || []}
            hasError={Boolean(transactionsRes.error)}
          />
        </div>
      </div>
    </div>
  )
}
