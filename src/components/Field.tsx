import type { InputHTMLAttributes } from 'react'

export function Field({ label, hint, suffix, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-[13px] font-medium text-ink-2">{label}</span>
      <div className="flex items-center rounded-2xl border border-line bg-surface px-4 focus-within:border-accent">
        <input className="h-[52px] w-full min-w-0 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-3" {...rest} />
        {suffix && <span className="ml-2 shrink-0 text-[15px] text-ink-3">{suffix}</span>}
      </div>
      {hint && <span className="mt-1.5 block px-1 text-[12.5px] text-ink-3">{hint}</span>}
    </label>
  )
}

export function PrimaryButton({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`h-[54px] w-full rounded-2xl bg-accent text-[17px] font-semibold text-on-accent transition active:scale-[0.98] active:opacity-90 disabled:opacity-40 ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function SecondaryButton({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`h-[50px] w-full rounded-2xl bg-surface-2 text-[16px] font-semibold text-ink transition active:scale-[0.98] disabled:opacity-40 ${className}`} {...rest}>
      {children}
    </button>
  )
}
