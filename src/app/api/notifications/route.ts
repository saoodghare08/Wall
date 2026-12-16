import { NextResponse } from 'next/server'
import * as webpush from 'web-push'
import { getVerifiedUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

interface StoredPushSubscription {
  endpoint: string
  expirationTime?: number | null
  keys: {
    p256dh: string
    auth: string
  }
  userAgent?: string
  createdAt?: string
}

export interface NotificationPreferences {
  pushEnabled: boolean
  transactionAlerts: boolean
  dailyReminder: boolean
  dailyReminderTime: string
  weeklyReport: boolean
  largeExpenseAlert: boolean
  largeExpenseThreshold: number
}

const DEFAULT_PREFS: NotificationPreferences = {
  pushEnabled: false,
  transactionAlerts: true,
  dailyReminder: false,
  dailyReminderTime: '20:00',
  weeklyReport: true,
  largeExpenseAlert: true,
  largeExpenseThreshold: 500,
}

function configureWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT || 'mailto:support@wall-tracker.local'

  if (!publicKey || !privateKey) {
    return false
  }

  webpush.setVapidDetails(subject, publicKey, privateKey)
  return true
}

export async function GET() {
  const user = await getVerifiedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const meta = userData?.user?.user_metadata || {}

  return NextResponse.json({
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
    preferences: { ...DEFAULT_PREFS, ...(meta.notification_preferences || {}) },
    subscriptionCount: Array.isArray(meta.push_subscriptions) ? meta.push_subscriptions.length : 0,
  })
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { action } = body as {
      action: 'subscribe' | 'unsubscribe' | 'preferences' | 'test' | 'notify_transaction'
      subscription?: StoredPushSubscription
      endpoint?: string
      preferences?: Partial<NotificationPreferences>
      payload?: { title?: string; body?: string; url?: string; tag?: string }
    }

    const supabase = await createClient()
    const { data: userData, error: userErr } = await supabase.auth.getUser()
    if (userErr || !userData?.user) {
      return NextResponse.json({ error: 'Could not read user metadata' }, { status: 500 })
    }

    const meta = userData.user.user_metadata || {}
    const existingSubs: StoredPushSubscription[] = Array.isArray(meta.push_subscriptions)
      ? meta.push_subscriptions
      : []
    const currentPrefs: NotificationPreferences = {
      ...DEFAULT_PREFS,
      ...(meta.notification_preferences || {}),
    }

    if (action === 'subscribe') {
      if (!body.subscription?.endpoint || !body.subscription?.keys?.p256dh || !body.subscription?.keys?.auth) {
        return NextResponse.json({ error: 'Invalid push subscription' }, { status: 400 })
      }

      const filtered = existingSubs.filter((s) => s.endpoint !== body.subscription!.endpoint)
      const updatedSubs: StoredPushSubscription[] = [
        ...filtered,
        {
          ...body.subscription,
          createdAt: new Date().toISOString(),
        },
      ].slice(-5) // keep up to 5 devices per user

      const updatedPrefs = { ...currentPrefs, pushEnabled: true }

      const { error } = await supabase.auth.updateUser({
        data: {
          push_subscriptions: updatedSubs,
          notification_preferences: updatedPrefs,
        },
      })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        preferences: updatedPrefs,
        subscriptionCount: updatedSubs.length,
      })
    }

    if (action === 'unsubscribe') {
      const updatedSubs = body.endpoint
        ? existingSubs.filter((s) => s.endpoint !== body.endpoint)
        : []
      const updatedPrefs = {
        ...currentPrefs,
        pushEnabled: updatedSubs.length > 0 ? currentPrefs.pushEnabled : false,
      }

      const { error } = await supabase.auth.updateUser({
        data: {
          push_subscriptions: updatedSubs,
          notification_preferences: updatedPrefs,
        },
      })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        preferences: updatedPrefs,
        subscriptionCount: updatedSubs.length,
      })
    }

    if (action === 'preferences') {
      const updatedPrefs: NotificationPreferences = {
        ...currentPrefs,
        ...(body.preferences || {}),
      }

      const { error } = await supabase.auth.updateUser({
        data: {
          notification_preferences: updatedPrefs,
        },
      })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({ success: true, preferences: updatedPrefs })
    }

    if (action === 'test' || action === 'notify_transaction') {
      if (!configureWebPush()) {
        return NextResponse.json(
          { error: 'Web Push VAPID keys are not configured on the server.' },
          { status: 500 }
        )
      }

      if (existingSubs.length === 0) {
        return NextResponse.json(
          { error: 'No active iOS/Web Push device subscription found. Enable Push Notifications first.' },
          { status: 400 }
        )
      }

      if (action === 'notify_transaction') {
        if (!currentPrefs.pushEnabled) {
          return NextResponse.json({ skipped: true })
        }
        const txType = (body as { txType?: string }).txType
        const txAmount = Number((body as { txAmount?: number }).txAmount || 0)
        const isLargeExpense =
          txType === 'expense' &&
          currentPrefs.largeExpenseAlert &&
          txAmount >= currentPrefs.largeExpenseThreshold

        if (!currentPrefs.transactionAlerts && !isLargeExpense) {
          return NextResponse.json({ skipped: true })
        }

        if (isLargeExpense && body.payload) {
          body.payload.title = `⚠️ Large ${body.payload.title || 'Expense'}`
        }
      }

      const notificationPayload = JSON.stringify({
        title: body.payload?.title || 'Wall Expense Tracker',
        body:
          body.payload?.body ||
          'iOS & Web Push Notifications are active! You will receive alerts right on your lock screen.',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        url: body.payload?.url || '/dashboard',
        tag: body.payload?.tag || 'wall-notification',
      })

      const validSubs: StoredPushSubscription[] = []
      let sentCount = 0

      await Promise.all(
        existingSubs.map(async (sub) => {
          try {
            await webpush.sendNotification(sub, notificationPayload)
            validSubs.push(sub)
            sentCount += 1
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode
            // Keep subscription unless APNs/FCM says 404/410 (expired/unsubscribed)
            if (statusCode !== 404 && statusCode !== 410) {
              validSubs.push(sub)
            }
          }
        })
      )

      if (validSubs.length !== existingSubs.length) {
        await supabase.auth.updateUser({
          data: { push_subscriptions: validSubs },
        })
      }

      if (sentCount === 0) {
        return NextResponse.json(
          { error: 'Delivery failed or device subscription expired. Please toggle Push Notifications off and on.' },
          { status: 400 }
        )
      }

      return NextResponse.json({ success: true, sentCount })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Notification operation failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
