import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense, useEffect, useState } from 'react'
import type { Expense } from './api/types'
import { TabBar, type Tab } from './components/TabBar'
import { Toasts } from './components/Toasts'
import { monthKey } from './lib/month'
import { AddExpenseSheet } from './screens/AddExpenseSheet'
import { Home } from './screens/Home'
import { Onboarding } from './screens/Onboarding'
import { Settings } from './screens/Settings'
import { useApp } from './store/app'

// Recharts nur laden, wenn die Statistik geöffnet wird.
const Stats = lazy(() => import('./screens/Stats').then((m) => ({ default: m.Stats })))

/** Aktuelles Datum, aktualisiert beim Zurückkehren in die App und jede Minute → automatischer Monatswechsel. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}

export default function App() {
  const config = useApp((s) => s.config)
  const onboarded = useApp((s) => s.onboarded)
  const ready = !!config && onboarded
  return (
    <>
      {ready ? <Main /> : <Onboarding />}
      <Toasts />
    </>
  )
}

function Main() {
  const [tab, setTab] = useState<Tab>('home')
  const [sheet, setSheet] = useState<{ open: boolean; editing?: Expense }>({ open: false })
  const now = useNow()
  const month = monthKey(now)
  const { init, refresh, setOnline, loadMonth } = useApp.getState()
  const hasMonth = useApp((s) => !!s.expensesByMonth[month])

  useEffect(() => {
    void init()
    // ?add=1 → direkt das Erfassen-Sheet öffnen.
    const params = new URLSearchParams(location.search)
    if (params.get('add') === '1') {
      setSheet({ open: true })
      params.delete('add')
      const q = params.toString()
      history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash)
    }
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    const vis = () => document.visibilityState === 'visible' && void refresh({ silent: true })
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    document.addEventListener('visibilitychange', vis)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [init, refresh, setOnline])

  // Monatswechsel: neuen Monat laden (alter bleibt im Cache → Historie).
  useEffect(() => {
    if (!hasMonth) void loadMonth(month)
  }, [month, hasMonth, loadMonth])

  return (
    <div className="relative mx-auto h-full w-full max-w-lg">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} className="absolute inset-0" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
          {tab === 'home' && <Home now={now} onAdd={() => setSheet({ open: true })} onEdit={(e) => setSheet({ open: true, editing: e })} />}
          {tab === 'stats' && (
            <Suspense fallback={<div className="pt-safe px-4 pt-16"><div className="skeleton h-[300px] rounded-card" /></div>}>
              <Stats now={now} />
            </Suspense>
          )}
          {tab === 'settings' && <Settings />}
        </motion.div>
      </AnimatePresence>
      <TabBar tab={tab} onChange={setTab} />
      <AddExpenseSheet open={sheet.open} editing={sheet.editing} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </div>
  )
}
