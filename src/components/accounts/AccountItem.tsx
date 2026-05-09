'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { cn, formatCurrency } from '@/lib/utils'
import { Landmark, Wallet, CreditCard, Banknote, Trash2, Edit3 } from 'lucide-react'
import { motion } from 'framer-motion'

const typeIcons = {
  bank: Landmark,
  cash: Banknote,
  credit_card: CreditCard,
  savings: Wallet,
}

interface Account {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  is_default: boolean
}

export function AccountItem({ account }: { account: Account }) {
  const router = useRouter()
  const supabase = createClient()
  const [isDeleting, setIsDeleting] = useState(false)
  const [revealSide, setRevealSide] = useState<'none' | 'left' | 'right'>('none')

  const Icon = typeIcons[account.type as keyof typeof typeIcons] || Wallet

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm(`Are you sure you want to delete "${account.name}"? This will also delete all associated transactions.`)) return
    
    setIsDeleting(true)
    const { error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', account.id)

    if (error) {
      alert(error.message)
      setIsDeleting(false)
    } else {
      router.refresh()
    }
  }

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation()
    router.push(`/accounts/edit/${account.id}`)
  }

  return (
    <div className="relative overflow-hidden group bg-background rounded-2xl">
      {/* Swipe Right Background (Edit) */}
      <div 
        className={cn(
          "absolute inset-0 bg-blue-500 flex items-center justify-start px-6 transition-opacity",
          revealSide === 'right' ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="flex flex-col items-center text-white">
          <Edit3 className="w-5 h-5 mb-1" />
          <span className="text-[10px] font-bold uppercase">Edit</span>
        </div>
      </div>

      {/* Swipe Left Background (Delete) */}
      <div 
        className={cn(
          "absolute inset-0 bg-danger flex items-center justify-end px-6 transition-opacity",
          revealSide === 'left' ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="flex flex-col items-center text-white">
          <Trash2 className="w-5 h-5 mb-1" />
          <span className="text-[10px] font-bold uppercase">Delete</span>
        </div>
      </div>

      {/* Actual Action Buttons */}
      <div className="absolute inset-0 flex justify-between z-0">
        <button 
          onClick={handleEdit}
          className={cn(
            "w-20 h-full flex items-center justify-center transition-opacity",
            revealSide === 'right' ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        />
        <button 
          onClick={handleDelete}
          disabled={isDeleting}
          className={cn(
            "w-20 h-full flex items-center justify-center transition-opacity",
            revealSide === 'left' ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        />
      </div>

      <motion.div 
        drag="x"
        dragConstraints={{ left: -80, right: 80 }}
        dragElastic={0.1}
        onDrag={(_, info) => {
          if (info.offset.x < -10) setRevealSide('left')
          else if (info.offset.x > 10) setRevealSide('right')
        }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -40) setRevealSide('left')
          else if (info.offset.x > 40) setRevealSide('right')
          else setRevealSide('none')
        }}
        animate={{ x: revealSide === 'left' ? -80 : revealSide === 'right' ? 80 : 0 }}
        className="relative p-4 flex items-center justify-between bg-white active:bg-gray-50 transition-colors z-10 shadow-sm rounded-2xl"
      >
        <div className="flex items-center space-x-4">
          <div 
            className="w-11 h-11 rounded-xl flex items-center justify-center shadow-sm"
            style={{ backgroundColor: `${account.color}15`, color: account.color }}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">{account.name}</h3>
            <div className="flex items-center gap-1.5">
              <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                {account.type} • {account.currency}
              </p>
              {account.is_default && (
                <span className="text-[8px] font-black bg-primary/10 text-primary px-1 py-0.5 rounded uppercase tracking-tighter">
                  Default
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="text-base font-bold">
            {formatCurrency(account.balance, account.currency)}
          </p>
        </div>
      </motion.div>
    </div>
  )
}
