'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Landmark, Wallet, CreditCard, Banknote, Check } from 'lucide-react'
import { AccountIconPicker } from './AccountIconPicker'
import { DEFAULT_TYPE_ICON_NAME, isCustomImageIcon } from './accountIcons'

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

interface AddAccountFormProps {
  onSuccess?: () => void
}

export function AddAccountForm({ onSuccess }: AddAccountFormProps = {}) {
  const router = useRouter()
  const supabase = createClient()

  const [name, setName] = useState('')
  const [type, setType] = useState('bank')
  const [icon, setIcon] = useState(DEFAULT_TYPE_ICON_NAME.bank)
  const [hasCustomPickedIcon, setHasCustomPickedIcon] = useState(false)
  const [balance, setBalance] = useState('')
  const [currency, setCurrency] = useState('AED')
  const [color, setColor] = useState(colors[0])
  const [isDefault, setIsDefault] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleTypeSelect = (nextType: string) => {
    setType(nextType)
    if (!hasCustomPickedIcon && !isCustomImageIcon(icon)) {
      setIcon(DEFAULT_TYPE_ICON_NAME[nextType] || 'Wallet')
    }
  }

  const handleIconChange = (nextIcon: string) => {
    setIcon(nextIcon)
    setHasCustomPickedIcon(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg(null)

    const numBalance = parseFloat(balance) || 0

    const { data: claimsData } = await supabase.auth.getClaims()
    const userId = claimsData?.claims?.sub
    if (!userId) {
      setLoading(false)
      return
    }

    if (isDefault) {
      await supabase
        .from('accounts')
        .update({ is_default: false })
        .eq('user_id', userId)
        .eq('is_default', true)
    }

    const { error } = await supabase.from('accounts').insert({
      user_id: userId,
      name: name.trim(),
      type,
      icon,
      balance: numBalance,
      currency,
      color,
      is_default: isDefault,
    })

    if (error) {
      setErrorMsg(error.message)
      setLoading(false)
    } else {
      setName('')
      setBalance('')
      setIcon(DEFAULT_TYPE_ICON_NAME.bank)
      setHasCustomPickedIcon(false)
      setIsDefault(false)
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
                  onClick={() => handleTypeSelect(t.id)}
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
        <AccountIconPicker value={icon} color={color} onChange={handleIconChange} />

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

        {/* Default Account Toggle */}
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

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-primary text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
      >
        {loading ? 'Creating...' : 'Create Account'}
      </button>
    </form>
  )
}
