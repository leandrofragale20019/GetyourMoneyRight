import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, SectionTitle } from '../components/Card'
import { OfflineBanner } from '../components/OfflineBanner'
import { computeSummary } from '../lib/budget'
import { formatMoney } from '../lib/money'
import { daysInMonth, monthKey, monthLabel, shiftMonth } from '../lib/month'
import { useApp } from '../store/app'

const MUTED = 'var(--text-3)'

export function Stats({ now }: { now: Date }) {
  const { settings, fixedCosts, categories, expensesByMonth, loadMonth, loading, online } = useApp()
  const current = monthKey(now)
  const [month, setMonth] = useState(current)
  const prev = shiftMonth(month, -1)
  const cur = settings.waehrung

  useEffect(() => {
    if (!expensesByMonth[month]) void loadMonth(month)
    if (!expensesByMonth[prev]) void loadMonth(prev)
  }, [month, prev, expensesByMonth, loadMonth])

  const list = useMemo(() => expensesByMonth[month] ?? [], [expensesByMonth, month])
  const prevList = useMemo(() => expensesByMonth[prev] ?? [], [expensesByMonth, prev])
  const total = list.reduce((s, e) => s + e.betrag, 0)
  const isCurrent = month === current
  // Laufender Monat: fair mit demselben Zeitraum im Vormonat vergleichen (1. bis heute).
  const cutoffDay = isCurrent ? now.getDate() : 31
  const prevTotal = prevList.filter((e) => new Date(e.datum).getDate() <= cutoffDay).reduce((s, e) => s + e.betrag, 0)
  const delta = total - prevTotal
  const deltaPct = prevTotal > 0 ? (delta / prevTotal) * 100 : null
  const ready = !!expensesByMonth[month] || !online

  // Kategorien in fester Reihenfolge (Farbe folgt der Kategorie, nicht dem Rang).
  const byCat = useMemo(() => {
    const sum = (l: typeof list) => l.reduce<Record<string, number>>((acc, e) => ((acc[e.kategorie] = (acc[e.kategorie] ?? 0) + e.betrag), acc), {})
    const a = sum(list)
    const b = sum(prevList)
    return categories
      .map((c) => ({ ...c, value: a[c.name] ?? 0, prev: b[c.name] ?? 0 }))
      .concat(
        // Ausgaben mit Kategorien, die es nicht mehr gibt
        Object.keys({ ...a, ...b })
          .filter((n) => !categories.some((c) => c.name === n))
          .map((n) => ({ name: n, emoji: '•', farbe: '#8a8a85', value: a[n] ?? 0, prev: b[n] ?? 0 })),
      )
  }, [list, prevList, categories])
  const donut = byCat.filter((c) => c.value > 0)
  const compare = byCat.filter((c) => c.value > 0 || c.prev > 0).map((c) => ({ name: `${c.emoji} ${c.name}`, Diesen: round(c.value), Vormonat: round(c.prev) }))

  const days = useMemo(() => {
    const n = isCurrent ? now.getDate() : daysInMonth(month)
    const arr = Array.from({ length: n }, (_, i) => ({ day: i + 1, value: 0 }))
    list.forEach((e) => {
      const d = new Date(e.datum).getDate()
      if (arr[d - 1]) arr[d - 1].value = round(arr[d - 1].value + e.betrag)
    })
    return arr
  }, [list, month, isCurrent, now])
  const dailyBudget = computeSummary(settings, fixedCosts, []).budget / daysInMonth(month)

  return (
    <div className="scroll-area pt-safe h-full pb-[calc(env(safe-area-inset-bottom)+96px)]">
      <header className="px-5 pt-3">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">Statistik</h1>
      </header>
      <OfflineBanner />

      <div className="px-4">
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface p-1.5">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="grid size-9 place-items-center rounded-xl text-ink active:bg-surface-2" aria-label="Vorheriger Monat">
            <ChevronLeft size={20} />
          </button>
          <span className="text-[16px] font-semibold text-ink">{monthLabel(month)}</span>
          <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} disabled={isCurrent} className="grid size-9 place-items-center rounded-xl text-ink active:bg-surface-2 disabled:opacity-25" aria-label="Nächster Monat">
            <ChevronRight size={20} />
          </button>
        </div>

        {!ready || loading ? (
          <div className="mt-4 space-y-3">
            <div className="skeleton h-[110px] rounded-card" />
            <div className="skeleton h-[300px] rounded-card" />
            <div className="skeleton h-[220px] rounded-card" />
          </div>
        ) : (
          <>
            <Card className="mt-4 p-5">
              <p className="text-[14px] font-medium text-ink-2">Ausgegeben</p>
              <p className="tnum mt-1 text-[34px] font-bold tracking-tight text-ink">{formatMoney(total, cur)}</p>
              <div className="mt-2 flex items-start gap-2 text-[14px] leading-snug text-ink-2">
                {delta > 0 ? <TrendingUp size={17} className="mt-px shrink-0 text-danger" /> : <TrendingDown size={17} className="mt-px shrink-0 text-accent" />}
                <p>
                  <span className="tnum font-semibold text-ink">
                    {formatMoney(Math.abs(delta), cur)}
                    {deltaPct !== null && ` (${delta >= 0 ? '+' : '−'}${Math.abs(deltaPct).toFixed(0)} %)`}
                  </span>{' '}
                  {delta > 0 ? 'mehr' : 'weniger'} als {monthLabel(prev, true)}
                  {isCurrent && ` bis zum ${cutoffDay}.`}
                </p>
              </div>
            </Card>

            <SectionTitle>Nach Kategorie</SectionTitle>
            <Card className="p-4">
              {donut.length === 0 ? (
                <p className="py-10 text-center text-[15px] text-ink-3">Keine Ausgaben in diesem Monat.</p>
              ) : (
                <>
                  <div className="relative h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={donut} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="96%" paddingAngle={1.5} stroke="var(--surface)" strokeWidth={2} startAngle={90} endAngle={-270} animationDuration={700}>
                          {donut.map((c) => (
                            <Cell key={c.name} fill={c.farbe} />
                          ))}
                        </Pie>
                        <Tooltip content={<MoneyTooltip cur={cur} total={total} />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">Total</p>
                        <p className="tnum text-[19px] font-bold text-ink">{formatMoney(total, cur, { decimals: false })}</p>
                      </div>
                    </div>
                  </div>
                  {/* Legende + Werte = Tabellenansicht */}
                  <ul className="mt-3 divide-y divide-[var(--line)]">
                    {[...donut].sort((a, b) => b.value - a.value).map((c) => (
                      <li key={c.name} className="flex items-center gap-3 py-2.5">
                        <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: c.farbe }} />
                        <span className="flex-1 truncate text-[15px] text-ink">
                          {c.emoji} {c.name}
                        </span>
                        <span className="tnum text-[13px] text-ink-3">{((c.value / total) * 100).toFixed(0)} %</span>
                        <span className="tnum w-[100px] text-right text-[15px] font-semibold text-ink">{formatMoney(c.value, cur)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>

            <SectionTitle>Pro Tag</SectionTitle>
            <Card className="px-2 pb-2 pt-4">
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={days} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
                    <CartesianGrid vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 11 }} interval="preserveStartEnd" minTickGap={14} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 11 }} width={40} tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))} />
                    <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<DayTooltip cur={cur} monthLabel={monthLabel(month, true)} />} />
                    {dailyBudget > 0 && <ReferenceLine y={dailyBudget} stroke="var(--text-3)" strokeDasharray="4 4" />}
                    <Bar dataKey="value" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={14} animationDuration={600} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {dailyBudget > 0 && (
                <p className="flex items-center gap-2 px-3 pb-1 pt-1 text-[12px] text-ink-3">
                  <span className="inline-block w-5 border-t-2 border-dashed border-ink-3" /> Tagesbudget ≈ {formatMoney(dailyBudget, cur)}
                </p>
              )}
            </Card>

            <SectionTitle>Vergleich mit {monthLabel(prev, true)}</SectionTitle>
            <Card className="px-2 pb-2 pt-4">
              {compare.length === 0 ? (
                <p className="py-10 text-center text-[15px] text-ink-3">Keine Daten zum Vergleichen.</p>
              ) : (
                <div style={{ height: 56 + compare.length * 44 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compare} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barGap={2} barCategoryGap={10}>
                      <CartesianGrid horizontal={false} stroke="var(--line)" />
                      <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 11 }} tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))} />
                      <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={112} tick={{ fill: 'var(--text-2)', fontSize: 12 }} />
                      <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<CompareTooltip cur={cur} />} />
                      <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--text-2)', paddingBottom: 8 }} formatter={(v: string) => <span style={{ color: 'var(--text-2)' }}>{v === 'Diesen' ? monthLabel(month, true) : monthLabel(prev, true)}</span>} />
                      <Bar dataKey="Diesen" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={12} />
                      <Bar dataKey="Vormonat" fill="var(--text-3)" radius={[0, 4, 4, 0]} maxBarSize={12} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

const round = (n: number) => Math.round(n * 100) / 100

type TipProps = { active?: boolean; payload?: { name?: string; value?: number; payload?: Record<string, unknown> }[]; label?: string | number }

function TipBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink shadow-lg">{children}</div>
}

function MoneyTooltip({ active, payload, cur, total }: TipProps & { cur: string; total: number }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  const v = p.value ?? 0
  return (
    <TipBox>
      <p className="font-semibold">{String(p.payload?.emoji ?? '')} {p.name}</p>
      <p className="tnum text-ink-2">
        {formatMoney(v, cur)} · {total ? ((v / total) * 100).toFixed(0) : 0} %
      </p>
    </TipBox>
  )
}

function DayTooltip({ active, payload, label, cur, monthLabel: m }: TipProps & { cur: string; monthLabel: string }) {
  if (!active || !payload?.length) return null
  return (
    <TipBox>
      <p className="font-semibold">{label}. {m}</p>
      <p className="tnum text-ink-2">{formatMoney(payload[0].value ?? 0, cur)}</p>
    </TipBox>
  )
}

function CompareTooltip({ active, payload, label, cur }: TipProps & { cur: string }) {
  if (!active || !payload?.length) return null
  return (
    <TipBox>
      <p className="mb-0.5 font-semibold">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="tnum text-ink-2">
          {p.name === 'Diesen' ? 'Dieser Monat' : 'Vormonat'}: <span className="font-semibold text-ink">{formatMoney(p.value ?? 0, cur)}</span>
        </p>
      ))}
    </TipBox>
  )
}

