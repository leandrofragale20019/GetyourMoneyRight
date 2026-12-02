# SpendTap

Budget-App als PWA fürs iPhone. Sie zeigt jederzeit, wie viel du diesen Monat noch ausgeben kannst:

```
Einkommen − Fixkosten − Sparziel − Ausgaben des Monats = Noch verfügbar
```

Als Backend dient ein Google Sheet mit Apps Script (kostenlos). Ausgaben erfasst du in der App, per Dreifach-Tipp auf die iPhone-Rückseite oder automatisch nach jeder Apple-Pay-Zahlung.

## Inhalt

- [Projektstruktur](#projektstruktur)
- [API](#api)
- [Lokal starten (mit Demo-Daten)](#lokal-starten)
- [1. Google Sheet einrichten](#1-google-sheet-einrichten)
- [2. App bereitstellen (GitHub Pages oder Vercel)](#2-app-bereitstellen)
- [3. Auf dem iPhone installieren](#3-auf-dem-iphone-installieren)
- [4. Kurzbefehle einrichten](#4-kurzbefehle-einrichten)
- [Offline, Sync & Monatswechsel](#offline-sync--monatswechsel)
- [Fehlersuche](#fehlersuche)

## Projektstruktur

```
apps-script/
  Code.gs              Backend: doGet/doPost, Token-Prüfung, Händler-Regel
  appsscript.json      Zeitzone Europe/Zurich, Web-App-Einstellungen
shortcuts/
  ANLEITUNG.md         Kurzbefehle „Triple Tap“ & „Apple Pay“ Schritt für Schritt
src/
  api/                 Backend-Schnittstelle: Apps Script (fetch) und Demo (localStorage)
  store/               Zustand (zustand): Optimistic UI, Offline-Queue, Cache, Toasts
  lib/                 Budget-Rechnung, CHF-Format, Monatslogik, Theme
  components/          Bottom Sheet, Numpad, Fortschrittsring, Swipe-Zeile, Tab-Bar …
  screens/             Onboarding, Home, Erfassen, Statistik, Einstellungen, Kurzbefehle
public/                Icons (aus favicon.svg erzeugt: npm run icons)
```

**Stack:** Vite, React, TypeScript, Tailwind CSS, Framer Motion, Recharts, vite-plugin-pwa.

## API

Alle Requests brauchen den Token: bei GET als `?token=…`, bei POST im JSON-Body (oder als Query).
Jede Antwort ist JSON mit `ok: true|false`. Bei Fehlern kommt zusätzlich `error` mit.

| Methode | Action | Parameter | Antwort |
|---|---|---|---|
| GET | `ping` | | `{ pong }` (für „Verbindung testen“) |
| GET | `summary` | `month=YYYY-MM` | `income, fixedCosts, savingsGoal, budget, spent, remaining, byCategory` |
| GET | `expenses` | `month=YYYY-MM` | `{ expenses: [...] }` (neueste zuerst) |
| GET | `settings` | | `{ settings, fixedCosts, categories }` |
| POST | `addExpense` | `betrag, kategorie?, haendler?, notiz?, quelle?, id?, datum?` | `{ expense, remaining, message }` |
| POST | `updateExpense` | `id, betrag?, kategorie?, notiz?` | `{ remaining }` |
| POST | `deleteExpense` | `id` | `{ deleted, remaining }` |
| POST | `updateSettings` | `waehrung?, einkommen?, sparziel?` | `{ settings }` |
| POST | `upsertFixedCost` | `name, betrag, oldName?` | `{ fixedCosts }` |
| POST | `deleteFixedCost` | `name` | `{ deleted }` |
| POST | `upsertCategory` | `name, emoji, farbe, oldName?` | `{ categories }` |
| POST | `deleteCategory` | `name` | `{ deleted }` (Ausgaben wandern zu „Other“) |

Zu `addExpense`:

- Leere oder unbekannte `kategorie` → Händler-Regel → sonst `Other`.
- `id` macht den Aufruf idempotent: Ein erneuter Versuch aus der Offline-Queue legt keine doppelte Zeile an.
- `message` ist fertig formatiert für den Kurzbefehl, z.B. „CHF 12.50 erfasst (Essen) – noch CHF 340.00 übrig“.

**CORS:** Die PWA sendet POSTs mit `Content-Type: text/plain`. Das ist ein „simple request“ ohne Preflight, den Apps Script nicht beantworten könnte. Den Redirect von `script.google.com` auf `script.googleusercontent.com` folgt `fetch` automatisch.

## Lokal starten

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install
npm run dev
```

Öffne die angezeigte URL und wähle **„Ohne Backend ausprobieren“**. Der Demo-Modus speichert alles im Browser und bringt Beispieldaten für diesen und den letzten Monat mit. Zum Testen am iPhone im selben WLAN öffnest du die „Network“-URL, die `npm run dev` ausgibt.

Weitere Befehle:

```bash
npm run build     # Typecheck + Produktions-Build nach dist/
npm run preview   # Build lokal ansehen (inkl. Service Worker)
npm run icons     # PNG-Icons aus public/favicon.svg neu erzeugen
```

## 1. Google Sheet einrichten

1. Neues Google Sheet anlegen, z.B. „SpendTap“.
2. **Erweiterungen → Apps Script**.
3. Den Inhalt von `Code.gs` durch [`apps-script/Code.gs`](apps-script/Code.gs) ersetzen.
4. **Token setzen:** In Zeile `const TOKEN = 'CHANGE_ME';` einen langen Zufallswert eintragen, z.B. aus einem Passwort-Generator (32+ Zeichen, nur Buchstaben und Ziffern). Solange `CHANGE_ME` drinsteht, lehnt das Script jeden Request ab.
5. *(Empfohlen)* **Projekteinstellungen** (Zahnrad) → **„appsscript.json“-Manifestdatei im Editor anzeigen** aktivieren → den Inhalt von [`apps-script/appsscript.json`](apps-script/appsscript.json) übernehmen. Damit gilt die Zeitzone Europe/Zurich und der Monatswechsel passiert um Mitternacht Schweizer Zeit.
6. Speichern. Im Funktions-Dropdown **`setup`** wählen → **Ausführen** → Berechtigungen erteilen (Google warnt „App nicht überprüft“ → **Erweitert → Zu SpendTap wechseln**). Danach gibt es die Tabs `Expenses`, `Settings`, `FixedCosts` und `Categories`.
7. **Bereitstellen → Neue Bereitstellung** → Typ **Web-App**:
   - **Ausführen als:** Ich
   - **Zugriff:** Jeder
   - **Bereitstellen** → die **Web-App-URL** kopieren (endet auf `/exec`).
8. In SpendTap beim Onboarding die URL und den Token eintragen → **Verbindung testen**.

> **Code geändert?** Damit Änderungen live gehen: **Bereitstellen → Bereitstellungen verwalten → ✏️ → Version: Neue Version → Bereitstellen**. Die URL bleibt gleich. Mit „Neue Bereitstellung“ bekommst du dagegen eine neue URL.

**Sicherheit:** Die URL ist öffentlich erreichbar. Geschützt wird sie nur durch den Token. Teile also weder Token noch Kurzbefehle, die den Token enthalten. Bei Verdacht den Token in `Code.gs` ändern, eine neue Version bereitstellen und den neuen Token in App und Kurzbefehlen eintragen.

## 2. App bereitstellen

Für die Installation auf dem iPhone braucht die PWA eine HTTPS-URL.

### Variante A: GitHub Pages

Der Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) baut und veröffentlicht die App bei jedem Push auf `main`.

1. Repo auf GitHub → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Auf `main` pushen. Der Workflow „Deploy to GitHub Pages“ läuft durch.
3. Die App ist unter `https://<dein-user>.github.io/<repo-name>/` erreichbar.

Der Workflow setzt `BASE_PATH=/<repo-name>/` automatisch. Bei einer eigenen Domain setzt du stattdessen `BASE_PATH: /`.

### Variante B: Vercel

1. Auf [vercel.com](https://vercel.com) **Add New → Project** → das GitHub-Repo importieren.
2. Framework „Vite“ wird erkannt (Build: `npm run build`, Output: `dist`). Nichts ändern.
3. **Deploy**. Die App läuft unter `https://<projekt>.vercel.app`. Jeder Push auf `main` aktualisiert sie.

[`vercel.json`](vercel.json) sorgt dafür, dass der Service Worker nicht gecacht wird und Updates sofort ankommen.

## 3. Auf dem iPhone installieren

1. Die App-URL in **Safari** öffnen (andere Browser können auf iOS je nach Version nicht installieren).
2. **Teilen** (□↑) → **Zum Home-Bildschirm** → **Hinzufügen**.
3. SpendTap über das neue Icon starten. Die App läuft dann im Vollbild ohne Safari-Leisten.

Gut zu wissen:

- Die installierte App hat **eigenen Speicher**, getrennt von Safari. Das Onboarding machst du deshalb in der installierten App.
- Updates lädt die App automatisch im Hintergrund. Sie gelten beim nächsten Start.
- iOS unterstützt keine Vibration aus Web-Apps (`navigator.vibrate`). Beim Speichern gibt es dort stattdessen die Häkchen-Animation. Auf Android vibriert es.

## 4. Kurzbefehle einrichten

Siehe [`shortcuts/ANLEITUNG.md`](shortcuts/ANLEITUNG.md). Dieselbe Anleitung mit Kopier-Buttons für URL, Token und JSON gibt es in der App unter **Einstellungen → Kurzbefehle einrichten**.

## Offline, Sync & Monatswechsel

- **Optimistic UI:** Eine neue Ausgabe erscheint sofort und wird im Hintergrund gespeichert. Lehnt der Server sie ab (z.B. falscher Token), wird sie wieder entfernt und eine Fehlermeldung erscheint.
- **Offline:** Ausgaben, Änderungen und Löschungen landen in einer Warteschlange (localStorage, Symbol ☁︎̸ in der Liste). Sobald wieder Netz da ist, werden sie automatisch synchronisiert. Ein erneuter Versuch erzeugt dank `id` keine Duplikate.
- Einstellungen (Einkommen, Fixkosten, Kategorien) lassen sich nur online ändern.
- **Cache:** Die zuletzt geladenen Daten sind lokal gespeichert. Die App startet deshalb sofort und funktioniert auch ohne Netz.
- **Monatswechsel:** „Noch verfügbar“ rechnet immer mit den Ausgaben des aktuellen Monats. Am 1. beginnt automatisch ein neuer Monat. Alte Ausgaben bleiben im Sheet und sind in der Statistik über die Monatspfeile abrufbar.
- **Aktualisieren:** Auf der Übersicht nach unten ziehen, oder einfach die App erneut öffnen.

## Fehlersuche

| Problem | Lösung |
|---|---|
| „Antwort ist kein JSON“ | URL muss auf `/exec` enden. Zugriff muss **Jeder** sein, nicht „Jeder mit Google-Konto“. |
| „TOKEN im Script ist noch nicht gesetzt“ | In `Code.gs` `CHANGE_ME` ersetzen und eine **neue Version** bereitstellen. |
| „Ungültiger Token“ | Token in App bzw. Kurzbefehl stimmt nicht mit `Code.gs` überein. |
| Änderungen am Script wirken nicht | Bereitstellungen verwalten → neue **Version** bereitstellen. |
| Falscher Monat / Uhrzeit | Zeitzone im Manifest (`appsscript.json`) auf `Europe/Zurich` setzen. |
| App zeigt alte Version | App ganz schliessen und neu öffnen. Der Service Worker aktualisiert beim Start. |
