import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { EditTransactionForm } from '@/components/transactions/EditTransactionForm'

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch the transaction
  const { data: transaction } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .single()

  if (!transaction) {
    notFound()
  }

  // Fetch accounts and categories for the form
  const [accountsRes, categoriesRes] = await Promise.all([
    supabase.from('accounts').select('*').order('name'),
    supabase.from('categories').select('*').order('name'),
  ])

  return (
    <div className="bg-background min-h-screen">
      <EditTransactionForm 
        transaction={transaction}
        accounts={accountsRes.data || []}
        categories={categoriesRes.data || []}
      />
    </div>
  )
}
