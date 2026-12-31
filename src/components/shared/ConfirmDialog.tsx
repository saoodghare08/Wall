'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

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
  variant = 'primary',
}: ConfirmDialogProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs z-100"
          />

          <div className="fixed inset-0 flex items-center justify-center p-6 z-101 pointer-events-none">
            <motion.div
              role="alertdialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="w-full max-w-sm bg-card border border-border-strong rounded-3xl shadow-2xl pointer-events-auto overflow-hidden"
            >
              <div className="p-6 text-center">
                <div
                  className={cn(
                    'w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center border',
                    variant === 'danger'
                      ? 'bg-danger-bg text-danger border-danger-border'
                      : 'bg-primary-soft text-primary-text border-border'
                  )}
                >
                  <AlertCircle className="w-6 h-6" />
                </div>

                <h3 className="t-title font-bold text-foreground mb-2">{title}</h3>
                <p className="t-meta text-secondary leading-relaxed">{description}</p>
              </div>

              <div className="flex border-t border-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[48px] px-6 py-3 t-body font-semibold text-secondary hover:bg-surface-hover active:bg-surface-hover transition-colors border-r border-border wall-focus cursor-pointer"
                >
                  {cancelText}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirm()
                    onClose()
                  }}
                  className={cn(
                    'flex-1 min-h-[48px] px-6 py-3 t-body font-bold hover:bg-surface-hover active:opacity-80 transition-colors wall-focus cursor-pointer',
                    variant === 'danger' ? 'text-danger' : 'text-primary-text'
                  )}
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
