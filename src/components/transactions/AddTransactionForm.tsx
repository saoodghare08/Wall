'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn, formatCurrency } from '@/lib/utils'
import { ArrowRight, Calendar, ChevronRight, X, Wallet } from 'lucide-react'

type TransactionType = 'expense' | 'income' | 'transfer'

interface Account {
  id: string
  name: string
  currency: string
  balance: number
}

interface Category {
  id: string
  name: string
  icon: string
  color: string
}

export function AddTransactionForm({ 
  accounts, 
  categories 
}: { 
  accounts: Account[], 
  categories: Category[] 
}) {
  const router = useRouter()
  const supabase = createClient()
  
  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id || '')
  const [targetAccountId, setTargetAccountId] = useState(accounts[1]?.id || '')
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(false)

  // Derived state
  const selectedAccount = accounts.find(a => a.id === selectedAccountId)
  const targetAccount = accounts.find(a => a.id === targetAccountId)
  const isCrossCurrency = type === 'transfer' && selectedAccount?.currency !== targetAccount?.currency

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid amount')
      setLoading(false)
      return
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const txData: any = {
      user_id: user.id,
      type,
      amount: numAmount,
      account_id: selectedAccountId,
      note,
      date,
    }

    if (type === 'transfer') {
      txData.transfer_to_account_id = targetAccountId
      // For now, use a 1:1 or mock rate if cross-currency
      // In a full impl, we'd fetch this from the cache/API
      txData.transfer_amount = isCrossCurrency ? numAmount * 22.5 : numAmount
      txData.exchange_rate = isCrossCurrency ? 22.5 : 1
    } else {
      txData.category_id = categoryId
    }

    const { error } = await supabase.from('transactions').insert(txData)

    if (error) {
      console.error('Add Transaction Error:', error)
      alert(`Error: ${error.message}`)
      setLoading(false)
    } else {
      router.push('/dashboard')
      router.refresh()
    }
  }

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
        <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <Wallet className="w-10 h-10 text-secondary" />
        </div>
        <h3 className="text-lg font-bold">No Accounts Found</h3>
        <p className="text-secondary text-sm mt-2 mb-6">
          You need to add at least one bank or cash account before you can track transactions.
        </p>
        <button 
          onClick={() => router.push('/accounts')}
          className="bg-primary text-white px-6 py-3 rounded-xl font-bold active:scale-95 transition-transform"
        >
          Add My First Account
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col min-h-[calc(100vh-100px)]">
      {/* Header with Type Selector */}
      <div className="bg-white px-6 py-4 flex items-center justify-between border-b border-border">
        <button type="button" onClick={() => router.back()} className="text-primary font-medium">Cancel</button>
        <div className="flex bg-background p-1 rounded-lg">
          {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={cn(
                "px-3 py-1.5 rounded-md text-[10px] font-bold capitalize transition-all active:scale-95",
                type === t ? "bg-white shadow-sm text-foreground" : "text-secondary"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <button 
          type="submit" 
          disabled={loading || !amount}
          className="text-primary font-bold disabled:opacity-30"
        >
          Done
        </button>
      </div>

      {/* Large Amount Input */}
      <div className="bg-white py-8 px-6 text-center border-b border-border">
        <p className="text-secondary text-[10px] font-bold uppercase tracking-widest mb-1">Amount</p>
        <div className="flex items-center justify-center space-x-1">
          <span className="text-xl font-bold text-secondary">{selectedAccount?.currency}</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            step="0.01"
            autoFocus
            className="text-5xl font-bold w-full max-w-[180px] outline-none placeholder:text-gray-200"
          />
        </div>
      </div>

      {/* Form Fields */}
      <div className="p-4 space-y-3">
        <div className="ios-card overflow-hidden">
          {/* Account Selector */}
          <div className="px-4 py-3.5 flex items-center justify-between border-b border-border bg-white active:bg-gray-50 transition-colors">
            <span className="text-sm font-medium text-secondary">Account</span>
            <select 
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="text-sm font-bold outline-none bg-transparent"
            >
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
            </select>
          </div>

          {/* Target Account for Transfers */}
          {type === 'transfer' && (
            <div className="px-4 py-3.5 flex items-center justify-between border-b border-border bg-white animate-in slide-in-from-top-1 transition-colors">
              <span className="text-sm font-medium text-secondary">To Account</span>
              <select 
                value={targetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
                className="text-sm font-bold outline-none bg-transparent text-primary appearance-none text-right"
              >
                {accounts.filter(a => a.id !== selectedAccountId).map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
                ))}
              </select>
            </div>
          )}

          {/* Category Selector (Hidden for transfers) */}
          {type !== 'transfer' && (
            <div className="px-4 py-3.5 flex items-center justify-between border-b border-border bg-white active:bg-gray-50 transition-colors">
              <span className="text-sm font-medium text-secondary">Category</span>
              <select 
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="text-sm font-bold outline-none bg-transparent appearance-none text-right"
              >
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}

          {/* Date Picker */}
          <div className="px-4 py-3.5 flex items-center justify-between border-b border-border bg-white active:bg-gray-50 transition-colors">
            <span className="text-sm font-medium text-secondary">Date</span>
            <input 
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-sm font-bold outline-none bg-transparent text-right"
            />
          </div>

          {/* Note Input */}
          <div className="px-4 py-3.5 flex items-center bg-white">
            <span className="text-sm font-medium text-secondary w-20">Note</span>
            <input 
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a description..."
              className="text-sm w-full outline-none bg-transparent text-right"
            />
          </div>
        </div>

        {/* Transfer Preview */}
        {type === 'transfer' && isCrossCurrency && amount && (
          <div className="ios-card p-4 bg-primary/5 border border-primary/10 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-primary uppercase tracking-widest">Rate (Mock)</p>
                <p className="text-sm font-bold">1 {selectedAccount?.currency} = 22.5 {targetAccount?.currency}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-primary uppercase tracking-widest">They Receive</p>
                <p className="text-lg font-bold text-primary">
                  {formatCurrency(parseFloat(amount) * 22.5, targetAccount?.currency)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </form>
  )
}
