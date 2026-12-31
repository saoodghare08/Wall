'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Landmark, Wallet, CreditCard, Banknote, Check } from 'lucide-react'
import { AccountIconPicker } from './AccountIconPicker'
import { DEFAULT_TYPE_ICON_NAME } from './accountIcons'

const accountTypes = [
  { id: 'bank', name: 'Bank', icon: Landmark },
  { id: 'cash', name: 'Cash', icon: Banknote },
  { id: 'credit_card', name: 'Credit Card', icon: CreditCard },
  { id: 'savings', name: 'Savings', icon: Wallet },
]

const colors = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#64748B',
  '#0EA5E9',
]

export interface EditableAccount {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  icon?: string | null
  is_default: boolean
}

interface EditAccountFormProps {
  account: EditableAccount
  onSuccess?: () => void
  onCancel?: () => void
}

export function EditAccountForm({ account, onSuccess, onCancel }: EditAccountFormProps) {
  const router = useRouter()
  const supabase = createClient()

  const [name, setName] = useState(account.name)
  const [type, setType] = useState(account.type)
  const [icon, setIcon] = useState(
    account.icon || DEFAULT_TYPE_ICON_NAME[account.type] || 'Landmark'
  )
  const [balance, setBalance] = useState(account.balance.toString())
  const [currency, setCurrency] = useState(account.currency)
  const [color, setColor] = useState(account.color)
  const [isDefault, setIsDefault] = useState(account.is_default)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg(null)

    const numBalance = parseFloat(balance) || 0

    if (isDefault && !account.is_default) {
      const { data: claimsData } = await supabase.auth.getClaims()
      const userId = claimsData?.claims?.sub
      if (userId) {
        await supabase
          .from('accounts')
          .update({ is_default: false })
          .eq('user_id', userId)
          .neq('id', account.id)
      }
    }

    const { error } = await supabase
      .from('accounts')
      .update({
        name: name.trim(),
        type,
        icon,
        balance: numBalance,
        currency,
        color,
        is_default: isDefault,
      })
      .eq('id', account.id)

    if (error) {
      setErrorMsg(error.message)
      setLoading(false)
    } else {
      setLoading(false)
      if (onSuccess) {
        onSuccess()
      } else {
        router.push('/accounts')
      }
      router.refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="wall-card overflow-hidden divide-y divide-border">
        <label className="px-4 min-h-[52px] flex items-center justify-between gap-4 bg-card">
          <span className="t-meta font-medium text-secondary shrink-0">Account Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. DIB or SBI"
            className="t-body min-w-0 flex-1 outline-none bg-transparent text-right font-semibold text-foreground placeholder:text-secondary/50"
          />
        </label>

        <div className="px-4 min-h-[52px] flex items-center justify-between gap-4 bg-card">
          <span className="t-meta font-medium text-secondary shrink-0">Balance</span>
          <div className="flex items-center justify-end min-w-0 flex-1 gap-2">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              aria-label="Account currency"
              className="h-9 t-meta font-semibold bg-surface-raised border border-border px-2.5 rounded-xl outline-none shrink-0 wall-focus"
            >
              <option value="AED">AED</option>
              <option value="INR">INR</option>
              <option value="USD">USD</option>
            </select>
            <input
              type="number"
              required
              step="0.01"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="0.00"
              className="t-body tabular-nums min-w-0 w-full outline-none bg-transparent text-right font-semibold text-foreground placeholder:text-secondary/50"
            />
          </div>
        </div>

        <div className="p-4 bg-card">
          <p className="t-meta font-semibold text-secondary mb-3">Account Type</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {accountTypes.map((t) => {
              const Icon = t.icon
              const isSelected = type === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={cn(
                    'min-h-[64px] flex flex-col items-center justify-center p-3 rounded-2xl border transition-all active:scale-95 wall-focus cursor-pointer',
                    isSelected
                      ? 'bg-primary-soft border-primary text-primary-text'
                      : 'bg-surface-raised border-border text-secondary hover:bg-surface-hover'
                  )}
                >
                  <Icon className="w-5 h-5 mb-1" />
                  <span className="t-meta font-semibold">{t.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <AccountIconPicker value={icon} color={color} onChange={setIcon} />

        <div className="p-4 bg-card">
          <p className="t-meta font-semibold text-secondary mb-3">Card Color</p>
          <div className="flex flex-wrap gap-3">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Select color ${c}`}
                className={cn(
                  'w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-90 wall-focus cursor-pointer',
                  color === c && 'ring-2 ring-offset-2 ring-offset-card ring-primary'
                )}
                style={{ backgroundColor: c }}
              >
                {color === c && <Check className="w-5 h-5 text-white" />}
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 min-h-[56px] flex items-center justify-between gap-4 bg-card">
          <span className="t-meta font-medium text-secondary">Set as Default</span>
          <button
            type="button"
            role="switch"
            aria-checked={isDefault}
            onClick={() => setIsDefault(!isDefault)}
            className={cn(
              'w-12 h-7 rounded-full transition-colors relative shrink-0 wall-focus cursor-pointer',
              isDefault ? 'bg-primary' : 'bg-border-strong'
            )}
          >
            <span
              className={cn(
                'absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform',
                isDefault ? 'right-1' : 'left-1'
              )}
            />
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="t-meta font-semibold text-danger text-center px-2">{errorMsg}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full h-12 px-6 rounded-2xl wall-btn-primary wall-focus t-body font-semibold shadow-sm cursor-pointer"
      >
        {loading ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  )
}
