import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { getUserExchangeContext } from '@/lib/currency'
import { convertAmount } from '@/lib/currency-rates'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { BalanceCard, type SummaryTransaction } from '@/components/dashboard/BalanceCard'
import { AccountCarousel } from '@/components/dashboard/AccountCarousel'
import { TransactionItem } from '@/components/transactions/TransactionItem'
import Link from 'next/link'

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
    <div className="flex flex-col min-h-screen">
      <DashboardHeader
        fullName={profile?.full_name || (typeof meta.full_name === 'string' ? meta.full_name : null)}
        avatarUrl={
          profile?.avatar_url || (typeof meta.avatar_url === 'string' ? meta.avatar_url : null)
        }
        email={user.email}
      />

      <BalanceCard
        totalBalance={totalBalanceInBase}
        transactions={summaryTransactions}
        currency={baseCurrency}
        ratesPerAED={exchangeCtx.ratesPerAED}
      />

      <AccountCarousel accounts={accounts || []} />

      {/* Recent Transactions */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-bold">Recent Transactions</h3>
          <Link href="/transactions" prefetch={true} className="text-primary text-sm font-medium">
            View All
          </Link>
        </div>

        <div>
          {transactions?.length === 0 ? (
            <div className="ios-card p-8 text-center">
              <p className="text-secondary text-sm">No transactions yet.</p>
              <p className="text-[10px] text-secondary/60 mt-1">
                Tap + to add your first expense!
              </p>
            </div>
          ) : (
            <div className="ios-card overflow-hidden divide-y divide-border/40">
              {transactions?.map((tx, index) => (
                <TransactionItem
                  key={tx.id}
                  tx={tx}
                  isLast={index === transactions.length - 1}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
