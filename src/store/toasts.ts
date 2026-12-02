import { create } from 'zustand'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  text: string
}

interface ToastState {
  toasts: Toast[]
  show: (text: string, kind?: ToastKind) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  show: (text, kind = 'info') => {
    const id = nextId++
    set({ toasts: [...get().toasts.slice(-2), { id, kind, text }] })
    setTimeout(() => get().dismiss(id), kind === 'error' ? 4500 : 2800)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))

export const toast = {
  success: (t: string) => useToasts.getState().show(t, 'success'),
  error: (t: string) => useToasts.getState().show(t, 'error'),
  info: (t: string) => useToasts.getState().show(t, 'info'),
}
