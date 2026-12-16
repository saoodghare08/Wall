import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { BottomTabBar } from '@/components/shared/BottomTabBar'
import { TransactionSheetProvider } from '@/components/transactions/TransactionSheetProvider'
import { getUserExchangeContext } from '@/lib/currency'
import type {
  TxAccountOption,
  TxCategoryOption,
} from '@/components/transactions/AddTransactionForm'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [user, supabase] = await Promise.all([requireUser(), createClient()])

  const [accountsRes, categoriesRes, profileRes, exchangeCtx] = await Promise.all([
    supabase
      .from('accounts')
      .select('id, name, currency, balance')
      .order('is_default', { ascending: false })
      .order('name'),
    supabase
      .from('categories')
      .select('id, name, icon, color, type')
      .order('name'),
    supabase
      .from('profiles')
      .select('avatar_url')
      .eq('id', user.id)
      .maybeSingle(),
    getUserExchangeContext(user.userMetadata),
  ])

  const metaAvatar =
    typeof user.userMetadata?.avatar_url === 'string'
      ? user.userMetadata.avatar_url
      : null
  const avatarUrl = profileRes.data?.avatar_url || metaAvatar

  return (
    <TransactionSheetProvider
      accounts={(accountsRes.data as TxAccountOption[]) || []}
      categories={(categoriesRes.data as TxCategoryOption[]) || []}
      ratesPerAED={exchangeCtx.ratesPerAED}
      rateMode={exchangeCtx.mode}
    >
      <div className="min-h-screen bg-background pb-28">
        <main>{children}</main>
        <BottomTabBar avatarUrl={avatarUrl} />
      </div>
    </TransactionSheetProvider>
  )
}
