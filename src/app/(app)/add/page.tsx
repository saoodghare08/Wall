import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { AddTransactionForm } from '@/components/transactions/AddTransactionForm'

export default async function AddPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch accounts for selector
  const { data: accounts } = await supabase
    .from('accounts')
    .select('id, name, currency, balance')
    .order('name')

  // Fetch categories for selector
  const { data: categories } = await supabase
    .from('categories')
    .select('id, name, icon, color')
    .order('name')

  return (
    <div className="bg-background min-h-screen">
      <AddTransactionForm 
        accounts={accounts || []} 
        categories={categories || []} 
      />
    </div>
  )
}
