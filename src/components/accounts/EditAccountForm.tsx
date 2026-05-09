'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Landmark, Wallet, CreditCard, Banknote, Check } from 'lucide-react'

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

interface Account {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  is_default: boolean
}

export function EditAccountForm({ account }: { account: Account }) {
  const router = useRouter()
  const supabase = createClient()
  
  const [name, setName] = useState(account.name)
  const [type, setType] = useState(account.type)
  const [balance, setBalance] = useState(account.balance.toString())
  const [currency, setCurrency] = useState(account.currency)
  const [color, setColor] = useState(account.color)
  const [isDefault, setIsDefault] = useState(account.is_default)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const numBalance = parseFloat(balance) || 0

    const { error } = await supabase
      .from('accounts')
      .update({
        name,
        type,
        balance: numBalance,
        currency,
        color,
        is_default: isDefault
      })
      .eq('id', account.id)

    if (error) {
      alert(error.message)
      setLoading(false)
    } else {
      router.push('/accounts')
      router.refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="ios-card overflow-hidden">
        {/* Name Input */}
        <div className="px-4 py-3.5 flex items-center bg-white border-b border-border">
          <span className="text-sm font-medium text-secondary w-24">Account Name</span>
          <input 
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Salary Account"
            className="text-sm w-full outline-none bg-transparent text-right font-bold"
          />
        </div>

        {/* Balance Input */}
        <div className="px-4 py-3.5 flex items-center bg-white border-b border-border">
          <span className="text-sm font-medium text-secondary w-24">Balance</span>
          <div className="flex items-center justify-end w-full space-x-2">
            <select 
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="text-xs font-bold bg-gray-100 px-2 py-1 rounded outline-none"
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
              className="text-sm w-full outline-none bg-transparent text-right font-bold"
            />
          </div>
        </div>

        {/* Type Selector */}
        <div className="px-4 py-4 bg-white border-b border-border">
          <p className="text-xs font-bold text-secondary uppercase tracking-widest mb-3">Account Type</p>
          <div className="grid grid-cols-4 gap-2">
            {accountTypes.map((t) => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={cn(
                    "flex flex-col items-center justify-center p-3 rounded-xl border transition-all active:scale-95",
                    type === t.id 
                      ? "bg-primary/5 border-primary text-primary" 
                      : "bg-white border-border text-secondary"
                  )}
                >
                  <Icon className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-bold">{t.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Color Selector */}
        <div className="px-4 py-4 bg-white border-b border-border">
          <p className="text-xs font-bold text-secondary uppercase tracking-widest mb-3">Card Color</p>
          <div className="flex flex-wrap gap-3">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90",
                  color === c && "ring-2 ring-offset-2 ring-primary"
                )}
                style={{ backgroundColor: c }}
              >
                {color === c && <Check className="w-4 h-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        {/* Default Toggle */}
        <div className="px-4 py-3.5 flex items-center justify-between bg-white">
          <span className="text-sm font-medium text-secondary">Set as Default</span>
          <button 
            type="button"
            onClick={() => setIsDefault(!isDefault)}
            className={cn(
              "w-12 h-6 rounded-full transition-colors relative",
              isDefault ? "bg-primary" : "bg-gray-200"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 bg-white rounded-full transition-transform",
              isDefault ? "right-1" : "left-1"
            )} />
          </button>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex-1 bg-gray-100 text-secondary py-4 rounded-2xl font-bold active:scale-95 transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-2 bg-primary text-white py-4 px-8 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}
