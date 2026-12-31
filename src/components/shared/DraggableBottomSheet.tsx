'use client'

import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface DraggableBottomSheetProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  bodyClassName?: string
}

export function DraggableBottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  bodyClassName,
}: DraggableBottomSheetProps) {
  const dragControls = useDragControls()

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs z-90"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.85 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 450) {
                onClose()
              }
            }}
            className="fixed inset-x-0 bottom-0 z-100 max-w-xl mx-auto bg-background border-t border-x border-border-strong ios-sheet max-h-[90vh] flex flex-col shadow-2xl"
          >
            {/* Draggable Sheet Grabber & Header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              style={{ touchAction: 'none' }}
              className="bg-card ios-sheet px-6 pt-2 pb-4 border-b border-border shrink-0 cursor-grab active:cursor-grabbing select-none"
            >
              <div className="py-2 flex justify-center">
                <div className="w-12 h-1.5 bg-border-strong rounded-full transition-colors" />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="t-title font-bold text-foreground truncate">{title}</h3>
                  {subtitle && (
                    <p className="t-meta text-secondary truncate">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="w-12 h-12 rounded-2xl wall-btn-surface wall-focus flex items-center justify-center text-secondary shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div
              className={cn(
                'p-6 overflow-y-auto overflow-x-hidden pb-12',
                bodyClassName
              )}
            >
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
