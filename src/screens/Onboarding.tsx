import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, ChevronLeft, FlaskConical, Loader2, Plus, Sheet as SheetIcon, X } from 'lucide-react'
import { useState } from 'react'
import { type FixedCost, type SettingsBundle } from '../api/types'
import { Field, PrimaryButton, SecondaryButton } from '../components/Field'
import { formatMoney, parseAmount } from '../lib/money'
import { errorText, makeBackend, useApp, type Config } from '../store/app'
import { toast } from '../store/toasts'
import { Logo } from '../components/Logo'

type Step = 'welcome' | 'connect' | 'currency' | 'income' | 'fixed' | 'save' | 'done'
const FLOW: Step[] = ['welcome', 'connect', 'currency', 'income', 'fixed', 'save', 'done']
const CURRENCIES = ['CHF', 'EUR', 'USD', 'GBP']

export function Onboarding() {
  const connect = useApp((s) => s.connect)
  const finish = useApp((s) => s.finishOnboarding)
  const refresh = useApp((s) => s.refresh)
  const existing = useApp((s) => s.config)

  const [step, setStep] = useState<Step>(existing ? 'currency' : 'welcome')
  const [dir, setDir] = useState(1)
  const [mode, setMode] = useState<'remote' | 'mock'>(existing?.mode ?? 'remote')
  const [url, setUrl] = useState(existing?.mode === 'remote' ? existing.url : '')
  const [token, setToken] = useState(existing?.mode === 'remote' ? existing.token : '')
  const [testing, setTesting] = useState(false)
  const [verified, setVerified] = useState(false)
  const [original, setOriginal] = useState<SettingsBundle | null>(null)

  const [currency, setCurrency] = useState('CHF')
  const [income, setIncome] = useState('')
  const [fixed, setFixed] = useState<FixedCost[]>([])
  const [newName, setNewName] = useState('')
  const [newAmount, setNewAmount] = useState('')
  const [savings, setSavings] = useState('')
  const [saving, setSaving] = useState(false)

  const config: Config = mode === 'mock' ? { mode: 'mock' } : { mode: 'remote', url: url.trim(), token: token.trim() }

  const go = (to: Step) => {
    setDir(FLOW.indexOf(to) >= FLOW.indexOf(step) ? 1 : -1)
    setStep(to)
  }

  /** Bestehende Werte aus dem Sheet übernehmen (z.B. zweites Gerät). */
  const prefill = async (c: Config) => {
    const bundle = await makeBackend(c).getSettings()
    setOriginal(bundle)
    setCurrency(bundle.settings.waehrung || 'CHF')
    if (bundle.settings.einkommen) setIncome(String(bundle.settings.einkommen))
    if (bundle.settings.sparziel) setSavings(String(bundle.settings.sparziel))
    setFixed(bundle.fixedCosts)
  }

  const testConnection = async () => {
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(config.mode === 'remote' ? config.url : '')) {
      toast.error('Die URL muss mit https://script.google.com/macros/s/ beginnen und auf /exec enden')
      return
    }
    setTesting(true)
    try {
      await makeBackend(config).ping()
      await prefill(config)
      setVerified(true)
      toast.success('Verbindung steht')
    } catch (e) {
      setVerified(false)
      toast.error(errorText(e))
    } finally {
      setTesting(false)
    }
  }

  const startDemo = async () => {
    setMode('mock')
    try {
      await prefill({ mode: 'mock' })
    } catch {
      /* Demo hat immer Daten */
    }
    go('currency')
  }

  const addFixed = () => {
    const amount = parseAmount(newAmount)
    if (!newName.trim() || !(amount > 0)) return
    setFixed((f) => [...f.filter((x) => x.name !== newName.trim()), { name: newName.trim(), betrag: amount }])
    setNewName('')
    setNewAmount('')
  }

  const incomeN = parseAmount(income)
  const savingsN = parseAmount(savings)
  const fixedSum = fixed.reduce((s, f) => s + f.betrag, 0)
  const budget = incomeN - fixedSum - savingsN

  const complete = async () => {
    setSaving(true)
    try {
      const b = makeBackend(config)
      await b.updateSettings({ waehrung: currency, einkommen: incomeN, sparziel: savingsN })
      const removed = (original?.fixedCosts ?? []).filter((o) => !fixed.some((f) => f.name === o.name))
      for (const r of removed) await b.deleteFixedCost(r.name)
      for (const f of fixed) await b.upsertFixedCost(f)
      connect(config)
      finish()
      await refresh({ silent: true })
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const visibleFlow = mode === 'mock' ? FLOW.filter((s) => s !== 'connect') : FLOW
  const progress = Math.max(0, visibleFlow.indexOf(step)) / (visibleFlow.length - 1)
  const prevStep = (() => {
    const i = visibleFlow.indexOf(step)
    return i > 0 ? visibleFlow[i - 1] : null
  })()

  return (
    <div className="pt-safe pb-safe flex h-full flex-col bg-bg">
      {step !== 'welcome' && (
        <div className="flex items-center gap-3 px-4 pt-3">
          <button type="button" onClick={() => prevStep && go(prevStep)} className="grid size-9 place-items-center rounded-full bg-surface text-ink" aria-label="Zurück">
            <ChevronLeft size={22} />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--track)]">
            <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${progress * 100}%` }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} />
          </div>
        </div>
      )}

      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d * 60, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d * -60, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="scroll-area absolute inset-0 flex flex-col px-5 pb-6 pt-6"
          >
            {step === 'welcome' && (
              <div className="flex flex-1 flex-col">
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                  <Logo size={88} />
                  <h1 className="mt-6 text-[34px] font-bold tracking-tight text-ink">SpendTap</h1>
                  <p className="mt-2 max-w-xs text-[17px] text-ink-2">Weisst du jederzeit, wie viel du diesen Monat noch ausgeben kannst.</p>
                </div>
                <div className="space-y-3">
                  <PrimaryButton onClick={() => { setMode('remote'); go('connect') }}>Mit Google Sheet verbinden</PrimaryButton>
                  <SecondaryButton onClick={startDemo} className="flex items-center justify-center gap-2">
                    <FlaskConical size={18} /> Ohne Backend ausprobieren
                  </SecondaryButton>
                </div>
              </div>
            )}

            {step === 'connect' && (
              <StepLayout title="Verbindung" subtitle="Füge die Web-App-URL deines Apps Scripts und den Token aus Code.gs ein.">
                <div className="space-y-4">
                  <Field label="Apps-Script-URL" placeholder="https://script.google.com/macros/s/…/exec" value={url} onChange={(e) => { setUrl(e.target.value); setVerified(false) }} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
                  <Field label="Token" placeholder="Dein geheimer Token" value={token} onChange={(e) => { setToken(e.target.value); setVerified(false) }} autoCapitalize="off" autoCorrect="off" spellCheck={false} type="password" />
                  <SecondaryButton onClick={testConnection} disabled={!url || !token || testing} className="flex items-center justify-center gap-2">
                    {testing ? <Loader2 size={18} className="animate-spin" /> : verified ? <CheckCircle2 size={18} className="text-accent" /> : <SheetIcon size={18} />}
                    {testing ? 'Teste…' : verified ? 'Verbunden' : 'Verbindung testen'}
                  </SecondaryButton>
                  <p className="px-1 text-[13px] text-ink-3">Wie du das Script bereitstellst, steht im README unter „Google Sheet einrichten“.</p>
                </div>
                <PrimaryButton onClick={() => go('currency')} disabled={!verified}>Weiter</PrimaryButton>
              </StepLayout>
            )}

            {step === 'currency' && (
              <StepLayout title="Währung" subtitle="In welcher Währung planst du dein Budget?">
                <div className="grid grid-cols-2 gap-3">
                  {CURRENCIES.map((c) => (
                    <button key={c} type="button" onClick={() => setCurrency(c)} className={`h-16 rounded-2xl text-[19px] font-semibold transition ${currency === c ? 'bg-accent text-on-accent' : 'bg-surface text-ink'}`}>
                      {c}
                    </button>
                  ))}
                </div>
                <PrimaryButton onClick={() => go('income')}>Weiter</PrimaryButton>
              </StepLayout>
            )}

            {step === 'income' && (
              <StepLayout title="Einkommen" subtitle="Wie viel kommt pro Monat netto rein?">
                <BigAmountInput value={income} onChange={setIncome} currency={currency} autoFocus />
                <PrimaryButton onClick={() => go('fixed')} disabled={!(incomeN > 0)}>Weiter</PrimaryButton>
              </StepLayout>
            )}

            {step === 'fixed' && (
              <StepLayout title="Fixkosten" subtitle="Miete, Krankenkasse, Abos – alles, was jeden Monat fix abgeht.">
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-card bg-surface">
                    <AnimatePresence initial={false}>
                      {fixed.map((f) => (
                        <motion.div key={f.name} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center justify-between border-b border-line px-4 py-3 last:border-0">
                          <span className="text-[16px] text-ink">{f.name}</span>
                          <span className="flex items-center gap-3">
                            <span className="tnum text-[16px] font-medium text-ink">{formatMoney(f.betrag, currency)}</span>
                            <button type="button" onClick={() => setFixed((l) => l.filter((x) => x.name !== f.name))} className="grid size-7 place-items-center rounded-full bg-surface-2 text-ink-2" aria-label={`${f.name} entfernen`}>
                              <X size={15} />
                            </button>
                          </span>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    {fixed.length === 0 && <p className="px-4 py-4 text-[15px] text-ink-3">Noch keine Fixkosten erfasst.</p>}
                  </div>
                  <div className="flex gap-2">
                    <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="z.B. Miete" className="h-[52px] min-w-0 flex-[3] rounded-2xl border border-line bg-surface px-4 text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
                    <input value={newAmount} onChange={(e) => setNewAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addFixed()} placeholder="Betrag" inputMode="decimal" className="tnum h-[52px] min-w-0 flex-[2] rounded-2xl border border-line bg-surface px-4 text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
                    <button type="button" onClick={addFixed} className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-accent text-on-accent" aria-label="Hinzufügen">
                      <Plus size={22} />
                    </button>
                  </div>
                  <div className="flex justify-between px-1 text-[15px]">
                    <span className="text-ink-2">Total Fixkosten</span>
                    <span className="tnum font-semibold text-ink">{formatMoney(fixedSum, currency)}</span>
                  </div>
                </div>
                <PrimaryButton onClick={() => go('save')}>Weiter</PrimaryButton>
              </StepLayout>
            )}

            {step === 'save' && (
              <StepLayout title="Sparziel" subtitle="Wie viel möchtest du jeden Monat zur Seite legen?">
                <div>
                  <BigAmountInput value={savings} onChange={setSavings} currency={currency} autoFocus />
                  <p className="mt-3 text-center text-[15px] text-ink-2">
                    Bleibt zum Ausgeben: <span className={`tnum font-semibold ${budget < 0 ? 'text-danger' : 'text-ink'}`}>{formatMoney(budget, currency)}</span>
                  </p>
                </div>
                <PrimaryButton onClick={() => go('done')}>Weiter</PrimaryButton>
              </StepLayout>
            )}

            {step === 'done' && (
              <StepLayout title="Alles bereit" subtitle="So sieht dein Monat aus:">
                <div className="overflow-hidden rounded-card bg-surface">
                  {[
                    ['Einkommen', incomeN, false],
                    ['Fixkosten', -fixedSum, false],
                    ['Sparziel', -savingsN, false],
                    ['Budget pro Monat', budget, true],
                  ].map(([label, v, strong]) => (
                    <div key={label as string} className={`flex justify-between border-b border-line px-4 py-3.5 last:border-0 ${strong ? 'bg-accent-soft' : ''}`}>
                      <span className={strong ? 'font-semibold text-ink' : 'text-ink-2'}>{label as string}</span>
                      <span className={`tnum ${strong ? 'text-[17px] font-bold text-ink' : 'font-medium text-ink'}`}>{formatMoney(v as number, currency)}</span>
                    </div>
                  ))}
                </div>
                <PrimaryButton onClick={complete} disabled={saving} className="flex items-center justify-center gap-2">
                  {saving && <Loader2 size={18} className="animate-spin" />}
                  {saving ? 'Speichere…' : 'Los geht’s'}
                </PrimaryButton>
              </StepLayout>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

function StepLayout({ title, subtitle, children }: { title: string; subtitle: string; children: [React.ReactNode, React.ReactNode] }) {
  const [body, action] = children
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="text-[30px] font-bold tracking-tight text-ink">{title}</h1>
      <p className="mb-7 mt-1.5 text-[16px] text-ink-2">{subtitle}</p>
      <div className="flex-1">{body}</div>
      <div className="pt-6">{action}</div>
    </div>
  )
}

function BigAmountInput({ value, onChange, currency, autoFocus }: { value: string; onChange: (v: string) => void; currency: string; autoFocus?: boolean }) {
  return (
    <label className="flex items-baseline justify-center gap-2 rounded-card bg-surface px-4 py-8">
      <span className="text-[22px] font-semibold text-ink-3">{currency}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,']/g, ''))}
        inputMode="decimal"
        placeholder="0"
        autoFocus={autoFocus}
        className="tnum w-[7ch] min-w-0 bg-transparent text-[44px] font-bold tracking-tight text-ink outline-none placeholder:text-ink-3"
        style={{ fontSize: 44 }}
      />
    </label>
  )
}
