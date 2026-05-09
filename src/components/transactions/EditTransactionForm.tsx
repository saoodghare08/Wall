'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn, formatCurrency } from '@/lib/utils'
import { ArrowLeft } from 'lucide-react'

type TransactionType = 'expense' | 'income' | 'transfer'

export function EditTransactionForm({ 
  transaction,
  accounts, 
  categories 
}: { 
  transaction: any,
  accounts: any[], 
  categories: any[] 
}) {
  const router = useRouter()
  const supabase = createClient()
  
  const [type, setType] = useState<TransactionType>(transaction.type)
  const [amount, setAmount] = useState(transaction.amount.toString())
  const [selectedAccountId, setSelectedAccountId] = useState(transaction.account_id)
  const [targetAccountId, setTargetAccountId] = useState(transaction.transfer_to_account_id || '')
  const [categoryId, setCategoryId] = useState(transaction.category_id || '')
  const [note, setNote] = useState(transaction.note || '')
  const [date, setDate] = useState(transaction.date)
  const [loading, setLoading] = useState(false)

  const selectedAccount = accounts.find(a => a.id === selectedAccountId)
  const targetAccount = accounts.find(a => a.id === targetAccountId)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid amount')
      setLoading(false)
      return
    }

    const updateData: any = {
      type,
      amount: numAmount,
      account_id: selectedAccountId,
      note,
      date,
    }

    if (type === 'transfer') {
      updateData.transfer_to_account_id = targetAccountId
      updateData.transfer_amount = transaction.transfer_amount // Simplified for edit
      updateData.category_id = null
    } else {
      updateData.category_id = categoryId
      updateData.transfer_to_account_id = null
      updateData.transfer_amount = null
    }

    const { error } = await supabase
      .from('transactions')
      .update(updateData)
      .eq('id', transaction.id)

    if (error) {
      console.error('Update Error:', error)
      alert(error.message)
      setLoading(false)
    } else {
      router.push('/transactions')
      router.refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col min-h-screen pb-20">
      {/* Header */}
      <div className="bg-white px-6 py-4 flex items-center justify-between border-b border-border sticky top-0 z-10">
        <button type="button" onClick={() => router.back()} className="text-secondary">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h2 className="text-lg font-bold">Edit Transaction</h2>
        <button 
          type="submit" 
          disabled={loading || !amount}
          className="text-primary font-bold disabled:opacity-30"
        >
          Update
        </button>
      </div>

      {/* Amount Input */}
      <div className="bg-white py-10 px-6 text-center border-b border-border">
        <p className="text-secondary text-xs font-bold uppercase tracking-widest mb-2">Amount</p>
        <div className="flex items-center justify-center space-x-2">
          <span className="text-2xl font-bold text-secondary">{selectedAccount?.currency}</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="text-5xl font-bold w-full max-w-[220px] outline-none text-center"
          />
        </div>
      </div>

      <div className="p-6 space-y-4">
        <div className="ios-card overflow-hidden">
          {/* Type Selector (Read-only for now to avoid complex balance logic changes during edit) */}
          <div className="px-4 py-4 flex items-center justify-between border-b border-border bg-white">
            <span className="text-sm font-medium text-secondary">Type</span>
            <span className="text-sm font-bold capitalize">{type}</span>
          </div>

          <div className="px-4 py-4 flex items-center justify-between border-b border-border bg-white">
            <span className="text-sm font-medium text-secondary">Account</span>
            <select 
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="text-sm font-bold outline-none bg-transparent"
            >
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>

          {type !== 'transfer' && (
            <div className="px-4 py-4 flex items-center justify-between border-b border-border bg-white">
              <span className="text-sm font-medium text-secondary">Category</span>
              <select 
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="text-sm font-bold outline-none bg-transparent"
              >
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}

          <div className="px-4 py-4 flex items-center justify-between border-b border-border bg-white">
            <span className="text-sm font-medium text-secondary">Date</span>
            <input 
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-sm font-bold outline-none bg-transparent text-right"
            />
          </div>

          <div className="px-4 py-4 flex items-center bg-white">
            <span className="text-sm font-medium text-secondary w-20">Note</span>
            <input 
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a description..."
              className="text-sm w-full outline-none bg-transparent"
            />
          </div>
        </div>
      </div>
    </form>
  )
}
