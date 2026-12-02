import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from '../store/toasts'

export function CopyField({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setDone(true)
      setTimeout(() => setDone(false), 1500)
    } catch {
      toast.error('Kopieren nicht möglich – bitte manuell markieren')
    }
  }
  return (
    <div className="rounded-2xl bg-surface-2 p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">{label}</span>
        <button type="button" onClick={copy} className="flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent">
          {done ? <Check size={13} /> : <Copy size={13} />}
          {done ? 'Kopiert' : 'Kopieren'}
        </button>
      </div>
      <pre className={`whitespace-pre-wrap break-all text-[12.5px] leading-snug text-ink ${mono ? 'font-mono' : ''} select-text`}>{value}</pre>
    </div>
  )
}
