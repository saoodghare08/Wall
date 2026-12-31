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
      <div className="relative min-h-[100dvh] bg-background overflow-x-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[120px] z-0"
          style={{ background: 'var(--ambient-glow)' }}
        />
        <main className="relative z-10 pb-nav-safe">{children}</main>
        <BottomTabBar avatarUrl={avatarUrl} />
      </div>
    </TransactionSheetProvider>
  )
}
