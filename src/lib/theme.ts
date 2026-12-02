import { create } from 'zustand'

export type ThemePref = 'system' | 'light' | 'dark'
const KEY = 'spendtap.theme'

function read(): ThemePref {
  try {
    return (localStorage.getItem(KEY) as ThemePref) || 'system'
  } catch {
    return 'system'
  }
}

const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null

export function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && !!mq?.matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0b0f' : '#f2f2f6')
}

export const useTheme = create<{ pref: ThemePref; setPref: (p: ThemePref) => void }>((set) => ({
  pref: read(),
  setPref: (pref) => {
    try {
      localStorage.setItem(KEY, pref)
    } catch {
      /* ignore */
    }
    applyTheme(pref)
    set({ pref })
  },
}))

mq?.addEventListener('change', () => applyTheme(useTheme.getState().pref))
