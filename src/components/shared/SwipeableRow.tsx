'use client'

import { useState, useRef, useEffect } from 'react'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { cn } from '@/lib/utils'

const ACTION_WIDTH = 80
const SNAP_SPRING = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 38,
  mass: 0.8,
}

interface SwipeableRowProps {
  children: React.ReactNode
  leftAction: {
    icon: React.ReactNode
    label: string
    onClick: () => void
    bgClassName?: string
  }
  rightAction: {
    icon: React.ReactNode
    label: string
    onClick: () => void
    disabled?: boolean
    bgClassName?: string
  }
  containerClassName?: string
  contentClassName?: string
}

export function SwipeableRow({
  children,
  leftAction,
  rightAction,
  containerClassName,
  contentClassName,
}: SwipeableRowProps) {
  const [openSide, setOpenSide] = useState<'none' | 'left' | 'right'>('none')
  const openSideRef = useRef<'none' | 'left' | 'right'>('none')
  const dragStartSideRef = useRef<'none' | 'left' | 'right'>('none')
  const isDraggingRef = useRef(false)
  const rowRef = useRef<HTMLDivElement>(null)

  const x = useMotionValue(0)

  // Smoothly derive background visibility directly from actual x position (zero React re-renders during drag)
  const leftBgOpacity = useTransform(x, [0, 8, ACTION_WIDTH], [0, 1, 1])
  const rightBgOpacity = useTransform(x, [-ACTION_WIDTH, -8, 0], [1, 1, 0])
  const leftIconScale = useTransform(x, [0, ACTION_WIDTH], [0.8, 1])
  const rightIconScale = useTransform(x, [-ACTION_WIDTH, 0], [1, 0.8])

  const snapTo = (side: 'none' | 'left' | 'right') => {
    openSideRef.current = side
    setOpenSide(side)
    const targetX = side === 'right' ? ACTION_WIDTH : side === 'left' ? -ACTION_WIDTH : 0
    animate(x, targetX, SNAP_SPRING)
  }

  // Close open swipe row when tapping anywhere outside of it
  useEffect(() => {
    if (openSide === 'none') return

    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        snapTo('none')
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown, true)
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true)
    }
  }, [openSide])

  // Stage-aware constraints:
  // - From closed ('none'): allow swiping either left (-80) or right (+80)
  // - From right-open ('right', x = +80): swiping left stops cleanly at center (0), never overshooting to -80
  // - From left-open ('left', x = -80): swiping right stops cleanly at center (0), never overshooting to +80
  const dragConstraints =
    openSide === 'right'
      ? { left: 0, right: ACTION_WIDTH }
      : openSide === 'left'
      ? { left: -ACTION_WIDTH, right: 0 }
      : { left: -ACTION_WIDTH, right: ACTION_WIDTH }

  const handleDragStart = () => {
    isDraggingRef.current = true
    dragStartSideRef.current = openSideRef.current
  }

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setTimeout(() => {
      isDraggingRef.current = false
    }, 30)

    const currentX = x.get()
    const vx = info.velocity.x
    const startSide = dragStartSideRef.current

    if (startSide === 'right') {
      // Currently showing Edit (+80): any meaningful left pull or flick closes back to center (0)
      if (currentX < ACTION_WIDTH * 0.65 || vx < -180) {
        snapTo('none')
      } else {
        snapTo('right')
      }
      return
    }

    if (startSide === 'left') {
      // Currently showing Delete (-80): any meaningful right pull or flick closes back to center (0)
      if (currentX > -ACTION_WIDTH * 0.65 || vx > 180) {
        snapTo('none')
      } else {
        snapTo('left')
      }
      return
    }

    // Started from center ('none'): open at most one side
    if (currentX > ACTION_WIDTH * 0.45 || (currentX > 15 && vx > 320)) {
      snapTo('right')
    } else if (currentX < -ACTION_WIDTH * 0.45 || (currentX < -15 && vx < -320)) {
      snapTo('left')
    } else {
      snapTo('none')
    }
  }

  return (
    <div ref={rowRef} className={cn('relative overflow-hidden bg-background', containerClassName)}>
      {/* Swipe Right Action Background (Edit — revealed on left side when card moves right) */}
      <motion.div
        style={{ opacity: leftBgOpacity }}
        className={cn(
          'absolute inset-y-0 left-0 w-24 flex items-center justify-start pl-6 pointer-events-none',
          leftAction.bgClassName || 'bg-blue-500'
        )}
      >
        <motion.div style={{ scale: leftIconScale }} className="flex flex-col items-center text-white">
          {leftAction.icon}
          <span className="text-[10px] font-bold uppercase mt-1">{leftAction.label}</span>
        </motion.div>
      </motion.div>

      {/* Swipe Left Action Background (Delete — revealed on right side when card moves left) */}
      <motion.div
        style={{ opacity: rightBgOpacity }}
        className={cn(
          'absolute inset-y-0 right-0 w-24 flex items-center justify-end pr-6 pointer-events-none',
          rightAction.bgClassName || 'bg-danger'
        )}
      >
        <motion.div style={{ scale: rightIconScale }} className="flex flex-col items-center text-white">
          {rightAction.icon}
          <span className="text-[10px] font-bold uppercase mt-1">{rightAction.label}</span>
        </motion.div>
      </motion.div>

      {/* Clickable Action Targets (Active only when their respective side is open) */}
      <div className="absolute inset-0 flex justify-between z-0 pointer-events-none">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            snapTo('none')
            leftAction.onClick()
          }}
          className={cn(
            'w-20 h-full flex items-center justify-center',
            openSide === 'right' ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          )}
          aria-label={leftAction.label}
        />
        <button
          type="button"
          disabled={rightAction.disabled}
          onClick={(e) => {
            e.stopPropagation()
            snapTo('none')
            rightAction.onClick()
          }}
          className={cn(
            'w-20 h-full flex items-center justify-center',
            openSide === 'left' ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          )}
          aria-label={rightAction.label}
        />
      </div>

      {/* Foreground Draggable Card */}
      <motion.div
        style={{ x, touchAction: 'pan-y' }}
        drag="x"
        dragDirectionLock
        dragMomentum={false}
        dragConstraints={dragConstraints}
        dragElastic={0.08}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={(e) => {
          if (isDraggingRef.current) return
          if (openSideRef.current !== 'none') {
            e.stopPropagation()
            snapTo('none')
          }
        }}
        className={cn(
          'relative z-10 bg-white active:bg-gray-50 transition-colors select-none',
          contentClassName
        )}
      >
        {children}
      </motion.div>
    </div>
  )
}
