/** CHF 1'234.50 – Schweizer Format, unabhängig von der Browser-Locale. */
export function formatMoney(n: number, currency = 'CHF', opts: { sign?: boolean; decimals?: boolean } = {}): string {
  const { sign = false, decimals = true } = opts
  const neg = n < 0
  const abs = Math.abs(n)
  const fixed = decimals ? abs.toFixed(2) : Math.round(abs).toString()
  const [int, dec] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, "'")
  const prefix = neg ? '−' : sign ? '+' : ''
  return `${prefix}${currency} ${grouped}${dec ? '.' + dec : ''}`
}

/** Nur die Zahl, ohne Währung. */
export function formatNumber(n: number, decimals = true): string {
  return formatMoney(n, '', { decimals }).trim()
}

/** "12,50" / "CHF 12.50" / "1'234.50" → 12.5 */
export function parseAmount(v: string | number): number {
  if (typeof v === 'number') return Math.round(Math.abs(v) * 100) / 100
  let s = v.replace(/[^\d.,'-]/g, '').replace(/'/g, '').replace(/^-/, '')
  if (s.includes(',') && s.includes('.')) {
    s = s.indexOf(',') < s.indexOf('.') ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.')
  } else {
    s = s.replace(',', '.')
  }
  const n = parseFloat(s)
  return Number.isNaN(n) ? 0 : Math.round(n * 100) / 100
}

export const round2 = (n: number) => Math.round(n * 100) / 100
