import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { BulkImportForm } from '@/components/transactions/BulkImportForm'

export default async function ImportTransactionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch accounts and categories for the template
  const { data: accounts } = await supabase.from('accounts').select('name')
  const { data: categories } = await supabase.from('categories').select('name')

  return (
    <div className="pb-20">
      <div className="pt-8 px-6 pb-6">
        <h1 className="text-3xl font-bold">Bulk Import</h1>
        <p className="text-secondary text-sm font-medium mt-1">Upload CSV or use our template</p>
      </div>

      <div className="px-6">
        <BulkImportForm 
          availableAccounts={accounts?.map(a => a.name) || []} 
          availableCategories={categories?.map(c => c.name) || []} 
        />
      </div>
    </div>
  )
}
