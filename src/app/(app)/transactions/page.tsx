import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TransactionList } from '@/components/transactions/TransactionList'

export default async function TransactionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: transactions, error } = await supabase
    .from('transactions')
    .select(`
      *,
      category:categories(name, icon, color),
      account:accounts!account_id(name, currency),
      to_account:accounts!transfer_to_account_id(name, currency)
    `)
    .order('date', { ascending: false })

  if (error) {
    console.error('Transactions Fetch Error:', error)
  }

  return <TransactionList initialTransactions={transactions || []} />
}
