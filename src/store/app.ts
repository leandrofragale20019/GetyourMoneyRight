import { create } from 'zustand'
import { createAppsScriptBackend } from '../api/appsScript'
import { createMockBackend, DEFAULT_CATEGORIES, resetMock } from '../api/mock'
import {
  ApiError,
  FALLBACK_CATEGORY,
  NetworkError,
  type Backend,
  type Category,
  type Expense,
  type FixedCost,
  type Settings,
} from '../api/types'
import { monthKey, monthOf, shiftMonth } from '../lib/month'
import { readJson, removeKey, writeJson } from '../lib/storage'
import { toast } from './toasts'

export type Config = { mode: 'mock' } | { mode: 'remote'; url: string; token: string }

type QueueOp =
  | { kind: 'add'; expense: Expense }
  | { kind: 'update'; id: string; patch: Partial<Pick<Expense, 'betrag' | 'kategorie' | 'notiz'>> }
  | { kind: 'delete'; id: string }

interface Cache {
  settings: Settings
  fixedCosts: FixedCost[]
  categories: Category[]
  expensesByMonth: Record<string, Expense[]>
  lastSync: number | null
}

const K = {
  config: 'spendtap.config',
  onboarded: 'spendtap.onboarded',
  cache: 'spendtap.cache',
  queue: 'spendtap.queue',
}

const emptyCache: Cache = {
  settings: { waehrung: 'CHF', einkommen: 0, sparziel: 0 },
  fixedCosts: [],
  categories: DEFAULT_CATEGORIES,
  expensesByMonth: {},
  lastSync: null,
}

export function makeBackend(c: Config): Backend {
  return c.mode === 'mock' ? createMockBackend() : createAppsScriptBackend(c.url, c.token)
}

interface AppState extends Cache {
  config: Config | null
  onboarded: boolean
  /** Erstes Laden ohne Cache → Skeletons */
  loading: boolean
  refreshing: boolean
  online: boolean
  queue: QueueOp[]

  init(): Promise<void>
  connect(config: Config): void
  finishOnboarding(): void
  refresh(opts?: { silent?: boolean }): Promise<void>
  loadMonth(month: string): Promise<void>
  flushQueue(): Promise<void>
  setOnline(v: boolean): void

  addExpense(input: { betrag: number; kategorie: string; notiz?: string; haendler?: string }): Promise<string | null>
  updateExpense(id: string, patch: Partial<Pick<Expense, 'betrag' | 'kategorie' | 'notiz'>>): Promise<void>
  deleteExpense(id: string): Promise<void>

  saveSettings(s: Partial<Settings>): Promise<boolean>
  upsertFixedCost(f: FixedCost, oldName?: string): Promise<boolean>
  deleteFixedCost(name: string): Promise<boolean>
  upsertCategory(c: Category, oldName?: string): Promise<boolean>
  deleteCategory(name: string): Promise<boolean>

  resetAll(): void
}

const cached = readJson<Cache>(K.cache, emptyCache)

export const useApp = create<AppState>((set, get) => {
  const api = () => {
    const c = get().config
    if (!c) throw new ApiError('Kein Backend konfiguriert')
    return makeBackend(c)
  }

  const persistQueue = (queue: QueueOp[]) => {
    set({ queue })
    writeJson(K.queue, queue)
  }

  const setMonth = (month: string, fn: (list: Expense[]) => Expense[]) => {
    const all = get().expensesByMonth
    set({ expensesByMonth: { ...all, [month]: sortDesc(fn(all[month] ?? [])) } })
  }

  const findExpense = (id: string): Expense | undefined => {
    for (const list of Object.values(get().expensesByMonth)) {
      const hit = list.find((e) => e.id === id)
      if (hit) return hit
    }
  }

  /** Einstellungen ändern geht nur online – sonst Fehlermeldung. */
  const guarded = async (fn: () => Promise<void>, okText?: string): Promise<boolean> => {
    if (!get().online) {
      toast.error('Offline – Einstellungen können nur online geändert werden')
      return false
    }
    try {
      await fn()
      if (okText) toast.success(okText)
      return true
    } catch (e) {
      toast.error(errorText(e))
      return false
    }
  }

  return {
    ...cached,
    config: readJson<Config | null>(K.config, null),
    onboarded: readJson<boolean>(K.onboarded, false),
    loading: cached.lastSync === null,
    refreshing: false,
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    queue: readJson<QueueOp[]>(K.queue, []),

    async init() {
      if (!get().config) {
        set({ loading: false })
        return
      }
      await get().refresh({ silent: true })
    },

    connect(config) {
      writeJson(K.config, config)
      set({ config })
    },

    finishOnboarding() {
      writeJson(K.onboarded, true)
      set({ onboarded: true })
    },

    setOnline(v) {
      set({ online: v })
      if (v) void get().flushQueue().then(() => get().refresh({ silent: true }))
    },

    async refresh({ silent = false } = {}) {
      if (!get().config) return
      if (!get().online) {
        set({ loading: false })
        if (!silent) toast.info('Offline – zeige gespeicherte Daten')
        return
      }
      set({ refreshing: true })
      try {
        await get().flushQueue()
        const cur = monthKey()
        const prev = shiftMonth(cur, -1)
        const b = api()
        const [bundle, curList, prevList] = await Promise.all([b.getSettings(), b.getExpenses(cur), b.getExpenses(prev)])
        set({
          ...bundle,
          expensesByMonth: {
            ...get().expensesByMonth,
            [cur]: mergePending(curList, get().expensesByMonth[cur]),
            [prev]: mergePending(prevList, get().expensesByMonth[prev]),
          },
          lastSync: Date.now(),
        })
      } catch (e) {
        if (!silent || get().lastSync === null) toast.error(errorText(e))
      } finally {
        set({ refreshing: false, loading: false })
      }
    },

    async loadMonth(month) {
      if (!get().config || !get().online) return
      try {
        const list = await api().getExpenses(month)
        set({ expensesByMonth: { ...get().expensesByMonth, [month]: mergePending(list, get().expensesByMonth[month]) } })
      } catch (e) {
        toast.error(errorText(e))
      }
    },

    async flushQueue() {
      let queue = [...get().queue]
      if (!queue.length || !get().config) return
      const b = api()
      while (queue.length) {
        const op = queue[0]
        try {
          if (op.kind === 'add') {
            const { pending: _pending, ...payload } = op.expense
            const { expense } = await b.addExpense(payload)
            setMonth(monthOf(expense.datum), (l) => l.map((e) => (e.id === expense.id ? { ...expense, pending: false } : e)))
          } else if (op.kind === 'update') {
            await b.updateExpense(op.id, op.patch)
          } else {
            await b.deleteExpense(op.id)
          }
        } catch (e) {
          if (e instanceof NetworkError) break // später erneut
          toast.error(`Sync fehlgeschlagen: ${errorText(e)}`)
          if (op.kind === 'add') setMonth(monthOf(op.expense.datum), (l) => l.filter((x) => x.id !== op.expense.id))
        }
        queue = queue.slice(1)
        persistQueue(queue)
      }
    },

    async addExpense({ betrag, kategorie, notiz = '', haendler = '' }) {
      const expense: Expense = {
        id: crypto.randomUUID(),
        datum: new Date().toISOString(),
        betrag,
        kategorie: kategorie || FALLBACK_CATEGORY,
        haendler,
        notiz,
        quelle: 'app',
        pending: true,
      }
      const month = monthOf(expense.datum)
      setMonth(month, (l) => [expense, ...l]) // optimistisch

      const enqueue = () => {
        persistQueue([...get().queue, { kind: 'add', expense }])
        toast.info('Offline gespeichert – wird später synchronisiert')
        return null
      }
      if (!get().online) return enqueue()
      try {
        const r = await api().addExpense(expense)
        setMonth(month, (l) => l.map((e) => (e.id === expense.id ? { ...r.expense, pending: false } : e)))
        return r.message
      } catch (e) {
        if (e instanceof NetworkError) return enqueue()
        setMonth(month, (l) => l.filter((x) => x.id !== expense.id)) // zurückrollen
        toast.error(`Nicht gespeichert: ${errorText(e)}`)
        return null
      }
    },

    async updateExpense(id, patch) {
      const before = findExpense(id)
      if (!before) return
      const month = monthOf(before.datum)
      setMonth(month, (l) => l.map((e) => (e.id === id ? { ...e, ...patch } : e)))

      // Noch nicht synchronisiert? Dann einfach den Eintrag in der Queue anpassen.
      const queuedAdd = get().queue.find((op) => op.kind === 'add' && op.expense.id === id)
      if (queuedAdd) {
        persistQueue(get().queue.map((op) => (op === queuedAdd && op.kind === 'add' ? { ...op, expense: { ...op.expense, ...patch } } : op)))
        return
      }
      if (!get().online) {
        persistQueue([...get().queue, { kind: 'update', id, patch }])
        return
      }
      try {
        await api().updateExpense(id, patch)
      } catch (e) {
        if (e instanceof NetworkError) {
          persistQueue([...get().queue, { kind: 'update', id, patch }])
          return
        }
        setMonth(month, (l) => l.map((x) => (x.id === id ? before : x)))
        toast.error(`Nicht geändert: ${errorText(e)}`)
      }
    },

    async deleteExpense(id) {
      const before = findExpense(id)
      if (!before) return
      const month = monthOf(before.datum)
      setMonth(month, (l) => l.filter((e) => e.id !== id))

      const hadQueuedAdd = get().queue.some((op) => op.kind === 'add' && op.expense.id === id)
      if (hadQueuedAdd) {
        persistQueue(get().queue.filter((op) => !(('expense' in op && op.expense.id === id) || ('id' in op && op.id === id))))
        return
      }
      if (!get().online) {
        persistQueue([...get().queue, { kind: 'delete', id }])
        return
      }
      try {
        await api().deleteExpense(id)
      } catch (e) {
        if (e instanceof NetworkError) {
          persistQueue([...get().queue, { kind: 'delete', id }])
          return
        }
        setMonth(month, (l) => [...l, before])
        toast.error(`Nicht gelöscht: ${errorText(e)}`)
      }
    },

    saveSettings: (s) =>
      guarded(async () => {
        const settings = await api().updateSettings(s)
        set({ settings })
      }),

    upsertFixedCost: (f, oldName) =>
      guarded(async () => {
        const fixedCosts = await api().upsertFixedCost(f, oldName)
        set({ fixedCosts })
      }),

    deleteFixedCost: (name) =>
      guarded(async () => {
        await api().deleteFixedCost(name)
        set({ fixedCosts: get().fixedCosts.filter((f) => f.name !== name) })
      }),

    upsertCategory: (c, oldName) =>
      guarded(async () => {
        const categories = await api().upsertCategory(c, oldName)
        const renamed = oldName && oldName !== c.name
        const byMonth = renamed
          ? Object.fromEntries(
              Object.entries(get().expensesByMonth).map(([m, l]) => [m, l.map((e) => (e.kategorie === oldName ? { ...e, kategorie: c.name } : e))]),
            )
          : get().expensesByMonth
        set({ categories, expensesByMonth: byMonth })
      }),

    deleteCategory: (name) =>
      guarded(async () => {
        await api().deleteCategory(name)
        set({
          categories: get().categories.filter((c) => c.name !== name),
          expensesByMonth: Object.fromEntries(
            Object.entries(get().expensesByMonth).map(([m, l]) => [m, l.map((e) => (e.kategorie === name ? { ...e, kategorie: FALLBACK_CATEGORY } : e))]),
          ),
        })
      }),

    resetAll() {
      Object.values(K).forEach(removeKey)
      resetMock()
      set({ ...emptyCache, config: null, onboarded: false, queue: [], loading: false })
    },
  }
})

// Cache bei jeder Datenänderung sichern (für Offline-Start & Sofortanzeige).
useApp.subscribe((s, prev) => {
  if (
    s.settings !== prev.settings ||
    s.fixedCosts !== prev.fixedCosts ||
    s.categories !== prev.categories ||
    s.expensesByMonth !== prev.expensesByMonth ||
    s.lastSync !== prev.lastSync
  ) {
    const cache: Cache = {
      settings: s.settings,
      fixedCosts: s.fixedCosts,
      categories: s.categories,
      expensesByMonth: s.expensesByMonth,
      lastSync: s.lastSync,
    }
    writeJson(K.cache, cache)
  }
})

function sortDesc(list: Expense[]) {
  return [...list].sort((a, b) => (a.datum < b.datum ? 1 : -1))
}

/** Server-Liste + lokal noch nicht synchronisierte Einträge. */
function mergePending(server: Expense[], local: Expense[] | undefined): Expense[] {
  const pending = (local ?? []).filter((e) => e.pending && !server.some((s) => s.id === e.id))
  return sortDesc([...pending, ...server])
}

export function errorText(e: unknown): string {
  if (e instanceof NetworkError) return 'Keine Verbindung zum Server'
  if (e instanceof Error) return e.message
  return String(e)
}
