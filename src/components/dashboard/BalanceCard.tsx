'use client'

import { ArrowUpCircle, ArrowDownCircle } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

interface BalanceCardProps {
  totalBalance: number
  income: number
  expense: number
  currency?: string
}

export function BalanceCard({ 
  totalBalance = 0, 
  income = 0, 
  expense = 0, 
  currency = 'AED' 
}: BalanceCardProps) {
  return (
    <div className="px-4 space-y-3">
      {/* Main Balance */}
      <div className="ios-card p-5 bg-primary text-black">
        <p className="text-black/80 text-[10px] font-bold uppercase tracking-widest mb-1">Total Balance</p>
        <h2 className="text-3xl font-bold tracking-tight">
          {formatCurrency(totalBalance, currency)}
        </h2>
      </div>

      {/* Summary Pills */}
      <div className="grid grid-cols-2 gap-3">
        <div className="ios-card p-3 flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-success/10 flex items-center justify-center">
            <ArrowUpCircle className="w-5 h-5 text-success" />
          </div>
          <div>
            <p className="text-[9px] uppercase font-bold text-secondary tracking-wider leading-none mb-1">Income</p>
            <p className="text-sm font-bold text-success leading-none">{formatCurrency(income, currency)}</p>
          </div>
        </div>

        <div className="ios-card p-3 flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-danger/10 flex items-center justify-center">
            <ArrowDownCircle className="w-5 h-5 text-danger" />
          </div>
          <div>
            <p className="text-[9px] uppercase font-bold text-secondary tracking-wider leading-none mb-1">Expense</p>
            <p className="text-sm font-bold text-danger leading-none">{formatCurrency(expense, currency)}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
