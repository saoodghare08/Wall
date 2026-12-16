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
  '#3B82F6', // Blue
  '#10B981', // Green
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#64748B', // Slate
  '#000000', // Black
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
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="ios-card overflow-hidden">
        {/* Name Input */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-white border-b border-border">
          <span className="text-sm font-medium text-secondary shrink-0">Account Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Salary Account"
            className="text-sm min-w-0 flex-1 outline-none bg-transparent text-right font-bold"
          />
        </div>

        {/* Balance Input */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-white border-b border-border">
          <span className="text-sm font-medium text-secondary shrink-0">Balance</span>
          <div className="flex items-center justify-end min-w-0 flex-1 space-x-2">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="text-xs font-bold bg-gray-100 px-2 py-1 rounded outline-none shrink-0"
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
              className="text-sm min-w-0 w-full outline-none bg-transparent text-right font-bold"
            />
          </div>
        </div>

        {/* Type Selector */}
        <div className="px-4 py-4 bg-white border-b border-border">
          <p className="text-xs font-bold text-secondary uppercase tracking-widest mb-3">
            Account Type
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {accountTypes.map((t) => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={cn(
                    'flex flex-col items-center justify-center p-3 rounded-xl border transition-all active:scale-95',
                    type === t.id
                      ? 'bg-primary/5 border-primary text-primary'
                      : 'bg-white border-border text-secondary'
                  )}
                >
                  <Icon className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-bold">{t.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Icon Picker (Preset Vector Icons + Upload Custom Bank Logo to /public/uploads/accounts) */}
        <AccountIconPicker value={icon} color={color} onChange={setIcon} />

        {/* Color Selector */}
        <div className="px-4 py-4 bg-white border-b border-border">
          <p className="text-xs font-bold text-secondary uppercase tracking-widest mb-3">
            Card Color
          </p>
          <div className="flex flex-wrap gap-3">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90',
                  color === c && 'ring-2 ring-offset-2 ring-primary'
                )}
                style={{ backgroundColor: c }}
              >
                {color === c && <Check className="w-4 h-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        {/* Default Toggle */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-white">
          <span className="text-sm font-medium text-secondary">Set as Default</span>
          <button
            type="button"
            onClick={() => setIsDefault(!isDefault)}
            className={cn(
              'w-12 h-7 rounded-full transition-colors relative shrink-0',
              isDefault ? 'bg-primary' : 'bg-gray-200'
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
        <p className="text-xs font-bold text-danger text-center px-2">{errorMsg}</p>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => (onCancel ? onCancel() : router.back())}
          className="flex-1 bg-gray-100 text-secondary py-3.5 rounded-2xl font-bold active:scale-95 transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-2 bg-primary text-white py-3.5 px-6 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}
