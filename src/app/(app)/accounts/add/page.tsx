import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { AddAccountForm } from '@/components/accounts/AddAccountForm'

export default async function AddAccountPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="pb-20">
      <div className="pt-8 px-6 pb-6">
        <h1 className="text-3xl font-bold">Add Account</h1>
        <p className="text-secondary text-sm font-medium mt-1">Setup a new bank or cash wallet</p>
      </div>

      <div className="px-6">
        <AddAccountForm />
      </div>
    </div>
  )
}
