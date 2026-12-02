import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import { useToasts } from '../store/toasts'

const ICON = { success: CheckCircle2, error: XCircle, info: Info }
const COLOR = { success: 'text-accent', error: 'text-danger', info: 'text-ink-2' }

export function Toasts() {
  const { toasts, dismiss } = useToasts()
  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = ICON[t.kind]
          return (
            <motion.button
              key={t.id}
              layout
              type="button"
              onClick={() => dismiss(t.id)}
              initial={{ opacity: 0, y: -24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.95 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              className="pointer-events-auto mt-2 flex max-w-sm items-center gap-2.5 rounded-2xl border border-line bg-surface/95 px-4 py-3 text-left text-[14px] font-medium text-ink shadow-lg backdrop-blur-xl"
            >
              <Icon size={19} className={`shrink-0 ${COLOR[t.kind]}`} />
              {t.text}
            </motion.button>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
