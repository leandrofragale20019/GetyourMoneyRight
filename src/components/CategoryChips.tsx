import { motion } from 'framer-motion'
import type { Category } from '../api/types'

export function CategoryChips({ categories, value, onChange }: { categories: Category[]; value: string; onChange: (name: string) => void }) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-1">
      {categories.map((c) => {
        const active = c.name === value
        return (
          <motion.button
            key={c.name}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onChange(c.name)}
            aria-pressed={active}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[15px] font-medium transition-colors ${
              active ? 'border-transparent text-ink' : 'border-line bg-surface-2 text-ink-2'
            }`}
            style={active ? { backgroundColor: `${c.farbe}2e`, boxShadow: `inset 0 0 0 1.5px ${c.farbe}` } : undefined}
          >
            <span className="text-[17px] leading-none">{c.emoji}</span>
            {c.name}
          </motion.button>
        )
      })}
    </div>
  )
}
