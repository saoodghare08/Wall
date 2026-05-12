'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { cn, formatCurrency } from '@/lib/utils'
import { ArrowUpRight, ArrowDownLeft, ArrowLeftRight, Trash2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'

interface TransactionItemProps {
  tx: {
    id: string
    amount: number
    type: string
    date: string
    note?: string
    transfer_amount?: number
    account: { name: string, currency: string }
    to_account?: { name: string, currency: string }
    category?: { name: string, color: string }
  }
  isLast: boolean
}

export function TransactionItem({ tx, isLast }: TransactionItemProps) {
  const router = useRouter()
  const supabase = createClient()
  const [isDeleting, setIsDeleting] = useState(false)
  const [revealSide, setRevealSide] = useState<'none' | 'left' | 'right'>('none')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const performDelete = async () => {
    setIsDeleting(true)
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', tx.id)

    if (error) {
      setErrorMsg(error.message)
      setIsDeleting(false)
    } else {
      router.refresh()
    }
  }

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsConfirmOpen(true)
  }

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation()
    router.push(`/transactions/edit/${tx.id}`)
  }

  return (
    <div className="relative overflow-hidden group bg-background">
      {/* Swipe Right Background (Edit) */}
      <div 
        className={cn(
          "absolute inset-0 bg-blue-500 flex items-center justify-start px-6 transition-opacity",
          revealSide === 'right' ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="flex flex-col items-center text-white">
          <ArrowLeftRight className="w-5 h-5 mb-1" />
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

      {/* Actual Action Buttons (Only active when swiped) */}
      <div className="absolute inset-0 flex justify-between z-0">
        <button 
          onClick={handleEdit}
          className={cn(
            "w-20 h-full flex items-center justify-center transition-opacity",
            revealSide === 'right' ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        />
        <button 
          onClick={handleDeleteClick}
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
        className={cn(
          "relative p-3 flex items-center justify-between bg-white active:bg-gray-50 transition-colors z-10 shadow-sm",
          !isLast && "border-b border-border/50"
        )}
      >
        <div className="flex items-center space-x-3">
          <div 
            className="w-9 h-9 rounded-full flex items-center justify-center text-lg shadow-sm"
            style={{ 
              backgroundColor: tx.type === 'transfer' ? '#F2F2F7' : `${tx.category?.color}15`,
              color: tx.type === 'transfer' ? '#000000' : tx.category?.color 
            }}
          >
            {tx.type === 'income' ? <ArrowDownLeft className="w-4 h-4" /> : 
             tx.type === 'expense' ? <ArrowUpRight className="w-4 h-4" /> : 
             <ArrowLeftRight className="w-4 h-4" />}
          </div>
          <div>
            <p className="text-sm font-bold truncate max-w-[150px]">
              {tx.type === 'transfer' ? `Transfer to ${tx.to_account?.name}` : tx.category?.name}
            </p>
            <p className="text-[10px] text-secondary font-medium uppercase tracking-tighter">
              {tx.account?.name} {tx.note && `• ${tx.note}`}
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="text-right">
            <p className={cn(
              "text-sm font-bold",
              tx.type === 'income' ? "text-success" : tx.type === 'expense' ? "text-danger" : "text-foreground"
            )}>
              {tx.type === 'expense' ? '-' : tx.type === 'income' ? '+' : ''}
              {formatCurrency(tx.amount, tx.account?.currency)}
            </p>
            {tx.type === 'transfer' && tx.transfer_amount && tx.to_account && (
              <p className="text-[9px] text-secondary font-bold">
                {formatCurrency(tx.transfer_amount, tx.to_account.currency)}
              </p>
            )}
          </div>
        </div>
      </motion.div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={performDelete}
        title="Delete Transaction?"
        description={`This will permanently remove the ${tx.type} of ${formatCurrency(tx.amount, tx.account.currency)} from your records.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
      />

      {/* Error Dialog */}
      <ConfirmDialog
        isOpen={!!errorMsg}
        onClose={() => setErrorMsg(null)}
        onConfirm={() => setErrorMsg(null)}
        title="Error"
        description={errorMsg || ''}
        confirmText="Okay"
        cancelText=""
      />
    </div>
  )
}
