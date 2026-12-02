import { Delete } from 'lucide-react'
import { motion } from 'framer-motion'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const

/** Eigenes Numpad: max. 2 Nachkommastellen, max. 7 Vorkommastellen. */
export function applyKey(current: string, key: string): string {
  if (key === 'del') return current.slice(0, -1)
  if (key === '.') return current.includes('.') ? current : (current || '0') + '.'
  const [int, dec] = current.split('.')
  if (dec !== undefined && dec.length >= 2) return current
  if (dec === undefined && int.length >= 7) return current
  if (current === '0') return key
  return current + key
}

export function Numpad({ onKey }: { onKey: (k: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 px-4">
      {KEYS.map((k) => (
        <motion.button
          key={k}
          type="button"
          whileTap={{ scale: 0.92, backgroundColor: 'var(--surface-2)' }}
          transition={{ duration: 0.08 }}
          onClick={() => onKey(k)}
          aria-label={k === 'del' ? 'Löschen' : k === '.' ? 'Komma' : k}
          className="grid h-14 place-items-center rounded-2xl text-[26px] font-medium text-ink"
        >
          {k === 'del' ? <Delete size={24} strokeWidth={1.8} /> : k}
        </motion.button>
      ))}
    </div>
  )
}
