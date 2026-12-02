import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { CloudOff, Trash2 } from 'lucide-react'
import type { Category, Expense } from '../api/types'
import { haptic } from '../lib/haptics'
import { formatMoney } from '../lib/money'
import { formatDayTime } from '../lib/month'

const REVEAL = 88
const FULL_SWIPE = 190

const SOURCE_LABEL: Record<string, string> = { applepay: 'Apple Pay', tap: 'Triple Tap', app: '' }

/** Swipe nach links: Löschen-Button erscheint; weit wischen löscht direkt. Tippen öffnet Bearbeiten. */
export function ExpenseRow({ expense, category, currency, onDelete, onTap }: { expense: Expense; category?: Category; currency: string; onDelete: () => void; onTap: () => void }) {
  const x = useMotionValue(0)
  const deleteOpacity = useTransform(x, [-REVEAL, -20, 0], [1, 0.4, 0])
  const deleteScale = useTransform(x, [-REVEAL, -20], [1, 0.7])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const pos = x.get()
    if (pos < -FULL_SWIPE || info.velocity.x < -900) {
      haptic(20)
      animate(x, -window.innerWidth, { duration: 0.2 }).then(onDelete)
    } else if (pos < -REVEAL / 2) {
      animate(x, -REVEAL, { type: 'spring', stiffness: 500, damping: 40 })
    } else {
      animate(x, 0, { type: 'spring', stiffness: 500, damping: 40 })
    }
  }

  const subtitle = [expense.haendler && expense.haendler !== expense.notiz ? expense.haendler : null, expense.notiz || null, SOURCE_LABEL[expense.quelle] ?? null, formatDayTime(expense.datum)]
    .filter(Boolean)
    .join(' · ')

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.22 } }}
      className="relative overflow-hidden"
    >
      <motion.button
        type="button"
        aria-label="Löschen"
        onClick={() => {
          haptic(20)
          onDelete()
        }}
        style={{ opacity: deleteOpacity }}
        className="absolute inset-y-0 right-0 flex w-[88px] items-center justify-center bg-danger text-white"
      >
        <motion.span style={{ scale: deleteScale }}>
          <Trash2 size={22} />
        </motion.span>
      </motion.button>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -FULL_SWIPE - 60, right: 0 }}
        dragElastic={{ left: 0.15, right: 0 }}
        style={{ x }}
        onDragEnd={onDragEnd}
        onTap={() => (x.get() < -10 ? animate(x, 0) : onTap())}
        className="relative flex items-center gap-3 bg-surface px-4 py-3"
      >
        <div className="grid size-11 shrink-0 place-items-center rounded-[14px] text-[22px]" style={{ backgroundColor: `${category?.farbe ?? '#8a8a85'}26` }}>
          {category?.emoji ?? '📦'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 truncate text-[16px] font-semibold text-ink">
            {expense.kategorie}
            {expense.pending && <CloudOff size={13} className="shrink-0 text-ink-3" aria-label="Noch nicht synchronisiert" />}
          </div>
          <div className="truncate text-[13px] text-ink-2">{subtitle}</div>
        </div>
        <div className="tnum shrink-0 text-[16px] font-semibold text-ink">−{formatMoney(expense.betrag, currency)}</div>
      </motion.div>
    </motion.li>
  )
}
