import {
  ApiError,
  NetworkError,
  type Backend,
  type Category,
  type Expense,
  type FixedCost,
  type Settings,
  type SettingsBundle,
} from './types'

const TIMEOUT_MS = 20000

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  let res: Response
  try {
    // Apps Script antwortet mit 302 → script.googleusercontent.com; fetch folgt automatisch.
    res = await fetch(input, { ...init, redirect: 'follow', signal: ctrl.signal })
  } catch (e) {
    throw new NetworkError(e instanceof Error ? e.message : 'Netzwerkfehler')
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) {
    if (res.status >= 500 || res.status === 429) throw new NetworkError(`HTTP ${res.status}`)
    throw new ApiError(`HTTP ${res.status}`)
  }
  let json: { ok: boolean; error?: string } & T
  try {
    json = await res.json()
  } catch {
    // Meist eine HTML-Seite von Google (falsche URL oder Zugriff nicht "Jeder").
    throw new ApiError('Antwort ist kein JSON – stimmt die URL und ist der Zugriff auf "Jeder" gesetzt?')
  }
  if (!json.ok) throw new ApiError(json.error ?? 'Unbekannter Fehler')
  return json
}

export function createAppsScriptBackend(url: string, token: string): Backend {
  const get = <T>(action: string, extra: Record<string, string> = {}) => {
    const q = new URLSearchParams({ action, token, ...extra })
    return request<T>(`${url}?${q}`)
  }
  // text/plain → "simple request", kein CORS-Preflight (den Apps Script nicht beantwortet).
  const post = <T>(action: string, body: Record<string, unknown>) =>
    request<T>(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token, ...body }),
    })

  return {
    async ping() {
      await get('ping')
    },
    async getSettings() {
      const r = await get<SettingsBundle>('settings')
      return { settings: r.settings, fixedCosts: r.fixedCosts, categories: r.categories }
    },
    async getExpenses(month) {
      return (await get<{ expenses: Expense[] }>('expenses', { month })).expenses
    },
    async addExpense(e) {
      const r = await post<{ expense: Expense; remaining: number; message: string }>('addExpense', { ...e })
      return { expense: r.expense, remaining: r.remaining, message: r.message }
    },
    async updateExpense(id, patch) {
      await post('updateExpense', { id, ...patch })
    },
    async deleteExpense(id) {
      await post('deleteExpense', { id })
    },
    async updateSettings(s) {
      return (await post<{ settings: Settings }>('updateSettings', { ...s })).settings
    },
    async upsertFixedCost(f, oldName) {
      return (await post<{ fixedCosts: FixedCost[] }>('upsertFixedCost', { ...f, oldName })).fixedCosts
    },
    async deleteFixedCost(name) {
      await post('deleteFixedCost', { name })
    },
    async upsertCategory(c, oldName) {
      return (await post<{ categories: Category[] }>('upsertCategory', { ...c, oldName })).categories
    },
    async deleteCategory(name) {
      await post('deleteCategory', { name })
    },
  }
}
