import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { AccountItem } from '@/components/accounts/AccountItem'

interface Account {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  is_default: boolean
}

export default async function AccountsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: accounts } = await supabase
    .from('accounts')
    .select('*')
    .order('is_default', { ascending: false })

  return (
    <div className="pb-20">
      <div className="pt-8 px-6 pb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Accounts</h1>
        <div className="flex items-center gap-2">
          <Link 
            href="/transactions/import"
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-border shadow-sm active:scale-90 transition-transform"
          >
            <svg className="w-5 h-5 text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </Link>
          <Link 
            href="/accounts/add"
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-border shadow-sm active:scale-90 transition-transform"
          >
            <Plus className="w-6 h-6 text-primary" />
          </Link>
        </div>
      </div>

      <div className="px-6 space-y-3">
        {accounts?.map((account: Account) => (
          <AccountItem key={account.id} account={account} />
        ))}

        {accounts?.length === 0 && (
          <div className="ios-card p-12 text-center border-2 border-dashed border-border bg-transparent">
            <p className="text-secondary font-medium">No accounts found.</p>
            <Link 
              href="/accounts/add" 
              className="mt-4 inline-block text-primary font-bold active:scale-95 transition-transform"
            >
              Add your first account
            </Link>
          </div>
        )}
      </div>
      
      <div className="mt-10 px-6">
        <div className="ios-card p-6 bg-linear-to-br from-primary to-blue-600 text-white">
          <h4 className="font-bold mb-1">Multi-Currency Ready</h4>
          <p className="text-xs text-white/80 leading-relaxed">
            Your balances are automatically tracked in AED, INR, and other currencies using live exchange rates.
          </p>
        </div>
      </div>
    </div>
  )
}
