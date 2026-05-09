import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export async function DashboardHeader() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  // In a real scenario, we'd fetch the calculated total balance from a DB function
  // For now, let's just get the user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, default_currency')
    .single()

  return (
    <div className="pt-6 px-4 pb-3">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-secondary text-sm font-medium">Welcome back,</p>
          <h1 className="text-2xl font-bold">{profile?.full_name || user?.email?.split('@')[0]}</h1>
        </div>
        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-border shadow-sm">
          <Link href="/settings" className="text-lg">👤</Link>
        </div>
      </div>
    </div>
  )
}
