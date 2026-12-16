import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { getUserExchangeContext } from '@/lib/currency'
import { SettingsClient, type NotificationPrefs } from '@/components/settings/SettingsClient'

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  pushEnabled: false,
  transactionAlerts: true,
  dailyReminder: false,
  dailyReminderTime: '20:00',
  weeklyReport: true,
  largeExpenseAlert: true,
  largeExpenseThreshold: 500,
}

export default async function SettingsPage() {
  const [user, supabase] = await Promise.all([requireUser(), createClient()])

  const [profileRes, categoriesRes, accountsCountRes, txCountRes, exchangeCtx] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name, avatar_url, default_currency')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('categories')
      .select('id, user_id, name, icon, color, type, is_default')
      .order('name'),
    supabase.from('accounts').select('id', { count: 'exact', head: true }),
    supabase.from('transactions').select('id', { count: 'exact', head: true }),
    getUserExchangeContext(user.userMetadata),
  ])

  const meta = (user.userMetadata || {}) as {
    full_name?: string
    avatar_url?: string
    default_currency?: string
    notification_preferences?: Partial<NotificationPrefs>
  }

  const initialNotificationPrefs: NotificationPrefs = {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...(meta.notification_preferences || {}),
  }

  return (
    <SettingsClient
      userId={user.id}
      email={user.email || ''}
      initialProfile={{
        full_name: profileRes.data?.full_name || meta.full_name || '',
        avatar_url: profileRes.data?.avatar_url || meta.avatar_url || null,
        default_currency: profileRes.data?.default_currency || meta.default_currency || 'AED',
      }}
      initialCurrencyPrefs={exchangeCtx.preferences}
      liveRatesPerAED={exchangeCtx.liveRatesPerAED}
      initialCategories={(categoriesRes.data as never[]) || []}
      vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null}
      initialNotificationPrefs={initialNotificationPrefs}
      accountCount={accountsCountRes.count || 0}
      transactionCount={txCountRes.count || 0}
    />
  )
}
