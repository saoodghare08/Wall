import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { BalanceCard } from '@/components/dashboard/BalanceCard'
import { AccountCarousel } from '@/components/dashboard/AccountCarousel'
import { TransactionItem } from '@/components/transactions/TransactionItem'
import Link from 'next/link'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch accounts
  const { data: accounts } = await supabase
    .from('accounts')
    .select('*')
    .order('is_default', { ascending: false })

  // Fetch recent transactions
  const { data: transactions, error } = await supabase
    .from('transactions')
    .select(`
      *,
      category:categories(name, icon, color),
      account:accounts!account_id(name, currency),
      to_account:accounts!transfer_to_account_id(name, currency)
    `)
    .order('date', { ascending: false })
    .limit(5)

  if (error) {
    console.error('Dashboard Transactions Error:', error)
  }

  // Calculate stats for current month
  const now = new Date()
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  
  // Fetch all transactions for this month to calculate summary
  const { data: monthTransactions, error: statsError } = await supabase
    .from('transactions')
    .select('amount, type, date, account:accounts!account_id(currency)')
    .gte('date', firstDayOfMonth.toLocaleDateString('en-CA'))

  if (statsError) {
    console.error('Monthly Stats Error:', statsError)
  }

  const monthlyStats = monthTransactions?.reduce((acc, tx) => {
    // Basic conversion (1 AED = 22.5 INR)
    const account = Array.isArray(tx.account) ? tx.account[0] : tx.account
    const amountInAED = account?.currency === 'INR' ? tx.amount / 22.5 : tx.amount
    
    if (tx.type === 'income') acc.income += amountInAED
    if (tx.type === 'expense') acc.expense += amountInAED
    return acc
  }, { income: 0, expense: 0 }) || { income: 0, expense: 0 }

  // Calculate total balance across all accounts
  const totalBalanceAED = accounts?.reduce((acc, curr) => {
    const val = curr.currency === 'INR' ? curr.balance / 22.5 : curr.balance
    return acc + val
  }, 0) || 0

  return (
    <div className="flex flex-col min-h-screen">
      <DashboardHeader />
      
      <BalanceCard 
        totalBalance={totalBalanceAED}
        income={monthlyStats.income}
        expense={monthlyStats.expense}
        currency="AED"
      />

      <AccountCarousel accounts={accounts || []} />

      {/* Recent Transactions */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-bold">Recent Transactions</h3>
          <Link href="/transactions" className="text-primary text-sm font-medium">View All</Link>
        </div>

        <div className="space-y-3">
          {transactions?.length === 0 ? (
            <div className="ios-card p-8 text-center">
              <p className="text-secondary text-sm">No transactions yet.</p>
              <p className="text-[10px] text-secondary/60 mt-1">Tap + to add your first expense!</p>
            </div>
          ) : (
            transactions?.map((tx, index) => (
              <TransactionItem 
                key={tx.id} 
                tx={tx} 
                isLast={index === transactions.length - 1} 
              />
            ))
          )}
        </div>
      </div>
    </div>
  )
}


