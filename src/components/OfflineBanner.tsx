import { AnimatePresence, motion } from 'framer-motion'
import { CloudOff } from 'lucide-react'
import { useApp } from '../store/app'

export function OfflineBanner() {
  const online = useApp((s) => s.online)
  const queued = useApp((s) => s.queue.length)
  const show = !online || queued > 0
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <div className="mx-4 mt-2 flex items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[13px] text-ink-2">
            <CloudOff size={16} className="shrink-0" />
            {online ? `${queued} Änderung${queued === 1 ? '' : 'en'} werden synchronisiert…` : `Offline${queued ? ` – ${queued} Änderung${queued === 1 ? '' : 'en'} warten auf Sync` : ' – Änderungen werden später synchronisiert'}`}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
