import { categoryForMerchant, computeSummary } from '../lib/budget'
import { formatMoney } from '../lib/money'
import { monthKey, monthOf } from '../lib/month'
import { ApiError, FALLBACK_CATEGORY, type Backend, type Category, type Expense, type FixedCost, type Settings } from './types'

/**
 * Demo-Backend ohne Google Sheet: alles im localStorage, gleiche Logik wie Code.gs.
 * Aktivieren: im Onboarding "Ohne Backend ausprobieren" wählen.
 */

const KEY = 'spendtap.mock'

interface MockDb {
  settings: Settings
  fixedCosts: FixedCost[]
  categories: Category[]
  expenses: Expense[]
}

export const DEFAULT_CATEGORIES: Category[] = [
  { name: 'Essen', emoji: '🍔', farbe: '#eb6834' },
  { name: 'Einkauf', emoji: '🛒', farbe: '#1baf7a' },
  { name: 'Transport', emoji: '🚆', farbe: '#2a78d6' },
  { name: 'Freizeit', emoji: '🎉', farbe: '#e87ba4' },
  { name: 'Shopping', emoji: '🛍️', farbe: '#6250d6' },
  { name: 'Gesundheit', emoji: '💊', farbe: '#e34948' },
  { name: 'Wohnen', emoji: '🏠', farbe: '#eda100' },
  { name: FALLBACK_CATEGORY, emoji: '📦', farbe: '#8a8a85' },
]

function seed(): MockDb {
  const now = new Date()
  const samples: [number, string, string, string][] = [
    [12.5, 'Essen', 'Migros Restaurant', 'applepay'],
    [64.3, 'Einkauf', 'Coop', 'applepay'],
    [4.4, 'Transport', 'SBB', 'tap'],
    [28.0, 'Freizeit', 'Kino Abaton', 'app'],
    [89.9, 'Shopping', 'Zalando', 'app'],
    [7.8, 'Essen', 'Starbucks', 'applepay'],
    [41.2, 'Einkauf', 'Migros', 'applepay'],
    [19.0, 'Gesundheit', 'Apotheke', 'tap'],
    [15.5, 'Essen', 'Tibits', 'applepay'],
    [3.2, 'Transport', 'ZVV', 'tap'],
  ]
  const expenses: Expense[] = []
  // Aktueller Monat: auf die vergangenen Tage verteilt.
  samples.forEach(([betrag, kategorie, haendler, quelle], i) => {
    const d = new Date(now)
    d.setDate(Math.max(1, now.getDate() - Math.floor(i * 1.3)))
    d.setHours(8 + ((i * 3) % 12), (i * 17) % 60)
    if (d > now) d.setTime(now.getTime() - (i + 1) * 3600_000)
    expenses.push({ id: crypto.randomUUID(), datum: d.toISOString(), betrag, kategorie, haendler, notiz: '', quelle })
  })
  // Vormonat: etwas andere Verteilung für den Vergleich.
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const prevDays = new Date(prev.getFullYear(), prev.getMonth() + 1, 0).getDate()
  samples.concat(samples).forEach(([betrag, kategorie, haendler, quelle], i) => {
    const d = new Date(prev.getFullYear(), prev.getMonth(), 1 + ((i * 7) % prevDays), 12, 0)
    expenses.push({ id: crypto.randomUUID(), datum: d.toISOString(), betrag: Math.round(betrag * (0.7 + (i % 5) * 0.15) * 100) / 100, kategorie, haendler, notiz: '', quelle })
  })
  return {
    settings: { waehrung: 'CHF', einkommen: 5200, sparziel: 600 },
    fixedCosts: [
      { name: 'Miete', betrag: 1650 },
      { name: 'Krankenkasse', betrag: 389.5 },
      { name: 'Handy-Abo', betrag: 35 },
      { name: 'Halbtax / ÖV', betrag: 85 },
    ],
    categories: DEFAULT_CATEGORIES,
    expenses,
  }
}

function load(): MockDb {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  const db = seed()
  save(db)
  return db
}

function save(db: MockDb) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* ignore */
  }
}

export function resetMock() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

const delay = <T>(v: T, ms = 280) => new Promise<T>((r) => setTimeout(() => r(v), ms))

export function createMockBackend(): Backend {
  return {
    ping: () => delay(undefined),
    getSettings: () => {
      const db = load()
      return delay({ settings: db.settings, fixedCosts: db.fixedCosts, categories: db.categories })
    },
    getExpenses: (month) => {
      const list = load()
        .expenses.filter((e) => monthOf(e.datum) === month)
        .sort((a, b) => (a.datum < b.datum ? 1 : -1))
      return delay(list)
    },
    addExpense: (e) => {
      if (!(e.betrag > 0)) return Promise.reject(new ApiError('betrag fehlt oder ist ungültig'))
      const db = load()
      const names = db.categories.map((c) => c.name)
      let kategorie = e.kategorie
      if (!kategorie || !names.includes(kategorie)) kategorie = categoryForMerchant(e.haendler ?? '', db.expenses, names)
      const expense: Expense = { id: e.id, datum: e.datum, betrag: e.betrag, kategorie, haendler: e.haendler ?? '', notiz: e.notiz ?? '', quelle: e.quelle }
      if (!db.expenses.some((x) => x.id === e.id)) db.expenses.push(expense)
      save(db)
      const month = monthKey()
      const s = computeSummary(db.settings, db.fixedCosts, db.expenses.filter((x) => monthOf(x.datum) === month))
      const cur = db.settings.waehrung
      return delay({
        expense,
        remaining: s.remaining,
        message: `${formatMoney(e.betrag, cur)} erfasst (${kategorie}) – noch ${formatMoney(s.remaining, cur)} übrig`,
      })
    },
    updateExpense: (id, patch) => {
      const db = load()
      const x = db.expenses.find((e) => e.id === id)
      if (!x) return Promise.reject(new ApiError('Ausgabe nicht gefunden'))
      Object.assign(x, patch)
      save(db)
      return delay(undefined)
    },
    deleteExpense: (id) => {
      const db = load()
      db.expenses = db.expenses.filter((e) => e.id !== id)
      save(db)
      return delay(undefined)
    },
    updateSettings: (s) => {
      const db = load()
      db.settings = { ...db.settings, ...s }
      save(db)
      return delay(db.settings)
    },
    upsertFixedCost: (f, oldName) => {
      const db = load()
      const i = db.fixedCosts.findIndex((x) => x.name === (oldName ?? f.name))
      if (i >= 0) db.fixedCosts[i] = f
      else db.fixedCosts.push(f)
      save(db)
      return delay(db.fixedCosts)
    },
    deleteFixedCost: (name) => {
      const db = load()
      db.fixedCosts = db.fixedCosts.filter((f) => f.name !== name)
      save(db)
      return delay(undefined)
    },
    upsertCategory: (c, oldName) => {
      const db = load()
      if (oldName === FALLBACK_CATEGORY && c.name !== FALLBACK_CATEGORY) return Promise.reject(new ApiError('"Other" kann nicht umbenannt werden'))
      const i = db.categories.findIndex((x) => x.name === (oldName ?? c.name))
      if (i >= 0) db.categories[i] = c
      else db.categories.push(c)
      if (oldName && oldName !== c.name) db.expenses.forEach((e) => e.kategorie === oldName && (e.kategorie = c.name))
      save(db)
      return delay(db.categories)
    },
    deleteCategory: (name) => {
      if (name === FALLBACK_CATEGORY) return Promise.reject(new ApiError('"Other" kann nicht gelöscht werden'))
      const db = load()
      db.categories = db.categories.filter((c) => c.name !== name)
      db.expenses.forEach((e) => e.kategorie === name && (e.kategorie = FALLBACK_CATEGORY))
      save(db)
      return delay(undefined)
    },
  }
}
