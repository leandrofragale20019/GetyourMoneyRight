import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Loader2, Plus, RefreshCw, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FALLBACK_CATEGORY, type Category, type FixedCost } from '../api/types'
import { Card, SectionTitle } from '../components/Card'
import { Field, PrimaryButton } from '../components/Field'
import { OfflineBanner } from '../components/OfflineBanner'
import { Sheet } from '../components/Sheet'
import { formatMoney, parseAmount } from '../lib/money'
import { useTheme, type ThemePref } from '../lib/theme'
import { errorText, makeBackend, useApp } from '../store/app'
import { toast } from '../store/toasts'
import { ShortcutsGuide } from './ShortcutsGuide'

// Gleiche Reihenfolge wie die Standardkategorien (validierte Kategorienpalette).
const SWATCHES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948', '#8a8a85']
const CURRENCIES = ['CHF', 'EUR', 'USD', 'GBP']

type Edit =
  | { kind: 'money'; field: 'einkommen' | 'sparziel'; label: string }
  | { kind: 'currency' }
  | { kind: 'fixed'; item?: FixedCost }
  | { kind: 'category'; item?: Category }
  | null

export function Settings() {
  const [page, setPage] = useState<'main' | 'shortcuts'>('main')
  return (
    <div className="relative h-full overflow-hidden">
      <AnimatePresence initial={false} mode="popLayout">
        {page === 'main' ? (
          <motion.div key="main" className="absolute inset-0" initial={{ x: '-30%', opacity: 0.6 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '-30%', opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
            <SettingsMain onShortcuts={() => setPage('shortcuts')} />
          </motion.div>
        ) : (
          <motion.div key="shortcuts" className="absolute inset-0 bg-bg" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
            <ShortcutsGuide onBack={() => setPage('main')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SettingsMain({ onShortcuts }: { onShortcuts: () => void }) {
  const { settings, fixedCosts, categories, config, lastSync, refreshing, refresh, resetAll } = useApp()
  const { pref, setPref } = useTheme()
  const [edit, setEdit] = useState<Edit>(null)
  const [testing, setTesting] = useState(false)
  const cur = settings.waehrung
  const fixedSum = fixedCosts.reduce((s, f) => s + f.betrag, 0)

  const test = async () => {
    if (!config) return
    setTesting(true)
    try {
      await makeBackend(config).ping()
      toast.success('Verbindung steht')
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setTesting(false)
    }
  }

  const reset = () => {
    if (confirm('SpendTap auf diesem Gerät zurücksetzen? Die Daten im Google Sheet bleiben erhalten.')) resetAll()
  }

  return (
    <div className="scroll-area pt-safe h-full pb-[calc(env(safe-area-inset-bottom)+96px)]">
      <header className="px-5 pt-3">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">Einstellungen</h1>
      </header>
      <OfflineBanner />

      <div className="px-4">
        <button type="button" onClick={onShortcuts} className="mt-4 flex w-full items-center gap-3 rounded-card bg-accent-soft p-4 text-left active:opacity-80">
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-on-accent">
            <Zap size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-[16px] font-semibold text-ink">Kurzbefehle einrichten</span>
            <span className="block text-[13px] text-ink-2">Triple Tap & Apple Pay</span>
          </span>
          <ChevronRight size={20} className="text-ink-3" />
        </button>

        <SectionTitle>Budget</SectionTitle>
        <Card className="overflow-hidden">
          <Row label="Währung" value={cur} onClick={() => setEdit({ kind: 'currency' })} />
          <Row label="Einkommen" value={formatMoney(settings.einkommen, cur)} onClick={() => setEdit({ kind: 'money', field: 'einkommen', label: 'Einkommen pro Monat' })} />
          <Row label="Sparziel" value={formatMoney(settings.sparziel, cur)} onClick={() => setEdit({ kind: 'money', field: 'sparziel', label: 'Sparziel pro Monat' })} />
        </Card>

        <SectionTitle action={<AddButton onClick={() => setEdit({ kind: 'fixed' })} />}>Fixkosten · {formatMoney(fixedSum, cur)}</SectionTitle>
        <Card className="overflow-hidden">
          {fixedCosts.length === 0 && <p className="px-4 py-3.5 text-[15px] text-ink-3">Keine Fixkosten.</p>}
          {fixedCosts.map((f) => (
            <Row key={f.name} label={f.name} value={formatMoney(f.betrag, cur)} onClick={() => setEdit({ kind: 'fixed', item: f })} />
          ))}
        </Card>

        <SectionTitle action={<AddButton onClick={() => setEdit({ kind: 'category' })} />}>Kategorien</SectionTitle>
        <Card className="overflow-hidden">
          {categories.map((c) => (
            <Row
              key={c.name}
              label={
                <span className="flex items-center gap-3">
                  <span className="grid size-8 place-items-center rounded-[10px] text-[17px]" style={{ backgroundColor: `${c.farbe}2e` }}>
                    {c.emoji}
                  </span>
                  {c.name}
                </span>
              }
              value={<span className="inline-block size-3 rounded-full" style={{ backgroundColor: c.farbe }} />}
              onClick={() => setEdit({ kind: 'category', item: c })}
            />
          ))}
        </Card>

        <SectionTitle>Darstellung</SectionTitle>
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1">
          {(
            [
              ['system', 'System'],
              ['light', 'Hell'],
              ['dark', 'Dunkel'],
            ] as [ThemePref, string][]
          ).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setPref(v)} className={`relative h-10 rounded-xl text-[15px] font-medium ${pref === v ? 'text-ink' : 'text-ink-2'}`}>
              {pref === v && <motion.span layoutId="theme-pill" className="absolute inset-0 rounded-xl bg-surface-2" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="relative">{l}</span>
            </button>
          ))}
        </div>

        <SectionTitle>Verbindung</SectionTitle>
        <Card className="overflow-hidden">
          <Row label="Backend" value={config?.mode === 'remote' ? 'Google Sheet' : 'Demo (lokal)'} />
          {config?.mode === 'remote' && <Row label="URL" value={<span className="block max-w-[180px] truncate">{config.url.replace('https://script.google.com/macros/s/', '…/')}</span>} />}
          <Row label="Letzter Sync" value={lastSync ? new Date(lastSync).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) : '–'} />
          <Row label="Verbindung testen" value={testing ? <Loader2 size={16} className="animate-spin" /> : null} onClick={test} />
          <Row label="Jetzt synchronisieren" value={<RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />} onClick={() => refresh()} />
        </Card>

        <button type="button" onClick={reset} className="mt-6 h-[50px] w-full rounded-card bg-surface text-[16px] font-medium text-danger active:opacity-70">
          {config?.mode === 'mock' ? 'Demo beenden & neu einrichten' : 'Gerät zurücksetzen & neu verbinden'}
        </button>
        <p className="mt-4 text-center text-[12px] text-ink-3">SpendTap · v{__APP_VERSION__}</p>
      </div>

      <EditSheets edit={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

function Row({ label, value, onClick }: { label: React.ReactNode; value?: React.ReactNode; onClick?: () => void }) {
  const content = (
    <>
      <span className="text-[16px] text-ink">{label}</span>
      <span className="flex items-center gap-1.5 text-[15px] text-ink-2">
        <span className="tnum">{value}</span>
        {onClick && <ChevronRight size={17} className="text-ink-3" />}
      </span>
    </>
  )
  const cls = 'flex min-h-[50px] w-full items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-left last:border-0'
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} active:bg-surface-2`}>
      {content}
    </button>
  ) : (
    <div className={cls}>{content}</div>
  )
}

function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-0.5 text-[14px] font-semibold text-accent">
      <Plus size={16} /> Neu
    </button>
  )
}

function EditSheets({ edit, onClose }: { edit: Edit; onClose: () => void }) {
  const { settings, saveSettings, upsertFixedCost, deleteFixedCost, upsertCategory, deleteCategory, categories } = useApp()
  const [busy, setBusy] = useState(false)
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [color, setColor] = useState(SWATCHES[0])
  // Sheet-Inhalt behalten, während es zugleitet.
  const [shown, setShown] = useState<Edit>(null)

  useEffect(() => {
    if (!edit) return
    setShown(edit)
    if (edit.kind === 'money') setA(String(settings[edit.field] || ''))
    if (edit.kind === 'currency') setA(settings.waehrung)
    if (edit.kind === 'fixed') {
      setA(edit.item?.name ?? '')
      setB(edit.item ? String(edit.item.betrag) : '')
    }
    if (edit.kind === 'category') {
      setA(edit.item?.name ?? '')
      setB(edit.item?.emoji ?? '')
      setColor(edit.item?.farbe ?? SWATCHES[categories.length % SWATCHES.length])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit])

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true)
    const ok = await fn()
    setBusy(false)
    if (ok) onClose()
  }

  const e = edit ?? shown
  let title = ''
  let body: React.ReactNode = null
  let onSave: (() => Promise<boolean>) | null = null
  let onDelete: (() => Promise<boolean>) | null = null

  if (e?.kind === 'money') {
    title = e.label
    body = <Field label={e.label} value={a} onChange={(x) => setA(x.target.value)} inputMode="decimal" suffix={settings.waehrung} autoFocus />
    onSave = () => saveSettings({ [e.field]: parseAmount(a) })
  } else if (e?.kind === 'currency') {
    title = 'Währung'
    body = (
      <div className="space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {CURRENCIES.map((c) => (
            <button key={c} type="button" onClick={() => setA(c)} className={`h-12 rounded-xl font-semibold ${a === c ? 'bg-accent text-on-accent' : 'bg-surface-2 text-ink'}`}>
              {c}
            </button>
          ))}
        </div>
        <Field label="Andere (ISO-Code)" value={a} onChange={(x) => setA(x.target.value.toUpperCase().slice(0, 3))} autoCapitalize="characters" />
      </div>
    )
    onSave = () => saveSettings({ waehrung: a.trim() || 'CHF' })
  } else if (e?.kind === 'fixed') {
    title = e.item ? 'Fixkosten bearbeiten' : 'Neue Fixkosten'
    body = (
      <div className="space-y-3">
        <Field label="Name" value={a} onChange={(x) => setA(x.target.value)} placeholder="z.B. Miete" autoFocus={!e.item} />
        <Field label="Betrag pro Monat" value={b} onChange={(x) => setB(x.target.value)} inputMode="decimal" suffix={settings.waehrung} />
      </div>
    )
    onSave = () => (a.trim() && parseAmount(b) > 0 ? upsertFixedCost({ name: a.trim(), betrag: parseAmount(b) }, e.item?.name) : Promise.resolve(false))
    if (e.item) {
      const name = e.item.name
      onDelete = () => deleteFixedCost(name)
    }
  } else if (e?.kind === 'category') {
    const isFallback = e.item?.name === FALLBACK_CATEGORY
    title = e.item ? 'Kategorie bearbeiten' : 'Neue Kategorie'
    body = (
      <div className="space-y-4">
        <div className="flex gap-3">
          <label className="block w-[84px]">
            <span className="mb-1.5 block px-1 text-[13px] font-medium text-ink-2">Emoji</span>
            <input value={b} onChange={(x) => setB(firstGrapheme(x.target.value))} placeholder="🙂" className="h-[52px] w-full rounded-2xl border border-line bg-surface text-center text-[24px] outline-none focus:border-accent" />
          </label>
          <div className="flex-1">
            <Field label="Name" value={a} onChange={(x) => setA(x.target.value)} disabled={isFallback} placeholder="z.B. Kaffee" />
          </div>
        </div>
        <div>
          <span className="mb-2 block px-1 text-[13px] font-medium text-ink-2">Farbe</span>
          <div className="flex flex-wrap gap-2.5">
            {SWATCHES.map((s) => (
              <button key={s} type="button" onClick={() => setColor(s)} aria-label={`Farbe ${s}`} className="size-9 rounded-full transition" style={{ backgroundColor: s, boxShadow: color === s ? `0 0 0 3px var(--surface), 0 0 0 5px ${s}` : undefined }} />
            ))}
          </div>
        </div>
        {isFallback && <p className="px-1 text-[13px] text-ink-3">„Other“ ist die Standardkategorie für unbekannte Händler und kann nicht umbenannt oder gelöscht werden.</p>}
      </div>
    )
    onSave = () => (a.trim() ? upsertCategory({ name: a.trim(), emoji: b || '•', farbe: color }, e.item?.name) : Promise.resolve(false))
    if (e.item && !isFallback) {
      const name = e.item.name
      onDelete = () => (confirm(`Kategorie „${name}“ löschen? Bestehende Ausgaben wandern zu „Other“.`) ? deleteCategory(name) : Promise.resolve(false))
    }
  }

  return (
    <Sheet open={!!edit} onClose={onClose} title={title}>
      <div className="px-5 pb-4 pt-2">
        <h2 className="mb-4 text-[20px] font-bold text-ink">{title}</h2>
        {body}
        <PrimaryButton className="mt-5 flex items-center justify-center gap-2" disabled={busy} onClick={() => onSave && run(onSave)}>
          {busy && <Loader2 size={18} className="animate-spin" />} Sichern
        </PrimaryButton>
        {onDelete && (
          <button type="button" disabled={busy} onClick={() => onDelete && run(onDelete)} className="mt-2 h-12 w-full text-[16px] font-medium text-danger">
            Löschen
          </button>
        )}
      </div>
    </Sheet>
  )
}

function firstGrapheme(s: string): string {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter
  if (Seg) {
    const segs = [...new Seg('de', { granularity: 'grapheme' }).segment(s)]
    return segs.length ? segs[segs.length - 1].segment : ''
  }
  return [...s].slice(-1).join('')
}
