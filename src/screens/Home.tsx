import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, Landmark, PiggyBank, Plus, Receipt } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Expense } from '../api/types'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Card, SectionTitle } from '../components/Card'
import { ExpenseRow } from '../components/ExpenseRow'
import { OfflineBanner } from '../components/OfflineBanner'
import { ProgressRing } from '../components/ProgressRing'
import { PullToRefresh } from '../components/PullToRefresh'
import { computeSummary } from '../lib/budget'
import { formatMoney } from '../lib/money'
import { daysInMonth, monthKey, monthLabel } from '../lib/month'
import { useApp } from '../store/app'

const INITIAL_ROWS = 8

export function Home({ now, onAdd, onEdit }: { now: Date; onAdd: () => void; onEdit: (e: Expense) => void }) {
  const { settings, fixedCosts, categories, expensesByMonth, loading, refreshing, refresh, deleteExpense } = useApp()
  const [showAll, setShowAll] = useState(false)

  const month = monthKey(now)
  const expenses = useMemo(() => expensesByMonth[month] ?? [], [expensesByMonth, month])
  const s = computeSummary(settings, fixedCosts, expenses)
  const cur = settings.waehrung
  const fraction = s.budget > 0 ? s.remaining / s.budget : 0
  const daysLeft = daysInMonth(month) - now.getDate() + 1
  const perDay = s.remaining > 0 ? s.remaining / daysLeft : 0
  const catByName = useMemo(() => new Map(categories.map((c) => [c.name, c])), [categories])
  const visible = showAll ? expenses : expenses.slice(0, INITIAL_ROWS)

  return (
    <div className="relative h-full">
      <PullToRefresh onRefresh={() => refresh()} refreshing={refreshing} className="pt-safe h-full pb-[calc(env(safe-area-inset-bottom)+120px)]">
        <header className="flex items-center justify-between px-5 pt-3">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">{monthLabel(month)}</p>
            <h1 className="text-[28px] font-bold tracking-tight text-ink">Übersicht</h1>
          </div>
        </header>
        <OfflineBanner />

        {loading ? (
          <HomeSkeleton />
        ) : (
          <div className="px-4">
            <div className="mt-4 flex flex-col items-center">
              <ProgressRing fraction={fraction} over={s.remaining < 0}>
                <div className="px-6">
                  <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">Noch verfügbar</p>
                  <AnimatedNumber value={s.remaining} format={(n) => formatMoney(n, '', { decimals: Math.abs(n) < 10000 }).trim()} className={`mt-0.5 block text-[44px] font-bold leading-none tracking-tight ${s.remaining < 0 ? 'text-danger' : 'text-ink'}`} />
                  <p className="mt-1 text-[15px] font-semibold text-ink-2">{cur}</p>
                </div>
              </ProgressRing>
              <p className="mt-3 text-center text-[14px] text-ink-2">
                {s.remaining >= 0 ? (
                  <>
                    ≈ <span className="tnum font-semibold text-ink">{formatMoney(perDay, cur)}</span> pro Tag · noch {daysLeft} {daysLeft === 1 ? 'Tag' : 'Tage'}
                  </>
                ) : (
                  <>Budget um <span className="tnum font-semibold text-danger">{formatMoney(-s.remaining, cur)}</span> überschritten</>
                )}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <Tile label="Einkommen" value={s.income} cur={cur} Icon={ArrowDownRight} tint="#1baf7a" />
              <Tile label="Ausgaben" value={s.spent} cur={cur} Icon={ArrowUpRight} tint="#e34948" />
              <Tile label="Sparen" value={s.save} cur={cur} Icon={PiggyBank} tint="#2a78d6" />
              <Tile label="Fixkosten" value={s.fixed} cur={cur} Icon={Landmark} tint="#eda100" />
            </div>

            <SectionTitle
              action={
                expenses.length > INITIAL_ROWS && (
                  <button type="button" onClick={() => setShowAll((v) => !v)} className="text-[14px] font-semibold text-accent">
                    {showAll ? 'Weniger' : `Alle ${expenses.length}`}
                  </button>
                )
              }
            >
              Letzte Ausgaben
            </SectionTitle>
            <Card className="overflow-hidden">
              {expenses.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <Receipt size={32} className="text-ink-3" />
                  <p className="mt-3 text-[16px] font-semibold text-ink">Noch keine Ausgaben</p>
                  <p className="mt-1 text-[14px] text-ink-2">Tippe auf +, um deine erste Ausgabe zu erfassen.</p>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--line)]">
                  <AnimatePresence initial={false}>
                    {visible.map((e) => (
                      <ExpenseRow key={e.id} expense={e} category={catByName.get(e.kategorie)} currency={cur} onDelete={() => deleteExpense(e.id)} onTap={() => onEdit(e)} />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </Card>
            {expenses.length > 0 && <p className="mt-2 text-center text-[12px] text-ink-3">Nach links wischen zum Löschen · Tippen zum Bearbeiten</p>}
          </div>
        )}
      </PullToRefresh>

      <motion.button
        type="button"
        onClick={onAdd}
        aria-label="Ausgabe erfassen"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileTap={{ scale: 0.88 }}
        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
        className="absolute bottom-[calc(env(safe-area-inset-bottom)+76px)] right-5 z-20 grid size-[62px] place-items-center rounded-full bg-accent text-on-accent shadow-[0_10px_30px_-6px_rgba(15,167,118,0.6)]"
      >
        <Plus size={30} strokeWidth={2.4} />
      </motion.button>
    </div>
  )
}

function Tile({ label, value, cur, Icon, tint }: { label: string; value: number; cur: string; Icon: typeof Plus; tint: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full" style={{ backgroundColor: `${tint}22`, color: tint }}>
          <Icon size={16} strokeWidth={2.2} />
        </span>
        <span className="text-[14px] font-medium text-ink-2">{label}</span>
      </div>
      <AnimatedNumber value={value} format={(n) => formatMoney(n, cur)} className="mt-2.5 block truncate text-[19px] font-bold tracking-tight text-ink" />
    </Card>
  )
}

function HomeSkeleton() {
  return (
    <div className="px-4" aria-busy="true" aria-label="Lädt">
      <div className="mt-4 flex flex-col items-center">
        <div className="skeleton size-[232px] rounded-full" />
        <div className="skeleton mt-4 h-4 w-48" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-[92px] rounded-card" />
        ))}
      </div>
      <div className="skeleton mt-8 h-[260px] rounded-card" />
    </div>
  )
}
