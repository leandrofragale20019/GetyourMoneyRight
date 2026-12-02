import { ChevronLeft, CreditCard, Hand, Info } from 'lucide-react'
import { Card, SectionTitle } from '../components/Card'
import { CopyField } from '../components/CopyField'
import { useApp } from '../store/app'

/** Gleicher Inhalt wie shortcuts/ANLEITUNG.md – mit Kopier-Buttons. */
export function ShortcutsGuide({ onBack }: { onBack: () => void }) {
  const config = useApp((s) => s.config)
  const categories = useApp((s) => s.categories)
  const remote = config?.mode === 'remote' ? config : null
  const url = remote?.url ?? 'https://script.google.com/macros/s/DEINE-ID/exec'
  const token = remote?.token ?? 'DEIN-TOKEN'

  const tapBody = JSON.stringify({ action: 'addExpense', token, betrag: '‹Eingabe›', kategorie: '‹Ausgewähltes Objekt›', quelle: 'tap' }, null, 2)
  const payBody = JSON.stringify({ action: 'addExpense', token, betrag: '‹Kurzbefehleingabe › Betrag›', haendler: '‹Kurzbefehleingabe › Händler›', kategorie: '', quelle: 'applepay' }, null, 2)

  return (
    <div className="scroll-area pt-safe h-full pb-[calc(env(safe-area-inset-bottom)+96px)]">
      <header className="flex items-center gap-1 px-2 pt-2">
        <button type="button" onClick={onBack} className="flex items-center text-[17px] text-accent">
          <ChevronLeft size={26} /> Einstellungen
        </button>
      </header>
      <div className="px-4">
        <h1 className="px-1 pt-2 text-[28px] font-bold tracking-tight text-ink">Kurzbefehle</h1>
        <p className="mt-1 px-1 text-[15px] text-ink-2">Ausgaben erfassen, ohne die App zu öffnen – per Dreifach-Tipp auf die iPhone-Rückseite oder automatisch nach jeder Apple-Pay-Zahlung.</p>

        {!remote && (
          <div className="mt-4 flex gap-2.5 rounded-2xl bg-accent-soft p-3.5 text-[14px] text-ink">
            <Info size={18} className="mt-0.5 shrink-0 text-accent" />
            Du bist im Demo-Modus. Kurzbefehle brauchen das Google-Sheet-Backend – verbinde es unter Einstellungen → Verbindung.
          </div>
        )}

        <SectionTitle>Das brauchst du</SectionTitle>
        <div className="space-y-2">
          <CopyField label="URL" value={url} />
          <CopyField label="Token" value={token} />
        </div>

        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <Hand size={14} /> A · Triple Tap
          </span>
        </SectionTitle>
        <Card className="p-4">
          <Steps
            items={[
              <>Öffne <b>Kurzbefehle</b> → <b>+</b> → neuer Kurzbefehl, Name z.B. „Ausgabe erfassen“.</>,
              <>Aktion <b>Nach Eingabe fragen</b>: Eingabetyp <b>Zahl</b>, Frage „Betrag?“.</>,
              <>Aktion <b>Liste</b> mit deinen Kategorien: <span className="text-ink-2">{categories.map((c) => c.name).join(', ')}</span>.</>,
              <>Aktion <b>Aus Liste auswählen</b> (Liste aus Schritt 3).</>,
              <>Aktion <b>Inhalte von URL abrufen</b>: URL einfügen → <b>Methode: POST</b> → <b>Anfragetext: JSON</b> → Felder wie unten anlegen. Für ‹Eingabe› und ‹Ausgewähltes Objekt› die Variablen der vorherigen Schritte einsetzen.</>,
              <>Aktion <b>Wörterbuchwert abrufen</b>: Schlüssel <code>message</code>.</>,
              <>Aktion <b>Mitteilung anzeigen</b> mit dem Wörterbuchwert → zeigt „CHF 12.50 erfasst – noch CHF 340.00 übrig“.</>,
              <>Aktivieren: <b>Einstellungen → Bedienungshilfen → Tippen → Auf Rückseite tippen → Dreimal tippen</b> → deinen Kurzbefehl wählen.</>,
            ]}
          />
          <div className="mt-3">
            <CopyField label="JSON-Body (Felder)" value={tapBody} />
          </div>
        </Card>

        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <CreditCard size={14} /> B · Apple Pay automatisch
          </span>
        </SectionTitle>
        <Card className="p-4">
          <Steps
            items={[
              <>Öffne <b>Kurzbefehle → Automation → +</b> → <b>Wallet</b>.</>,
              <>Karte(n) wählen, <b>Sofort ausführen</b> aktivieren (Bestätigung aus) → <b>Weiter</b> → <b>Neuer leerer Kurzbefehl</b>.</>,
              <>Aktion <b>Inhalte von URL abrufen</b>: URL einfügen → <b>POST</b> → <b>JSON</b>. Für <code>betrag</code> die Variable <b>Kurzbefehleingabe</b> antippen und <b>Betrag</b> wählen, für <code>haendler</code> entsprechend <b>Händler</b>. <code>kategorie</code> leer lassen – das Backend ordnet automatisch zu.</>,
              <>Aktionen <b>Wörterbuchwert abrufen</b> (<code>message</code>) und <b>Mitteilung anzeigen</b> – wie bei A.</>,
            ]}
          />
          <div className="mt-3">
            <CopyField label="JSON-Body (Felder)" value={payBody} />
          </div>
          <p className="mt-3 text-[13px] text-ink-2">
            <b>Automatische Kategorie:</b> Neue Händler landen in „Other“. Tippst du die Ausgabe in der Übersicht an und wählst eine Kategorie, wird dieser Händler ab dann immer so zugeordnet.
          </p>
        </Card>

        <a
          href="shortcuts://"
          className="mt-6 flex h-[54px] w-full items-center justify-center rounded-2xl bg-accent text-[17px] font-semibold text-on-accent active:scale-[0.98]"
        >
          Kurzbefehle-App öffnen
        </a>
        <p className="mt-3 px-1 text-[12.5px] text-ink-3">
          Tipp: Mit <code>?add=1</code> am Ende der App-URL öffnet SpendTap direkt das Erfassen-Fenster. iOS öffnet solche Links aus Kurzbefehlen allerdings in Safari, nicht in der installierten App.
        </p>
      </div>
    </div>
  )
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-snug text-ink">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-bold text-accent">{i + 1}</span>
          <span className="pt-0.5">{it}</span>
        </li>
      ))}
    </ol>
  )
}
