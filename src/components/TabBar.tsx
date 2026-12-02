import { motion } from 'framer-motion'
import { ChartPie, House, Settings } from 'lucide-react'

export type Tab = 'home' | 'stats' | 'settings'

const TABS: { id: Tab; label: string; Icon: typeof House }[] = [
  { id: 'home', label: 'Übersicht', Icon: House },
  { id: 'stats', label: 'Statistik', Icon: ChartPie },
  { id: 'settings', label: 'Einstellungen', Icon: Settings },
]

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="pb-safe absolute inset-x-0 bottom-0 z-30 border-t border-line bg-bg/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-lg">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 text-[10.5px] font-medium transition-colors ${active ? 'text-accent' : 'text-ink-3'}`}
            >
              <motion.span whileTap={{ scale: 0.85 }}>
                <Icon size={25} strokeWidth={active ? 2.2 : 1.8} />
              </motion.span>
              {label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
