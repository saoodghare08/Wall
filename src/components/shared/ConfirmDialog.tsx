'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle } from 'lucide-react'

interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'primary'
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'primary'
}: ConfirmDialogProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-100"
          />
          
          {/* Dialog */}
          <div className="fixed inset-0 flex items-center justify-center p-6 z-101 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-sm bg-white rounded-[28px] shadow-2xl pointer-events-auto overflow-hidden"
            >
              <div className="p-6 text-center">
                <div className={`w-12 h-12 rounded-full mx-auto mb-4 flex items-center justify-center ${
                  variant === 'danger' ? 'bg-red-50 text-red-500' : 'bg-primary/5 text-primary'
                }`}>
                  <AlertCircle className="w-6 h-6" />
                </div>
                
                <h3 className="text-lg font-black text-foreground mb-2">{title}</h3>
                <p className="text-sm text-secondary font-medium leading-relaxed">
                  {description}
                </p>
              </div>

              <div className="flex border-t border-border">
                <button
                  onClick={onClose}
                  className="flex-1 px-6 py-4 text-sm font-bold text-secondary active:bg-gray-50 transition-colors border-r border-border"
                >
                  {cancelText}
                </button>
                <button
                  onClick={() => {
                    onConfirm()
                    onClose()
                  }}
                  className={`flex-1 px-6 py-4 text-sm font-black active:opacity-80 transition-colors ${
                    variant === 'danger' ? 'text-red-500' : 'text-primary'
                  }`}
                >
                  {confirmText}
                </button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )
}
