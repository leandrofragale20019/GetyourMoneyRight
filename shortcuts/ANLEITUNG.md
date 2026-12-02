# Kurzbefehle für SpendTap

Mit zwei Kurzbefehlen erfasst du Ausgaben, ohne die App zu öffnen. Beide schicken einen POST-Request an dein Apps Script und zeigen danach das Restbudget an.

**Voraussetzung:** Das Google-Sheet-Backend ist eingerichtet (siehe [README](../README.md#1-google-sheet-einrichten)). Du brauchst:

- **URL:** deine Web-App-URL, z.B. `https://script.google.com/macros/s/AKfy…/exec`
- **Token:** der Wert von `TOKEN` in `Code.gs`

Beides kannst du in der App unter **Einstellungen → Kurzbefehle einrichten** kopieren.

---

## A) „Triple Tap“: Dreimal auf die iPhone-Rückseite tippen

### Kurzbefehl bauen

1. **Kurzbefehle**-App → **+** → Name z.B. „Ausgabe erfassen“.
2. Aktion **Nach Eingabe fragen**
   - Eingabetyp: **Zahl**
   - Frage: „Betrag?“
3. Aktion **Liste** → deine Kategorien eintragen, genau wie in der App (z.B. `Essen`, `Einkauf`, `Transport`, `Freizeit`, `Shopping`, `Gesundheit`, `Wohnen`, `Other`).
4. Aktion **Aus Liste auswählen** (Eingabe: die Liste aus Schritt 3).
5. Aktion **Inhalte von URL abrufen**
   - URL: deine Web-App-URL
   - Auf **Mehr anzeigen** tippen
   - **Methode:** `POST`
   - **Anfragetext:** `JSON`
   - Felder hinzufügen:

     | Schlüssel   | Typ  | Wert                                        |
     |-------------|------|---------------------------------------------|
     | `action`    | Text | `addExpense`                                |
     | `token`     | Text | dein Token                                  |
     | `betrag`    | Zahl | Variable **Eingabe** (aus Schritt 2)        |
     | `kategorie` | Text | Variable **Ausgewähltes Objekt** (Schritt 4) |
     | `quelle`    | Text | `tap`                                       |

6. Aktion **Wörterbuchwert abrufen** → **Wert** für Schlüssel `message` in **Inhalte der URL**.
7. Aktion **Mitteilung anzeigen** → Text: **Wörterbuchwert**.
   Ergebnis: „CHF 12.50 erfasst (Essen) – noch CHF 340.00 übrig“.

Entsprechender JSON-Body:

```json
{
  "action": "addExpense",
  "token": "DEIN-TOKEN",
  "betrag": 12.5,
  "kategorie": "Essen",
  "quelle": "tap"
}
```

### Auf die Rückseite legen

**Einstellungen → Bedienungshilfen → Tippen → Auf Rückseite tippen → Dreimal tippen** → deinen Kurzbefehl „Ausgabe erfassen“ wählen.

---

## B) „Apple Pay“: Automatisch nach jeder Kartenzahlung

1. **Kurzbefehle → Automation → +** (bzw. **Neue Automation**).
2. Auslöser **Wallet** wählen.
3. Karte(n) auswählen, die erfasst werden sollen.
4. **Sofort ausführen** wählen und **Bei Ausführung benachrichtigen** nach Wunsch → **Weiter**.
5. **Neuer leerer Kurzbefehl**.
6. Aktion **Inhalte von URL abrufen**: URL, **POST**, **JSON**, Felder:

   | Schlüssel   | Typ  | Wert                                             |
   |-------------|------|--------------------------------------------------|
   | `action`    | Text | `addExpense`                                     |
   | `token`     | Text | dein Token                                       |
   | `betrag`    | Text | **Kurzbefehleingabe** antippen → **Betrag**       |
   | `haendler`  | Text | **Kurzbefehleingabe** antippen → **Händler**      |
   | `kategorie` | Text | *(leer lassen)*                                  |
   | `quelle`    | Text | `applepay`                                       |

7. Aktionen **Wörterbuchwert abrufen** (`message`) und **Mitteilung anzeigen** wie bei A.

Der Betrag kommt von Wallet als Text, z.B. `CHF 12.50` oder `12,50 CHF`. Das Script liest beide Formate.

Entsprechender JSON-Body:

```json
{
  "action": "addExpense",
  "token": "DEIN-TOKEN",
  "betrag": "CHF 12.50",
  "haendler": "Migros",
  "kategorie": "",
  "quelle": "applepay"
}
```

### Automatische Kategorie (Händler-Regel)

- Ist `kategorie` leer, sucht das Script die **letzte Ausgabe beim gleichen Händler** mit einer anderen Kategorie als „Other“ und übernimmt deren Kategorie.
- Bei einem neuen Händler landet die Ausgabe in **Other**.
- Damit SpendTap einen Händler lernt: Ausgabe in der App antippen → Kategorie wählen → **Änderungen sichern**. Ab dann bekommt dieser Händler automatisch diese Kategorie.
- Händlernamen werden vereinfacht verglichen: Gross-/Kleinschreibung, Akzente und Zusätze wie „AG“ oder „GmbH“ zählen nicht („Migros AG Zürich“ = „MIGROS zurich“).

---

## Testen

- Kurzbefehl in der Kurzbefehle-App antippen (▶︎). Die Mitteilung sollte das Restbudget zeigen, und im Sheet erscheint eine neue Zeile im Tab „Expenses“.
- Fehlermeldungen kommen ebenfalls als JSON zurück, z.B. `{"ok":false,"error":"Ungültiger Token"}`. Um sie zu sehen, vorübergehend **Inhalte der URL** direkt mit **Mitteilung anzeigen** ausgeben.

## SpendTap direkt im Erfassen-Fenster öffnen

Hängst du `?add=1` an die App-URL (z.B. `https://deinname.github.io/GetyourMoneyRight/?add=1`), öffnet SpendTap direkt das Erfassen-Sheet. Allerdings öffnet iOS Links aus Kurzbefehlen in **Safari** und nicht in der installierten Home-Bildschirm-App. Für die installierte App sind deshalb die Kurzbefehle A und B der bessere Weg.
