import { AnimatePresence, motion } from 'framer-motion'
import { Check, MessageSquarePlus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FALLBACK_CATEGORY, type Expense } from '../api/types'
import { CategoryChips } from '../components/CategoryChips'
import { applyKey, Numpad } from '../components/Numpad'
import { Sheet } from '../components/Sheet'
import { haptic } from '../lib/haptics'
import { formatMoney, formatNumber } from '../lib/money'
import { readJson, writeJson } from '../lib/storage'
import { useApp } from '../store/app'
import { toast } from '../store/toasts'

const LAST_CAT = 'spendtap.lastCategory'

/** Erfassen (editing = undefined) oder Bearbeiten einer bestehenden Ausgabe. */
export function AddExpenseSheet({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Expense }) {
  const categories = useApp((s) => s.categories)
  const currency = useApp((s) => s.settings.waehrung)
  const addExpense = useApp((s) => s.addExpense)
  const updateExpense = useApp((s) => s.updateExpense)
  const deleteExpense = useApp((s) => s.deleteExpense)

  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!open) return
    setSuccess(false)
    if (editing) {
      setAmount(String(editing.betrag))
      setCategory(editing.kategorie)
      setNote(editing.notiz)
      setShowNote(!!editing.notiz)
    } else {
      setAmount('')
      const last = readJson<string>(LAST_CAT, '')
      const cats = useApp.getState().categories
      setCategory(cats.some((c) => c.name === last) ? last : (cats[0]?.name ?? FALLBACK_CATEGORY))
      setNote('')
      setShowNote(false)
    }
  }, [open, editing])

  const value = parseFloat(amount || '0')
  const canSave = value > 0 && !!category && !success

  const save = async () => {
    if (!canSave) return
    haptic([10, 40, 18])
    writeJson(LAST_CAT, category)
    setSuccess(true)
    if (editing) {
      void updateExpense(editing.id, { betrag: value, kategorie: category, notiz: note.trim() })
      setTimeout(onClose, 550)
      return
    }
    const pending = addExpense({ betrag: value, kategorie: category, notiz: note.trim() })
    setTimeout(onClose, 650)
    const message = await pending
    if (message) toast.success(message)
  }

  const remove = () => {
    if (!editing) return
    haptic(20)
    void deleteExpense(editing.id)
    onClose()
  }

  // Anzeige: "12.5" → "12.50" erst beim Speichern; während Eingabe roh, aber mit Tausender-Apostroph.
  const display = amount ? formatTyped(amount) : '0'

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Ausgabe bearbeiten' : 'Ausgabe erfassen'}>
      <div className="relative">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center px-5 pb-1 pt-1">
          <button type="button" onClick={onClose} className="justify-self-start text-[16px] text-ink-2">
            Abbrechen
          </button>
          <span className="text-[16px] font-semibold text-ink">{editing ? 'Bearbeiten' : 'Neue Ausgabe'}</span>
          {editing ? (
            <button type="button" onClick={remove} className="justify-self-end text-danger" aria-label="Löschen">
              <Trash2 size={20} />
            </button>
          ) : (
            <span />
          )}
        </div>

        <div className="flex items-baseline justify-center gap-2 px-5 pb-3 pt-5">
          <span className="text-[24px] font-semibold text-ink-3">{currency}</span>
          <motion.span key={display} initial={{ scale: 0.96, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.12 }} className={`tnum text-[56px] font-bold leading-none tracking-tight ${amount ? 'text-ink' : 'text-ink-3'}`}>
            {display}
          </motion.span>
        </div>

        <CategoryChips categories={categories} value={category} onChange={(c) => { haptic(6); setCategory(c) }} />

        <div className="px-4 pt-2">
          <AnimatePresence initial={false} mode="wait">
            {showNote ? (
              <motion.input
                key="note"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 44 }}
                exit={{ opacity: 0, height: 0 }}
                autoFocus={!editing}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Notiz (optional)"
                maxLength={80}
                className="w-full rounded-xl bg-surface-2 px-3.5 text-ink outline-none placeholder:text-ink-3"
              />
            ) : (
              <motion.button key="add-note" type="button" onClick={() => setShowNote(true)} className="flex h-11 items-center gap-1.5 px-1 text-[15px] font-medium text-ink-2">
                <MessageSquarePlus size={17} /> Notiz hinzufügen
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <div className="pt-2">
          <Numpad onKey={(k) => { haptic(4); setAmount((a) => applyKey(a, k)) }} />
        </div>

        <div className="px-4 pb-3 pt-3">
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="h-[56px] w-full rounded-2xl bg-accent text-[17px] font-semibold text-on-accent transition active:scale-[0.98] disabled:opacity-35"
          >
            {editing ? 'Änderungen sichern' : value > 0 ? `${formatMoney(value, currency)} speichern` : 'Speichern'}
          </button>
        </div>

        <AnimatePresence>
          {success && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-surface/85 backdrop-blur-sm">
              <motion.div initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} className="grid size-24 place-items-center rounded-full bg-accent text-on-accent shadow-xl">
                <Check size={52} strokeWidth={3} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  )
}

function formatTyped(raw: string): string {
  const [int, dec] = raw.split('.')
  const grouped = formatNumber(parseInt(int || '0', 10), false)
  return dec !== undefined ? `${grouped}.${dec}` : grouped
}
