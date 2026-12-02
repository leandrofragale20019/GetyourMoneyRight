export interface Expense {
  id: string
  /** ISO-Zeitstempel */
  datum: string
  betrag: number
  kategorie: string
  haendler: string
  notiz: string
  /** app | tap | applepay | … */
  quelle: string
  /** Nur lokal: noch nicht mit dem Sheet synchronisiert */
  pending?: boolean
}

export interface Settings {
  waehrung: string
  einkommen: number
  sparziel: number
}

export interface FixedCost {
  name: string
  betrag: number
}

export interface Category {
  name: string
  emoji: string
  farbe: string
}

export interface SettingsBundle {
  settings: Settings
  fixedCosts: FixedCost[]
  categories: Category[]
}

export interface NewExpense {
  id: string
  datum: string
  betrag: number
  kategorie: string
  haendler?: string
  notiz?: string
  quelle: string
}

export interface AddExpenseResult {
  expense: Expense
  remaining: number
  message: string
}

export interface Backend {
  ping(): Promise<void>
  getSettings(): Promise<SettingsBundle>
  getExpenses(month: string): Promise<Expense[]>
  addExpense(e: NewExpense): Promise<AddExpenseResult>
  updateExpense(id: string, patch: Partial<Pick<Expense, 'betrag' | 'kategorie' | 'notiz'>>): Promise<void>
  deleteExpense(id: string): Promise<void>
  updateSettings(s: Partial<Settings>): Promise<Settings>
  upsertFixedCost(f: FixedCost, oldName?: string): Promise<FixedCost[]>
  deleteFixedCost(name: string): Promise<void>
  upsertCategory(c: Category, oldName?: string): Promise<Category[]>
  deleteCategory(name: string): Promise<void>
}

/** Server hat geantwortet, aber mit Fehler (ok:false) → nicht erneut versuchen. */
export class ApiError extends Error {}
/** Keine Verbindung / Timeout → später erneut versuchen. */
export class NetworkError extends Error {}

export const FALLBACK_CATEGORY = 'Other'
