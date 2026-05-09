import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SpendingCharts } from '@/components/stats/SpendingCharts'

export default async function StatsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Calculate date ranges
  const now = new Date()
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

  // Fetch transactions for last 6 months
  const { data: allTransactions } = await supabase
    .from('transactions')
    .select(`
      amount, 
      type, 
      date, 
      category:categories(name, color),
      account:accounts!account_id(currency)
    `)
    .gte('date', sixMonthsAgo.toLocaleDateString('en-CA'))

  // Aggregation for Bar Chart (Monthly Trends)
  const monthlyMap: { [key: string]: { name: string, income: number, expense: number } } = {}
  
  // Initialize last 6 months
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const label = d.toLocaleString('en-US', { month: 'short' })
    const key = d.toISOString().substring(0, 7) // YYYY-MM
    monthlyMap[key] = { name: label, income: 0, expense: 0 }
  }

  // Aggregation for Pie Chart (Current Month Categories)
  const categoryMap: { [key: string]: { name: string, value: number, color: string } } = {}

  allTransactions?.forEach(tx => {
    const account = Array.isArray(tx.account) ? tx.account[0] : tx.account
    const category = Array.isArray(tx.category) ? tx.category[0] : tx.category
    const amountInAED = account?.currency === 'INR' ? tx.amount / 22.5 : tx.amount
    
    // Bar Chart Logic
    const monthKey = tx.date.substring(0, 7)
    if (monthlyMap[monthKey]) {
      if (tx.type === 'income') monthlyMap[monthKey].income += amountInAED
      if (tx.type === 'expense') monthlyMap[monthKey].expense += amountInAED
    }

    // Pie Chart Logic (Current month only)
    if (tx.date >= firstDayOfMonth.toLocaleDateString('en-CA') && tx.type === 'expense' && category) {
      if (!categoryMap[category.name]) {
        categoryMap[category.name] = { name: category.name, value: 0, color: category.color || '#CBD5E1' }
      }
      categoryMap[category.name].value += amountInAED
    }
  })

  const barData = Object.values(monthlyMap)
  const pieData = Object.values(categoryMap).sort((a, b) => b.value - a.value)

  const currentMonthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="pb-20">
      <div className="pt-8 px-4 pb-6">
        <h1 className="text-3xl font-bold">Analytics</h1>
        <p className="text-secondary text-sm font-medium mt-1">{currentMonthLabel} Overview</p>
      </div>

      <div className="px-4">
        {allTransactions?.length === 0 ? (
          <div className="ios-card p-12 text-center">
            <p className="text-secondary font-medium">Add some transactions to see your spending patterns!</p>
          </div>
        ) : (
          <SpendingCharts barData={barData} pieData={pieData} />
        )}
      </div>
    </div>
  )
}
