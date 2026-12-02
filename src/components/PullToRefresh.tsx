import { motion, useMotionValue, useTransform, animate } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import { useRef, type ReactNode } from 'react'

const THRESHOLD = 72

/** Scroll-Container mit Pull-to-Refresh (der Body selbst scrollt nie → kein Gummiband-Effekt). */
export function PullToRefresh({ onRefresh, refreshing, children, className = '' }: { onRefresh: () => Promise<void>; refreshing: boolean; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const startY = useRef<number | null>(null)
  const pull = useMotionValue(0)
  const rotate = useTransform(pull, [0, THRESHOLD], [0, 270])
  const opacity = useTransform(pull, [10, THRESHOLD], [0, 1])

  const onTouchStart = (e: React.TouchEvent) => {
    startY.current = ref.current && ref.current.scrollTop <= 0 && !refreshing ? e.touches[0].clientY : null
  }
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return
    const dy = e.touches[0].clientY - startY.current
    pull.set(dy > 0 ? Math.min(dy * 0.45, THRESHOLD * 1.5) : 0)
  }
  const onTouchEnd = async () => {
    if (startY.current === null) return
    startY.current = null
    if (pull.get() >= THRESHOLD) {
      animate(pull, THRESHOLD * 0.75)
      await onRefresh()
    }
    animate(pull, 0, { type: 'spring', stiffness: 400, damping: 35 })
  }

  return (
    <div ref={ref} className={`scroll-area relative ${className}`} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <motion.div style={{ height: pull, opacity }} className="flex items-end justify-center overflow-hidden">
        <motion.span style={{ rotate }} className={`mb-2 text-ink-2 ${refreshing ? 'animate-spin' : ''}`}>
          <RefreshCw size={20} />
        </motion.span>
      </motion.div>
      {children}
    </div>
  )
}
