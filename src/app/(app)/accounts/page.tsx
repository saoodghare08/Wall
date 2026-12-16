import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { AccountsClient, type Account } from '@/components/accounts/AccountsClient'

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string; edit?: string }>
}) {
  const [, supabase, resolvedParams] = await Promise.all([
    requireUser(),
    createClient(),
    searchParams,
  ])

  const { data: accounts } = await supabase
    .from('accounts')
    .select('*')
    .order('is_default', { ascending: false })

  return (
    <AccountsClient
      accounts={(accounts as Account[]) || []}
      initialOpenAdd={resolvedParams?.add === '1'}
      initialEditId={resolvedParams?.edit}
    />
  )
}
