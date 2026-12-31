'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'
import { fileToCompactWebpDataUrl } from '@/lib/image-to-webp'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'
import { ShortcutsGuideSection } from '@/components/settings/ShortcutsGuideSection'
import { useTheme, type ThemePreference } from '@/components/shared/ThemeProvider'
import {
  DEFAULT_CURRENCY_PREFS,
  FALLBACK_RATES_PER_AED,
  type CurrencyPreferences,
  type RatesPerAED,
} from '@/lib/currency-rates'
import { AnimatePresence, motion } from 'framer-motion'
import {
  LogOut,
  User,
  Bell,
  Shield,
  HelpCircle,
  ChevronRight,
  Camera,
  Trash2,
  Check,
  X,
  Tag,
  Database,
  Download,
  Upload,
  Smartphone,
  Share,
  PlusSquare,
  Send,
  Lock,
  KeyRound,
  Mail,
  Plus,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react'

interface CategoryItem {
  id: string
  user_id: string | null
  name: string
  icon: string | null
  color: string | null
  type: 'expense' | 'income'
  is_default: boolean
}

export interface NotificationPrefs {
  pushEnabled: boolean
  transactionAlerts: boolean
  dailyReminder: boolean
  dailyReminderTime: string
  weeklyReport: boolean
  largeExpenseAlert: boolean
  largeExpenseThreshold: number
}

interface SettingsClientProps {
  userId: string
  email: string
  initialProfile: {
    full_name: string
    avatar_url: string | null
    default_currency: string
  }
  initialCurrencyPrefs?: CurrencyPreferences
  liveRatesPerAED?: RatesPerAED
  initialCategories: CategoryItem[]
  vapidPublicKey: string | null
  initialNotificationPrefs: NotificationPrefs
  accountCount: number
  transactionCount: number
}

type ActivePanel = 'none' | 'profile' | 'notifications' | 'categories' | 'security' | 'data' | 'help'

const CURRENCIES = [
  { code: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'INR', label: 'Indian Rupee (INR)' },
  { code: 'USD', label: 'US Dollar (USD)' },
]

const CATEGORY_COLORS = [
  '#F87171',
  '#FB923C',
  '#FBBF24',
  '#34D399',
  '#60A5FA',
  '#818CF8',
  '#A78BFA',
  '#F472B6',
]

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function SettingsClient({
  userId,
  email,
  initialProfile,
  initialCurrencyPrefs = DEFAULT_CURRENCY_PREFS,
  liveRatesPerAED = FALLBACK_RATES_PER_AED,
  initialCategories,
  vapidPublicKey,
  initialNotificationPrefs,
  accountCount,
  transactionCount,
}: SettingsClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const { openImportTransactions } = useTransactionSheet()
  const { theme, setTheme } = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [activePanel, setActivePanel] = useState<ActivePanel>('none')
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Profile & Exchange Rate state
  const [fullName, setFullName] = useState(initialProfile.full_name)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile.avatar_url)
  const [defaultCurrency, setDefaultCurrency] = useState(initialProfile.default_currency || 'AED')
  const [rateMode, setRateMode] = useState<'live' | 'manual'>(initialCurrencyPrefs.mode || 'live')
  const [aedToInrInput, setAedToInrInput] = useState(
    String(
      initialCurrencyPrefs.aedToInr ||
        Number((liveRatesPerAED.INR || FALLBACK_RATES_PER_AED.INR).toFixed(4))
    )
  )
  const [usdToAedInput, setUsdToAedInput] = useState(
    String(
      initialCurrencyPrefs.usdToAed ||
        Number((1 / (liveRatesPerAED.USD || FALLBACK_RATES_PER_AED.USD)).toFixed(4))
    )
  )
  const [liveRates, setLiveRates] = useState<RatesPerAED>(liveRatesPerAED)
  const [refreshingRates, setRefreshingRates] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  // Notifications & iOS PWA state
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(initialNotificationPrefs)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [pushSupported, setPushSupported] = useState(false)
  const [permissionState, setPermissionState] = useState<NotificationPermission>('default')
  const [notifBusy, setNotifBusy] = useState(false)
  const [testingPush, setTestingPush] = useState(false)

  // Categories state
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories)
  const [newCatName, setNewCatName] = useState('')
  const [newCatType, setNewCatType] = useState<'expense' | 'income'>('expense')
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0])
  const [savingCategory, setSavingCategory] = useState(false)

  // Security state
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [signingOutAll, setSigningOutAll] = useState(false)

  // Data management state
  const [exportingCsv, setExportingCsv] = useState(false)
  const [confirmClearTx, setConfirmClearTx] = useState(false)
  const [confirmResetAll, setConfirmResetAll] = useState(false)
  const [clearingData, setClearingData] = useState(false)

  // Help FAQ accordion
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message })
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev))
    }, 3500)
  }

  // Detect iOS, Standalone Home Screen PWA mode, Service Worker, and Push subscription
  useEffect(() => {
    if (typeof window === 'undefined') return

    const ua = window.navigator.userAgent
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
    setIsIOS(iosDevice)

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    setIsStandalone(standalone)

    const supported =
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    setPushSupported(supported)

    if ('Notification' in window) {
      setPermissionState(Notification.permission)
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(async (reg) => {
          if ('pushManager' in reg) {
            const sub = await reg.pushManager.getSubscription()
            if (sub && !notifPrefs.pushEnabled) {
              setNotifPrefs((p) => ({ ...p, pushEnabled: true }))
            }
          }
        })
        .catch((err) => console.warn('SW registration skipped:', err))
    }
  }, [])

  // --- Zero-Service ~15KB WebP Base64 Avatar Handlers (100% Serverless / Vercel Safe) ---
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingAvatar(true)
    try {
      const compactDataUrl = await fileToCompactWebpDataUrl(file, {
        maxDimension: 256,
        cropSquare: true,
        quality: 0.82,
        maxBytes: 30 * 1024,
      })

      const res = await fetch('/api/settings/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: compactDataUrl }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Avatar upload failed')
      }

      setAvatarUrl(data.avatarUrl)
      showToast('success', 'Profile photo updated!')
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to upload image')
    } finally {
      setUploadingAvatar(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleAvatarRemove = async () => {
    setUploadingAvatar(true)
    try {
      const res = await fetch('/api/settings/avatar', { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not remove photo')

      setAvatarUrl(null)
      showToast('success', 'Profile photo removed')
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to remove photo')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleRefreshLiveRates = async () => {
    setRefreshingRates(true)
    try {
      const res = await fetch('/api/currency?refresh=1')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not fetch live rates')

      if (data.liveRatesPerAED) {
        setLiveRates(data.liveRatesPerAED)
        if (rateMode === 'live') {
          setAedToInrInput(Number(data.liveRatesPerAED.INR || 23.15).toFixed(4))
          setUsdToAedInput(Number(1 / (data.liveRatesPerAED.USD || 1 / 3.6725)).toFixed(4))
        }
      }
      showToast('success', 'Live exchange rates refreshed!')
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to refresh rates')
    } finally {
      setRefreshingRates(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsedAedToInr = parseFloat(aedToInrInput)
    const parsedUsdToAed = parseFloat(usdToAedInput)
    if (
      rateMode === 'manual' &&
      (!Number.isFinite(parsedAedToInr) ||
        parsedAedToInr <= 0 ||
        !Number.isFinite(parsedUsdToAed) ||
        parsedUsdToAed <= 0)
    ) {
      showToast('error', 'Manual exchange rates must be positive numbers.')
      return
    }

    setSavingProfile(true)
    try {
      const { data: updatedRows, error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          default_currency: defaultCurrency,
          avatar_url: avatarUrl,
        })
        .eq('id', userId)
        .select('id')

      if (error) throw error

      if (!updatedRows || updatedRows.length === 0) {
        const { error: insertErr } = await supabase.from('profiles').insert({
          id: userId,
          full_name: fullName.trim(),
          default_currency: defaultCurrency,
          avatar_url: avatarUrl,
        })
        if (insertErr) throw insertErr
      }

      const currencyPreferences: CurrencyPreferences = {
        mode: rateMode,
        aedToInr:
          Number.isFinite(parsedAedToInr) && parsedAedToInr > 0 ? parsedAedToInr : 23.15,
        usdToAed:
          Number.isFinite(parsedUsdToAed) && parsedUsdToAed > 0 ? parsedUsdToAed : 3.6725,
      }

      await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          default_currency: defaultCurrency,
          currency_preferences: currencyPreferences,
        },
      })

      showToast(
        'success',
        `Saved profile & ${rateMode === 'manual' ? 'manual' : 'live'} exchange rates`
      )
      router.refresh()
      setActivePanel('none')
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  // --- iOS & Web Push Notification Handlers ---
  const handleTogglePush = async () => {
    if (isIOS && !isStandalone) {
      showToast(
        'error',
        'On iPhone/iPad, tap Share → "Add to Home Screen" first to unlock iOS Push Notifications.'
      )
      return
    }

    if (!pushSupported) {
      showToast('error', 'Push notifications are not supported in this browser.')
      return
    }

    if (!vapidPublicKey) {
      showToast('error', 'Server VAPID public key is missing in .env.local.')
      return
    }

    setNotifBusy(true)
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      await navigator.serviceWorker.ready

      if (!notifPrefs.pushEnabled) {
        // Subscribe
        const permission = await Notification.requestPermission()
        setPermissionState(permission)
        if (permission !== 'granted') {
          throw new Error('Notification permission denied. Enable it in iOS/Browser Settings.')
        }

        let sub = await registration.pushManager.getSubscription()
        if (!sub) {
          sub = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          })
        }

        const res = await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'subscribe',
            subscription: sub.toJSON(),
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to save push subscription')

        setNotifPrefs(data.preferences)
        showToast('success', 'Push notifications enabled on this device!')
      } else {
        // Unsubscribe
        const sub = await registration.pushManager.getSubscription()
        const endpoint = sub?.endpoint
        if (sub) {
          await sub.unsubscribe()
        }

        const res = await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'unsubscribe',
            endpoint,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to unsubscribe')

        setNotifPrefs((prev) => ({ ...prev, pushEnabled: false }))
        showToast('success', 'Push notifications disabled')
      }
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Could not update push status')
    } finally {
      setNotifBusy(false)
    }
  }

  const handleUpdateNotifPref = async (patch: Partial<NotificationPrefs>) => {
    const updated = { ...notifPrefs, ...patch }
    setNotifPrefs(updated)

    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'preferences',
          preferences: updated,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save preference')
      }
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save notification setting')
    }
  }

  const handleSendTestPush = async () => {
    setTestingPush(true)
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          payload: {
            title: 'Wall — iOS Push Active',
            body: `Great news${fullName ? `, ${fullName.split(' ')[0]}` : ''}! Instant expense alerts are working on your device.`,
            url: '/settings',
            tag: 'wall-test',
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not send test push')

      showToast('success', 'Test push notification sent!')
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Test push failed')
    } finally {
      setTestingPush(false)
    }
  }

  // --- Custom Categories Handlers ---
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCatName.trim()) return

    setSavingCategory(true)
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert({
          user_id: userId,
          name: newCatName.trim(),
          type: newCatType,
          color: newCatColor,
          icon: 'Tag',
          is_default: false,
        })
        .select('*')
        .single()

      if (error) throw error

      setCategories((prev) => [...prev, data as CategoryItem])
      setNewCatName('')
      showToast('success', `Added "${data.name}" category`)
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to create category')
    } finally {
      setSavingCategory(false)
    }
  }

  const handleDeleteCategory = async (cat: CategoryItem) => {
    if (!cat.user_id) return
    try {
      const { error } = await supabase.from('categories').delete().eq('id', cat.id)
      if (error) throw error

      setCategories((prev) => prev.filter((c) => c.id !== cat.id))
      showToast('success', `Removed "${cat.name}"`)
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete category')
    }
  }

  // --- Security Handlers ---
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      showToast('error', 'Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match.')
      return
    }

    setSavingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error

      setNewPassword('')
      setConfirmPassword('')
      showToast('success', 'Password updated successfully')
      setActivePanel('none')
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update password')
    } finally {
      setSavingPassword(false)
    }
  }

  const handleSignOutAllDevices = async () => {
    setSigningOutAll(true)
    try {
      await supabase.auth.signOut({ scope: 'global' })
      router.push('/login')
      router.refresh()
    } catch {
      setSigningOutAll(false)
      showToast('error', 'Failed to sign out globally')
    }
  }

  // --- Data Export & Reset Handlers ---
  const handleExportCsv = async () => {
    setExportingCsv(true)
    try {
      const { data: txs, error } = await supabase
        .from('transactions')
        .select(
          `
          date,
          type,
          amount,
          note,
          exchange_rate,
          transfer_amount,
          category:categories(name),
          account:accounts!account_id(name, currency),
          to_account:accounts!transfer_to_account_id(name, currency)
        `
        )
        .order('date', { ascending: false })

      if (error) throw error

      const headers = [
        'Date',
        'Type',
        'Amount',
        'Currency',
        'Account',
        'Category',
        'Note',
        'To Account',
        'Transfer Amount',
        'Exchange Rate',
      ]

      const escapeCsv = (val: unknown) => {
        const s = val === null || val === undefined ? '' : String(val)
        return s.includes(',') || s.includes('"') || s.includes('\n')
          ? `"${s.replace(/"/g, '""')}"`
          : s
      }

      const rows = (txs || []).map((tx) => {
        const acc = Array.isArray(tx.account) ? tx.account[0] : tx.account
        const cat = Array.isArray(tx.category) ? tx.category[0] : tx.category
        const toAcc = Array.isArray(tx.to_account) ? tx.to_account[0] : tx.to_account
        return [
          tx.date,
          tx.type,
          tx.amount,
          acc?.currency || defaultCurrency,
          acc?.name || '',
          cat?.name || '',
          tx.note || '',
          toAcc?.name || '',
          tx.transfer_amount ?? '',
          tx.exchange_rate ?? '',
        ]
          .map(escapeCsv)
          .join(',')
      })

      const csv = [headers.join(','), ...rows].join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `wall-transactions-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      showToast('success', `Exported ${(txs || []).length} transactions`)
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Export failed')
    } finally {
      setExportingCsv(false)
    }
  }

  const performClearTransactions = async () => {
    setClearingData(true)
    try {
      // Deleting transactions automatically reverses account balances via DB trigger `on_transaction_change`
      const { error } = await supabase.from('transactions').delete().eq('user_id', userId)
      if (error) throw error

      showToast('success', 'All transactions cleared')
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Failed to clear transactions')
    } finally {
      setClearingData(false)
    }
  }

  const performResetAllData = async () => {
    setClearingData(true)
    try {
      const { error: txErr } = await supabase.from('transactions').delete().eq('user_id', userId)
      if (txErr) throw txErr

      const { error: accErr } = await supabase.from('accounts').delete().eq('user_id', userId)
      if (accErr) throw accErr

      const { error: catErr } = await supabase.from('categories').delete().eq('user_id', userId)
      if (catErr) throw catErr

      setCategories((prev) => prev.filter((c) => !c.user_id))
      showToast('success', 'Financial data reset! Profile & Auth kept intact.')
      router.refresh()
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Reset failed')
    } finally {
      setClearingData(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const displayName = fullName.trim() || email.split('@')[0] || 'User'
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const customCategories = categories.filter((c) => c.user_id === userId)
  const systemCategories = categories.filter((c) => !c.user_id)

  return (
    <div className="max-w-3xl mx-auto pb-6">
      {/* Toast Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            className="fixed top-4 left-4 right-4 z-120 flex justify-center pointer-events-none"
          >
            <div
              className={cn(
                'px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 t-meta font-semibold max-w-sm w-full pointer-events-auto border backdrop-blur-md bg-card',
                toast.type === 'success'
                  ? 'text-foreground border-success-border'
                  : 'text-danger border-danger-border'
              )}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-danger shrink-0" />
              )}
              <span className="leading-snug">{toast.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="pt-5 px-4 sm:px-6 pb-4 flex items-center justify-between gap-4">
        <h1 className="text-[20px] leading-[26px] font-bold text-foreground">Settings</h1>
      </div>

      {/* Apple ID-style Profile Hero Card */}
      <div className="px-4 sm:px-6 mb-6">
        <button
          type="button"
          onClick={() => setActivePanel('profile')}
          className="w-full wall-card p-4 flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors text-left wall-focus cursor-pointer"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-full bg-primary-soft text-primary-text flex items-center justify-center overflow-hidden border border-border shrink-0">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="t-title font-bold">{initials}</span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="t-body font-bold text-foreground truncate">{displayName}</h2>
              <p className="t-meta text-secondary truncate">{email}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="t-meta font-semibold bg-primary-soft text-primary-text px-2 py-0.5 rounded-lg">
                  {defaultCurrency}
                </span>
                {notifPrefs.pushEnabled && (
                  <span className="t-meta font-semibold bg-success-bg text-success px-2 py-0.5 rounded-lg">
                    Push On
                  </span>
                )}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-secondary shrink-0" />
        </button>
      </div>

      {/* Grouped Settings Sections */}
      <div className="px-4 sm:px-6 space-y-6">
        {/* Appearance / Theme Switcher */}
        <div className="space-y-2">
          <h4 className="t-meta font-semibold text-secondary ml-1">Appearance</h4>
          <div className="wall-card p-2 bg-card grid grid-cols-3 gap-2">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as { id: ThemePreference; label: string; icon: typeof Sun }[]
            ).map((opt) => {
              const Icon = opt.icon
              const isSelected = theme === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={cn(
                    'h-12 rounded-xl t-meta font-semibold flex items-center justify-center gap-2 transition-all wall-focus cursor-pointer',
                    isSelected
                      ? 'wall-btn-primary shadow-xs'
                      : 'text-secondary hover:bg-surface-hover hover:text-foreground'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Account & Preferences */}
        <div className="space-y-2">
          <h4 className="t-meta font-semibold text-secondary ml-1">
            Account &amp; Preferences
          </h4>
          <div className="wall-card overflow-hidden divide-y divide-border">
            <button
              type="button"
              onClick={() => setActivePanel('profile')}
              className="w-full px-4 min-h-[56px] flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors wall-focus cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary-soft flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-primary-text" />
                </div>
                <span className="t-body font-medium text-foreground truncate">Profile &amp; Exchange Rates</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <span className="t-meta font-semibold text-secondary">
                  {defaultCurrency} · {rateMode === 'manual' ? 'Manual' : 'Live'}
                </span>
                <ChevronRight className="w-4 h-4 text-secondary" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel('notifications')}
              className="w-full px-4 min-h-[56px] flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors wall-focus cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-danger-bg flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5 text-danger" />
                </div>
                <span className="t-body font-medium text-foreground truncate">iOS Notifications &amp; Alerts</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <span
                  className={cn(
                    't-meta font-semibold',
                    notifPrefs.pushEnabled ? 'text-success' : 'text-secondary'
                  )}
                >
                  {notifPrefs.pushEnabled ? 'On' : 'Off'}
                </span>
                <ChevronRight className="w-4 h-4 text-secondary" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel('categories')}
              className="w-full px-4 min-h-[56px] flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors wall-focus cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-warning/15 flex items-center justify-center">
                  <Tag className="w-5 h-5 text-warning" />
                </div>
                <span className="t-body font-medium text-foreground">Categories</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="t-meta font-semibold text-secondary tabular-nums">{categories.length}</span>
                <ChevronRight className="w-4 h-4 text-secondary" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel('security')}
              className="w-full px-4 min-h-[56px] flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors wall-focus cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-success-bg flex items-center justify-center">
                  <Shield className="w-5 h-5 text-success" />
                </div>
                <span className="t-body font-medium text-foreground">Security &amp; Password</span>
              </div>
              <ChevronRight className="w-4 h-4 text-secondary" />
            </button>
          </div>
        </div>

        {/* Data & Support */}
        <div className="space-y-2">
          <h4 className="t-meta font-semibold text-secondary ml-1">
            Data &amp; Support
          </h4>
          <div className="wall-card overflow-hidden divide-y divide-border">
            <button
              type="button"
              onClick={() => setActivePanel('data')}
              className="w-full px-4 min-h-[56px] flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors wall-focus cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-purple-500/15 flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5 text-purple-500" />
                </div>
                <span className="t-body font-medium text-foreground truncate">Data, Export &amp; Reset</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <span className="t-meta text-secondary font-medium tabular-nums">
                  {transactionCount} tx
                </span>
                <ChevronRight className="w-4 h-4 text-secondary" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel('help')}
              className="w-full px-4 min-h-[56px] flex items-center justify-between bg-card hover:bg-surface-hover/60 active:bg-surface-hover transition-colors wall-focus cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary-soft flex items-center justify-center shrink-0">
                  <HelpCircle className="w-5 h-5 text-primary-text" />
                </div>
                <span className="t-body font-medium text-foreground truncate">Help Center &amp; iPhone Shortcuts</span>
              </div>
              <ChevronRight className="w-4 h-4 text-secondary shrink-0 ml-2" />
            </button>
          </div>
        </div>

        {/* Log Out */}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[56px] wall-card px-4 flex items-center justify-center gap-2 bg-card hover:bg-danger-bg text-danger t-body font-bold transition-colors wall-focus cursor-pointer"
        >
          <LogOut className="w-5 h-5" />
          <span>Log Out</span>
        </button>

        <div className="text-center py-2">
          <p className="t-meta text-secondary font-medium">
            Wall Expense Tracker v1.2.0 · JWT Secured
          </p>
        </div>
      </div>

      {/* Shared Reusable Draggable iOS Bottom Sheet */}
      <DraggableBottomSheet
        isOpen={activePanel !== 'none'}
        onClose={() => setActivePanel('none')}
        title={
          activePanel === 'profile'
            ? 'Profile & Exchange Rates'
            : activePanel === 'notifications'
            ? 'iOS Notifications'
            : activePanel === 'categories'
            ? 'Manage Categories'
            : activePanel === 'security'
            ? 'Security'
            : activePanel === 'data'
            ? 'Data & Backup'
            : 'Help Center & Shortcuts'
        }
        bodyClassName="space-y-5"
      >
                {/* 1. PROFILE SHEET */}
                {activePanel === 'profile' && (
                  <form onSubmit={handleSaveProfile} className="space-y-5">
                    <div className="flex flex-col items-center py-2">
                      <div className="relative">
                        <div className="w-24 h-24 rounded-full bg-primary-soft text-primary-text flex items-center justify-center overflow-hidden border-2 border-card shadow-md">
                          {avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={avatarUrl}
                              alt={displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-2xl font-black">{initials}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center shadow-md active:scale-90 transition-transform"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />

                      <div className="flex items-center gap-3 mt-3">
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          className="text-xs font-bold text-primary"
                        >
                          {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
                        </button>
                        {avatarUrl && (
                          <button
                            type="button"
                            disabled={uploadingAvatar}
                            onClick={handleAvatarRemove}
                            className="text-xs font-bold text-danger flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-secondary mt-1">
                        Auto-compressed to ~15KB WebP in browser
                      </p>
                    </div>

                    <div className="wall-card overflow-hidden divide-y divide-border">
                      <div className="px-4 min-h-[52px] flex items-center justify-between gap-3 bg-card">
                        <span className="text-sm font-medium text-secondary shrink-0">Full Name</span>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your Name"
                          className="text-sm font-bold text-right outline-none bg-transparent min-w-0 flex-1 text-foreground"
                        />
                      </div>

                      <div className="px-4 min-h-[52px] flex items-center justify-between gap-3 bg-card">
                        <span className="text-sm font-medium text-secondary shrink-0">Email</span>
                        <span className="text-sm font-medium text-secondary truncate min-w-0 text-right">{email}</span>
                      </div>

                      <div className="px-4 min-h-[52px] flex items-center justify-between gap-3 bg-card">
                        <span className="text-sm font-medium text-secondary shrink-0">Default Currency</span>
                        <select
                          value={defaultCurrency}
                          onChange={(e) => setDefaultCurrency(e.target.value)}
                          className="text-sm font-bold text-primary-text outline-none bg-transparent text-right min-w-0 max-w-[180px] sm:max-w-none truncate"
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Multi-Currency Exchange Rate Configurator (Live API vs Manual Override) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between ml-1">
                        <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                          Exchange Rates
                        </span>
                        <button
                          type="button"
                          disabled={refreshingRates}
                          onClick={handleRefreshLiveRates}
                          className="text-[11px] font-bold text-primary flex items-center gap-1 active:opacity-70 disabled:opacity-40 cursor-pointer"
                        >
                          <RefreshCw
                            className={cn('w-3 h-3', refreshingRates && 'animate-spin')}
                          />
                          <span>{refreshingRates ? 'Refreshing...' : 'Fetch Live Rates'}</span>
                        </button>
                      </div>

                      <div className="wall-card p-4 bg-card space-y-3">
                        <div className="grid grid-cols-2 bg-surface-raised p-1 rounded-xl border border-border">
                          <button
                            type="button"
                            onClick={() => setRateMode('live')}
                            className={cn(
                              'min-h-[40px] py-2 rounded-lg text-xs font-bold transition-all cursor-pointer wall-focus',
                              rateMode === 'live'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'text-secondary hover:text-foreground'
                            )}
                          >
                            Live Market API
                          </button>
                          <button
                            type="button"
                            onClick={() => setRateMode('manual')}
                            className={cn(
                              'min-h-[40px] py-2 rounded-lg text-xs font-bold transition-all cursor-pointer wall-focus',
                              rateMode === 'manual'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'text-secondary hover:text-foreground'
                            )}
                          >
                            Manual Custom
                          </button>
                        </div>

                        {rateMode === 'live' ? (
                          <div className="bg-background/70 rounded-xl p-3 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-secondary font-medium">1 AED → INR</span>
                              <span className="font-black text-foreground">
                                ₹{Number(liveRates.INR || 23.15).toFixed(4)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-secondary font-medium">1 INR → AED</span>
                              <span className="font-black text-foreground">
                                AED {(1 / Number(liveRates.INR || 23.15)).toFixed(5)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-secondary font-medium">1 USD → AED</span>
                              <span className="font-black text-foreground">
                                AED {(1 / Number(liveRates.USD || 1 / 3.6725)).toFixed(4)}
                              </span>
                            </div>
                            <p className="text-[10px] text-secondary pt-1">
                              Cached for 6 hours via exchangerate-api.com. You can also override
                              the rate on any individual transfer.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-3 bg-background rounded-xl px-3.5 py-2.5">
                              <span className="text-xs font-bold text-secondary shrink-0">
                                1 AED = (INR)
                              </span>
                              <input
                                type="number"
                                step="any"
                                min="0.0001"
                                required
                                value={aedToInrInput}
                                onChange={(e) => setAedToInrInput(e.target.value)}
                                className="text-sm font-black text-right outline-none bg-transparent min-w-0 w-28"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-3 bg-background rounded-xl px-3.5 py-2.5">
                              <span className="text-xs font-bold text-secondary shrink-0">
                                1 USD = (AED)
                              </span>
                              <input
                                type="number"
                                step="any"
                                min="0.0001"
                                required
                                value={usdToAedInput}
                                onChange={(e) => setUsdToAedInput(e.target.value)}
                                className="text-sm font-black text-right outline-none bg-transparent min-w-0 w-28"
                              />
                            </div>
                            <p className="text-[10px] text-secondary px-1">
                              Used across Dashboard, Analytics, and as your default pre-filled
                              transfer rate.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="w-full bg-primary text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
                    >
                      {savingProfile ? 'Saving...' : 'Save Profile'}
                    </button>
                  </form>
                )}

                {/* 2. iOS NOTIFICATIONS SHEET */}
                {activePanel === 'notifications' && (
                  <div className="space-y-4">
                    {/* iOS Home Screen Install Banner (Required by Apple for iOS 16.4+ Web Push) */}
                    {isIOS && !isStandalone && (
                      <div className="ios-card p-4 bg-primary/5 border border-primary/20 space-y-2">
                        <div className="flex items-center gap-2 text-primary">
                          <Smartphone className="w-4 h-4 shrink-0" />
                          <p className="text-xs font-black uppercase tracking-wider">
                            iOS Home Screen Required
                          </p>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed">
                          Apple requires web apps on iPhone & iPad (iOS 16.4+) to be added to your
                          Home Screen to receive native lock-screen notifications:
                        </p>
                        <ol className="text-xs text-secondary space-y-1.5 pt-1">
                          <li className="flex items-center gap-2">
                            <Share className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>
                              1. Tap the Safari <strong>Share</strong> button below
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <PlusSquare className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>
                              2. Select <strong>Add to Home Screen</strong>
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Bell className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>3. Open Wall from your Home Screen and toggle Push on!</span>
                          </li>
                        </ol>
                      </div>
                    )}

                    {/* Device Status Pill */}
                    <div className="wall-card p-4 bg-card flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Sparkles className="w-4 h-4 text-primary-text shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {isStandalone
                              ? 'Standalone iOS / PWA App'
                              : isIOS
                                ? 'Running in Mobile Browser'
                                : 'Web Push Ready'}
                          </p>
                          <p className="text-[10px] text-secondary">
                            Permission: <strong className="capitalize">{permissionState}</strong>
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'text-[10px] font-black uppercase px-2.5 py-1 rounded-full shrink-0',
                          notifPrefs.pushEnabled
                            ? 'bg-success-bg text-success'
                            : 'bg-surface-raised text-secondary border border-border'
                        )}
                      >
                        {notifPrefs.pushEnabled ? 'Subscribed' : 'Inactive'}
                      </span>
                    </div>

                    {/* Master Push Toggle + Granular Controls */}
                    <div className="wall-card overflow-hidden divide-y divide-border">
                      <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-card">
                        <div className="min-w-0">
                          <p className="text-sm font-bold">Allow Push Notifications</p>
                          <p className="text-[11px] text-secondary leading-snug">
                            Native lock-screen &amp; banner alerts
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={notifBusy}
                          onClick={handleTogglePush}
                          className={cn(
                            'w-12 h-7 rounded-full transition-colors relative shrink-0 disabled:opacity-50 cursor-pointer wall-focus',
                            notifPrefs.pushEnabled ? 'bg-success' : 'bg-border-strong'
                          )}
                        >
                          <span
                            className={cn(
                              'absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform',
                              notifPrefs.pushEnabled ? 'right-1' : 'left-1'
                            )}
                          />
                        </button>
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-card">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">Transaction Alerts</p>
                          <p className="text-[11px] text-secondary leading-snug">
                            Notify when a new expense or income is logged
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateNotifPref({
                              transactionAlerts: !notifPrefs.transactionAlerts,
                            })
                          }
                          className={cn(
                            'w-12 h-7 rounded-full transition-colors relative shrink-0 cursor-pointer wall-focus',
                            notifPrefs.transactionAlerts ? 'bg-primary' : 'bg-border-strong'
                          )}
                        >
                          <span
                            className={cn(
                              'absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform',
                              notifPrefs.transactionAlerts ? 'right-1' : 'left-1'
                            )}
                          />
                        </button>
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-card">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">Large Expense Warning</p>
                          <p className="text-[11px] text-secondary leading-snug">
                            Alert when an expense exceeds threshold
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateNotifPref({
                              largeExpenseAlert: !notifPrefs.largeExpenseAlert,
                            })
                          }
                          className={cn(
                            'w-12 h-7 rounded-full transition-colors relative shrink-0 cursor-pointer wall-focus',
                            notifPrefs.largeExpenseAlert ? 'bg-primary' : 'bg-border-strong'
                          )}
                        >
                          <span
                            className={cn(
                              'absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform',
                              notifPrefs.largeExpenseAlert ? 'right-1' : 'left-1'
                            )}
                          />
                        </button>
                      </div>

                      {notifPrefs.largeExpenseAlert && (
                        <div className="px-4 py-3 flex items-center justify-between bg-surface-raised">
                          <span className="text-xs font-bold text-secondary">
                            Alert Threshold ({defaultCurrency})
                          </span>
                          <input
                            type="number"
                            min={1}
                            value={notifPrefs.largeExpenseThreshold}
                            onChange={(e) =>
                              setNotifPrefs((p) => ({
                                ...p,
                                largeExpenseThreshold: Number(e.target.value) || 0,
                              }))
                            }
                            onBlur={() =>
                              handleUpdateNotifPref({
                                largeExpenseThreshold: notifPrefs.largeExpenseThreshold,
                              })
                            }
                            className="w-24 text-right text-sm font-bold bg-card text-foreground border border-border rounded-lg px-2.5 py-1 outline-none"
                          />
                        </div>
                      )}

                      <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-card">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">Daily Log Reminder</p>
                          <p className="text-[11px] text-secondary leading-snug">
                            Evening reminder to record daily cash expenses
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateNotifPref({ dailyReminder: !notifPrefs.dailyReminder })
                          }
                          className={cn(
                            'w-12 h-7 rounded-full transition-colors relative shrink-0 cursor-pointer wall-focus',
                            notifPrefs.dailyReminder ? 'bg-primary' : 'bg-border-strong'
                          )}
                        >
                          <span
                            className={cn(
                              'absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform',
                              notifPrefs.dailyReminder ? 'right-1' : 'left-1'
                            )}
                          />
                        </button>
                      </div>

                      {notifPrefs.dailyReminder && (
                        <div className="px-4 py-3 flex items-center justify-between bg-surface-raised">
                          <span className="text-xs font-bold text-secondary">Reminder Time</span>
                          <input
                            type="time"
                            value={notifPrefs.dailyReminderTime}
                            onChange={(e) =>
                              handleUpdateNotifPref({ dailyReminderTime: e.target.value })
                            }
                            className="text-sm font-bold bg-card text-foreground border border-border rounded-lg px-2.5 py-1 outline-none"
                          />
                        </div>
                      )}

                      <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-card">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">Weekly Spending Summary</p>
                          <p className="text-[11px] text-secondary leading-snug">
                            Digest of top categories each week
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateNotifPref({ weeklyReport: !notifPrefs.weeklyReport })
                          }
                          className={cn(
                            'w-12 h-7 rounded-full transition-colors relative shrink-0 cursor-pointer wall-focus',
                            notifPrefs.weeklyReport ? 'bg-primary' : 'bg-border-strong'
                          )}
                        >
                          <span
                            className={cn(
                              'absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform',
                              notifPrefs.weeklyReport ? 'right-1' : 'left-1'
                            )}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Send Instant Test Notification */}
                    <button
                      type="button"
                      disabled={testingPush || !notifPrefs.pushEnabled}
                      onClick={handleSendTestPush}
                      className="w-full bg-primary text-white py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-40"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {testingPush ? 'Sending Test Push...' : 'Send Test Notification Now'}
                      </span>
                    </button>
                  </div>
                )}

                {/* 3. CATEGORIES MANAGER SHEET */}
                {activePanel === 'categories' && (
                  <div className="space-y-5">
                    <form onSubmit={handleAddCategory} className="wall-card p-4 bg-card space-y-3">
                      <p className="text-xs font-bold text-secondary uppercase tracking-wider">
                        Add Custom Category
                      </p>

                      <div className="grid grid-cols-2 bg-surface-raised p-1 rounded-xl border border-border">
                        {(['expense', 'income'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setNewCatType(t)}
                            className={cn(
                              'min-h-[38px] py-1.5 rounded-lg text-[11px] font-bold uppercase transition-all cursor-pointer wall-focus',
                              newCatType === t
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'text-secondary hover:text-foreground'
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        required
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="e.g. Groceries, Gym, Bonus"
                        className="w-full min-w-0 bg-surface-raised border border-border rounded-xl px-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-secondary/50 outline-none"
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {CATEGORY_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewCatColor(c)}
                              className={cn(
                                'w-8 h-8 rounded-full flex items-center justify-center transition-transform shrink-0 cursor-pointer wall-focus',
                                newCatColor === c && 'ring-2 ring-offset-2 ring-offset-card ring-primary scale-105'
                              )}
                              style={{ backgroundColor: c }}
                            >
                              {newCatColor === c && <Check className="w-3.5 h-3.5 text-white" />}
                            </button>
                          ))}
                        </div>
                        <button
                          type="submit"
                          disabled={savingCategory || !newCatName.trim()}
                          className="w-full sm:w-auto h-11 px-4 rounded-xl wall-btn-primary wall-focus text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{savingCategory ? 'Adding...' : 'Add Category'}</span>
                        </button>
                      </div>
                    </form>

                    {/* Custom Categories */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
                        Your Custom Categories ({customCategories.length})
                      </h4>
                      {customCategories.length === 0 ? (
                        <div className="wall-card p-4 bg-card text-center text-xs text-secondary">
                          No custom categories yet. Create one above!
                        </div>
                      ) : (
                        <div className="wall-card overflow-hidden divide-y divide-border">
                          {customCategories.map((cat) => (
                            <div
                              key={cat.id}
                              className="px-4 py-3 bg-card flex items-center justify-between"
                            >
                              <div className="flex items-center gap-3">
                                <span
                                  className="w-3.5 h-3.5 rounded-full"
                                  style={{ backgroundColor: cat.color || '#94A3B8' }}
                                />
                                <span className="text-sm font-medium">{cat.name}</span>
                                <span
                                  className={cn(
                                    'text-[9px] font-black uppercase px-2 py-0.5 rounded-full',
                                    cat.type === 'income'
                                      ? 'bg-success-bg text-success'
                                      : 'bg-danger-bg text-danger'
                                  )}
                                >
                                  {cat.type}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat)}
                                className="text-danger p-2 active:scale-90 transition-transform cursor-pointer wall-focus rounded-lg"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Built-in Categories */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
                        System Default Categories ({systemCategories.length})
                      </h4>
                      <div className="wall-card overflow-hidden divide-y divide-border">
                        {systemCategories.map((cat) => (
                          <div
                            key={cat.id}
                            className="px-4 py-2.5 bg-card flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: cat.color || '#94A3B8' }}
                              />
                              <span className="text-sm text-foreground/85">{cat.name}</span>
                            </div>
                            <span
                              className={cn(
                                'text-[9px] font-bold uppercase px-2 py-0.5 rounded-full',
                                cat.type === 'income'
                                  ? 'bg-success-bg text-success'
                                  : 'bg-surface-raised text-secondary border border-border'
                              )}
                            >
                              {cat.type}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. SECURITY SHEET */}
                {activePanel === 'security' && (
                  <div className="space-y-5">
                    <div className="wall-card p-4 bg-card flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-success-bg text-success flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold">JWT Cryptographic Auth Active</p>
                        <p className="text-[11px] text-secondary truncate">
                          Signed in as {email}
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleUpdatePassword} className="space-y-4">
                      <div className="wall-card overflow-hidden divide-y divide-border">
                        <div className="px-4 py-3.5 flex items-center bg-card">
                          <KeyRound className="w-4 h-4 text-secondary mr-3 shrink-0" />
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="New Password (min 6 characters)"
                            className="text-sm w-full outline-none bg-transparent text-foreground"
                          />
                        </div>
                        <div className="px-4 py-3.5 flex items-center bg-card">
                          <KeyRound className="w-4 h-4 text-secondary mr-3 shrink-0" />
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm New Password"
                            className="text-sm w-full outline-none bg-transparent text-foreground"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={savingPassword || !newPassword}
                        className="w-full h-12 rounded-2xl wall-btn-primary wall-focus font-bold cursor-pointer"
                      >
                        {savingPassword ? 'Updating Password...' : 'Update Password'}
                      </button>
                    </form>

                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={signingOutAll}
                        onClick={handleSignOutAllDevices}
                        className="w-full wall-card p-4 bg-card hover:bg-danger-bg text-danger text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer wall-focus"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>
                          {signingOutAll
                            ? 'Revoking All Sessions...'
                            : 'Sign Out From All Devices'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 5. DATA, EXPORT & RESET SHEET */}
                {activePanel === 'data' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="wall-card p-4 bg-card text-center">
                        <p className="text-2xl font-black text-primary-text tabular-nums">{accountCount}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary mt-0.5">
                          Active Accounts
                        </p>
                      </div>
                      <div className="wall-card p-4 bg-card text-center">
                        <p className="text-2xl font-black text-foreground tabular-nums">{transactionCount}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary mt-0.5">
                          Transactions
                        </p>
                      </div>
                    </div>

                    <div className="wall-card overflow-hidden divide-y divide-border">
                      <button
                        type="button"
                        disabled={exportingCsv}
                        onClick={handleExportCsv}
                        className="w-full px-4 py-4 bg-card hover:bg-surface-hover flex items-center justify-between transition-colors cursor-pointer wall-focus"
                      >
                        <div className="flex items-center gap-3">
                          <Download className="w-5 h-5 text-primary-text" />
                          <div className="text-left">
                            <p className="text-sm font-bold">Export Transactions to CSV</p>
                            <p className="text-[11px] text-secondary">
                              Download full history for Excel or backup
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-secondary" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActivePanel('none')
                          openImportTransactions()
                        }}
                        className="w-full px-4 py-4 bg-card hover:bg-surface-hover flex items-center justify-between transition-colors cursor-pointer wall-focus"
                      >
                        <div className="flex items-center gap-3">
                          <Upload className="w-5 h-5 text-success" />
                          <div className="text-left">
                            <p className="text-sm font-bold">Bulk Import CSV</p>
                            <p className="text-[11px] text-secondary">
                              Upload transactions using CSV template
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-secondary" />
                      </button>
                    </div>

                    <div className="space-y-2 pt-2">
                      <h4 className="text-[10px] font-bold text-danger uppercase tracking-widest ml-1">
                        Danger Zone (Keeps Auth &amp; Profile)
                      </h4>
                      <div className="wall-card overflow-hidden divide-y divide-border">
                        <button
                          type="button"
                          disabled={clearingData}
                          onClick={() => setConfirmClearTx(true)}
                          className="w-full px-4 py-3.5 bg-card hover:bg-danger-bg text-danger text-sm font-bold flex items-center justify-between transition-colors cursor-pointer wall-focus"
                        >
                          <span>Clear All Transactions</span>
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={clearingData}
                          onClick={() => setConfirmResetAll(true)}
                          className="w-full px-4 py-3.5 bg-card hover:bg-danger-bg text-danger text-sm font-bold flex items-center justify-between gap-3 text-left transition-colors cursor-pointer wall-focus"
                        >
                          <span className="leading-snug">Reset Accounts, Transactions &amp; Custom Categories</span>
                          <Trash2 className="w-4 h-4 shrink-0" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. HELP CENTER & iPHONE SHORTCUTS SHEET */}
                {activePanel === 'help' && (
                  <div className="space-y-5">
                    <ShortcutsGuideSection onToast={showToast} />

                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
                        Frequently Asked Questions
                      </h4>
                      <div className="wall-card overflow-hidden divide-y divide-border">
                        {[
                          {
                            q: 'How do I enable iOS Lock-Screen Push Notifications?',
                            a: 'Open Wall in Safari on iPhone/iPad (iOS 16.4+), tap Share → Add to Home Screen, then launch Wall from your Home Screen. Go to Settings → iOS Notifications and toggle "Allow Push Notifications" on.',
                          },
                          {
                            q: 'How do swipe gestures work on Accounts & Transactions?',
                            a: 'Swipe any account or transaction card to the right to reveal Edit, or swipe left to reveal Delete.',
                          },
                          {
                            q: 'How are uploaded profile pictures & bank logos stored?',
                            a: 'Photos and logos are resized and compressed in your browser to crisp ~15KB WebP images and stored directly in your account — no external storage buckets needed.',
                          },
                          {
                            q: 'How do multi-currency transfers update balances?',
                            a: 'A PostgreSQL trigger automatically deducts the source amount from your origin account and credits the converted transfer amount to your destination account.',
                          },
                        ].map((faq, idx) => (
                          <div key={idx} className="bg-card">
                            <button
                              type="button"
                              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-surface-hover/50 transition-colors cursor-pointer wall-focus"
                            >
                              <span className="text-sm font-bold pr-3">{faq.q}</span>
                              <ChevronRight
                                className={cn(
                                  'w-4 h-4 text-secondary shrink-0 transition-transform',
                                  openFaq === idx && 'rotate-90'
                                )}
                              />
                            </button>
                            {openFaq === idx && (
                              <p className="px-4 pb-4 text-xs text-secondary leading-relaxed">
                                {faq.a}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <a
                      href="mailto:support@wall-tracker.local?subject=Wall%20Support%20Request"
                      className="w-full wall-card p-4 bg-card hover:bg-surface-hover flex items-center justify-center gap-2 text-primary-text font-bold text-sm transition-colors wall-focus"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Contact Support</span>
                    </a>
                  </div>
                )}
      </DraggableBottomSheet>

      {/* Confirm Clear Transactions */}
      <ConfirmDialog
        isOpen={confirmClearTx}
        onClose={() => setConfirmClearTx(false)}
        onConfirm={performClearTransactions}
        title="Clear All Transactions?"
        description="This permanently deletes all your transactions and restores account balances. Your accounts and profile will remain intact."
        confirmText="Clear Transactions"
        cancelText="Cancel"
        variant="danger"
      />

      {/* Confirm Full Financial Reset */}
      <ConfirmDialog
        isOpen={confirmResetAll}
        onClose={() => setConfirmResetAll(false)}
        onConfirm={performResetAllData}
        title="Reset Financial Data?"
        description="This deletes all transactions, accounts, and custom categories while preserving your login & profile."
        confirmText="Reset Everything"
        cancelText="Cancel"
        variant="danger"
      />
    </div>
  )
}
