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
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-90"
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
            className="fixed inset-x-0 bottom-0 z-100 bg-background ios-sheet max-h-[90vh] flex flex-col shadow-2xl"
          >
            {/* Draggable Sheet Grabber & Header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              style={{ touchAction: 'none' }}
              className="bg-white ios-sheet px-4 sm:px-5 pt-2.5 pb-3.5 border-b border-border shrink-0 cursor-grab active:cursor-grabbing select-none"
            >
              <div className="py-1.5 -mt-1 mb-1.5 flex justify-center">
                <div className="w-11 h-1.5 bg-gray-300 hover:bg-gray-400 active:bg-gray-400 rounded-full transition-colors" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold truncate">{title}</h3>
                  {subtitle && (
                    <p className="text-[11px] text-secondary font-medium truncate">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-secondary active:scale-90 transition-transform cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div
              className={cn(
                'p-4 sm:p-5 overflow-y-auto overflow-x-hidden pb-12',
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
