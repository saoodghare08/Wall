import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { EditAccountForm } from '@/components/accounts/EditAccountForm'

export default async function EditAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: account } = await supabase
    .from('accounts')
    .select('*')
    .eq('id', id)
    .single()

  if (!account) {
    notFound()
  }

  return (
    <div className="pb-20">
      <div className="pt-8 px-6 pb-6">
        <h1 className="text-3xl font-bold">Edit Account</h1>
        <p className="text-secondary text-sm font-medium mt-1">Modify your account details</p>
      </div>

      <div className="px-6">
        <EditAccountForm account={account} />
      </div>
    </div>
  )
}
