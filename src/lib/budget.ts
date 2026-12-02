import type { Expense, FixedCost, Settings } from '../api/types'
import { FALLBACK_CATEGORY } from '../api/types'
import { round2 } from './money'

export interface Summary {
  income: number
  fixed: number
  save: number
  /** Einkommen − Fixkosten − Sparziel */
  budget: number
  spent: number
  /** budget − spent = "Total Remaining" */
  remaining: number
}

export function computeSummary(settings: Settings, fixedCosts: FixedCost[], expenses: Expense[]): Summary {
  const fixed = round2(fixedCosts.reduce((s, f) => s + f.betrag, 0))
  const spent = round2(expenses.reduce((s, e) => s + e.betrag, 0))
  const budget = round2(settings.einkommen - fixed - settings.sparziel)
  return { income: settings.einkommen, fixed, save: settings.sparziel, budget, spent, remaining: round2(budget - spent) }
}

export function normalizeMerchant(m: string): string {
  return m
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\b(ag|gmbh|sa|ltd|inc)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Gleiche Regel wie im Apps Script: letzte echte Zuordnung dieses Händlers. */
export function categoryForMerchant(merchant: string, history: Expense[], validCategories: string[]): string {
  const key = normalizeMerchant(merchant)
  if (!key) return FALLBACK_CATEGORY
  const sorted = [...history].sort((a, b) => (a.datum < b.datum ? 1 : -1))
  const hit = sorted.find(
    (e) => e.kategorie !== FALLBACK_CATEGORY && normalizeMerchant(e.haendler) === key && validCategories.includes(e.kategorie),
  )
  return hit?.kategorie ?? FALLBACK_CATEGORY
}
