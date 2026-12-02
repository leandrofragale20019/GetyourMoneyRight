/**
 * SpendTap – Backend für Google Sheets.
 *
 * Bereitstellung: siehe README.md, Abschnitt "Google Sheet einrichten".
 * Das Script muss an das Sheet gebunden sein (Erweiterungen → Apps Script).
 */

// ⚠️ Vor dem Bereitstellen ändern: langer, zufälliger Wert (z.B. 32 Zeichen).
const TOKEN = 'CHANGE_ME';

const SHEETS = {
  expenses: { name: 'Expenses', headers: ['id', 'datum', 'betrag', 'kategorie', 'haendler', 'notiz', 'quelle'] },
  settings: { name: 'Settings', headers: ['key', 'value'] },
  fixed: { name: 'FixedCosts', headers: ['name', 'betrag'] },
  categories: { name: 'Categories', headers: ['name', 'emoji', 'farbe'] },
};

const FALLBACK_CATEGORY = 'Other';

const DEFAULT_SETTINGS = { waehrung: 'CHF', einkommen: 0, sparziel: 0 };

const DEFAULT_CATEGORIES = [
  ['Essen', '🍔', '#eb6834'],
  ['Einkauf', '🛒', '#1baf7a'],
  ['Transport', '🚆', '#2a78d6'],
  ['Freizeit', '🎉', '#e87ba4'],
  ['Shopping', '🛍️', '#6250d6'],
  ['Gesundheit', '💊', '#e34948'],
  ['Wohnen', '🏠', '#eda100'],
  [FALLBACK_CATEGORY, '📦', '#8a8a85'],
];

// ───────────────────────────── Einstiegspunkte ─────────────────────────────

function doGet(e) {
  return respond_(() => {
    const p = (e && e.parameter) || {};
    checkToken_(p.token);
    ensureSheets_();
    const month = p.month || currentMonth_();
    switch (p.action) {
      case 'ping':
        return { pong: true, time: new Date().toISOString() };
      case 'summary':
        return summary_(month);
      case 'expenses':
        return { month: month, expenses: listExpenses_(month) };
      case 'settings':
        return { settings: readSettings_(), fixedCosts: readFixedCosts_(), categories: readCategories_() };
      default:
        throw new Error('Unbekannte action: ' + p.action);
    }
  });
}

function doPost(e) {
  return respond_(() => {
    let body = {};
    if (e && e.postData && e.postData.contents) {
      try {
        body = JSON.parse(e.postData.contents);
      } catch (err) {
        throw new Error('Body ist kein gültiges JSON');
      }
    }
    const params = (e && e.parameter) || {};
    checkToken_(body.token || params.token);
    const action = body.action || params.action;

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      ensureSheets_();
      switch (action) {
        case 'addExpense':
          return addExpense_(body);
        case 'updateExpense':
          return updateExpense_(body);
        case 'deleteExpense':
          return deleteExpense_(body);
        case 'updateSettings':
          return updateSettings_(body);
        case 'upsertFixedCost':
          return upsertFixedCost_(body);
        case 'deleteFixedCost':
          return deleteByName_(SHEETS.fixed.name, body.name);
        case 'upsertCategory':
          return upsertCategory_(body);
        case 'deleteCategory':
          return deleteCategory_(body);
        default:
          throw new Error('Unbekannte action: ' + action);
      }
    } finally {
      lock.releaseLock();
    }
  });
}

/** Einmal manuell ausführen, um die Tabs anzulegen (optional – passiert sonst beim ersten Request). */
function setup() {
  ensureSheets_();
}

// ───────────────────────────── Actions ─────────────────────────────

function addExpense_(b) {
  const amount = parseAmount_(b.betrag);
  if (!(amount > 0)) throw new Error('betrag fehlt oder ist ungültig');

  const sheet = sheet_(SHEETS.expenses.name);
  const id = String(b.id || Utilities.getUuid());

  // Idempotent: dieselbe id zweimal (z.B. Offline-Queue) → kein Duplikat.
  const existing = findRowById_(sheet, id);
  const merchant = clean_(b.haendler);
  let category = clean_(b.kategorie);
  if (!category || !categoryExists_(category)) {
    category = (merchant && categoryForMerchant_(merchant)) || FALLBACK_CATEGORY;
  }
  const date = b.datum ? new Date(b.datum) : new Date();

  if (existing < 0) {
    sheet.appendRow([id, date, amount, category, merchant, clean_(b.notiz), clean_(b.quelle) || 'app']);
  }

  const s = summary_(currentMonth_());
  return {
    expense: { id: id, datum: date.toISOString(), betrag: amount, kategorie: category, haendler: merchant, notiz: clean_(b.notiz), quelle: clean_(b.quelle) || 'app' },
    remaining: s.remaining,
    currency: s.currency,
    duplicate: existing >= 0,
    message: formatMoney_(amount, s.currency) + ' erfasst (' + category + ') – noch ' + formatMoney_(s.remaining, s.currency) + ' übrig',
  };
}

function updateExpense_(b) {
  const sheet = sheet_(SHEETS.expenses.name);
  const row = findRowById_(sheet, b.id);
  if (row < 0) throw new Error('Ausgabe nicht gefunden: ' + b.id);
  const h = SHEETS.expenses.headers;
  if (b.betrag !== undefined) sheet.getRange(row, h.indexOf('betrag') + 1).setValue(parseAmount_(b.betrag));
  if (b.kategorie !== undefined) sheet.getRange(row, h.indexOf('kategorie') + 1).setValue(clean_(b.kategorie) || FALLBACK_CATEGORY);
  if (b.notiz !== undefined) sheet.getRange(row, h.indexOf('notiz') + 1).setValue(clean_(b.notiz));
  return { ok: true, remaining: summary_(currentMonth_()).remaining };
}

function deleteExpense_(b) {
  const sheet = sheet_(SHEETS.expenses.name);
  const row = findRowById_(sheet, b.id);
  if (row > 0) sheet.deleteRow(row);
  return { deleted: row > 0, remaining: summary_(currentMonth_()).remaining };
}

function updateSettings_(b) {
  const sheet = sheet_(SHEETS.settings.name);
  const data = sheet.getDataRange().getValues();
  ['waehrung', 'einkommen', 'sparziel'].forEach((key) => {
    if (b[key] === undefined) return;
    const value = key === 'waehrung' ? String(b[key]).toUpperCase().trim() : parseAmount_(b[key]);
    let row = -1;
    for (let i = 1; i < data.length; i++) if (data[i][0] === key) row = i + 1;
    if (row > 0) sheet.getRange(row, 2).setValue(value);
    else sheet.appendRow([key, value]);
  });
  return { settings: readSettings_() };
}

function upsertFixedCost_(b) {
  const name = clean_(b.name);
  if (!name) throw new Error('name fehlt');
  const amount = parseAmount_(b.betrag);
  const sheet = sheet_(SHEETS.fixed.name);
  const row = findRowByName_(sheet, b.oldName || name);
  if (row > 0) sheet.getRange(row, 1, 1, 2).setValues([[name, amount]]);
  else sheet.appendRow([name, amount]);
  return { fixedCosts: readFixedCosts_() };
}

function upsertCategory_(b) {
  const name = clean_(b.name);
  if (!name) throw new Error('name fehlt');
  const sheet = sheet_(SHEETS.categories.name);
  const oldName = clean_(b.oldName);
  if (oldName === FALLBACK_CATEGORY && name !== FALLBACK_CATEGORY) throw new Error('"Other" kann nicht umbenannt werden');
  const row = findRowByName_(sheet, oldName || name);
  const values = [[name, clean_(b.emoji) || '•', clean_(b.farbe) || '#8a8a85']];
  if (row > 0) sheet.getRange(row, 1, 1, 3).setValues(values);
  else sheet.appendRow(values[0]);

  // Umbenennen: bestehende Ausgaben mitziehen, damit Historie & Händler-Regeln stimmen.
  if (oldName && oldName !== name) renameCategoryInExpenses_(oldName, name);
  return { categories: readCategories_() };
}

function deleteCategory_(b) {
  const name = clean_(b.name);
  if (name === FALLBACK_CATEGORY) throw new Error('"Other" kann nicht gelöscht werden');
  renameCategoryInExpenses_(name, FALLBACK_CATEGORY);
  return deleteByName_(SHEETS.categories.name, name);
}

// ───────────────────────────── Berechnung ─────────────────────────────

function summary_(month) {
  const settings = readSettings_();
  const fixed = readFixedCosts_().reduce((s, f) => s + f.betrag, 0);
  const expenses = listExpenses_(month);
  const spent = expenses.reduce((s, x) => s + x.betrag, 0);
  const byCategory = {};
  expenses.forEach((x) => (byCategory[x.kategorie] = round2_((byCategory[x.kategorie] || 0) + x.betrag)));
  const budget = settings.einkommen - fixed - settings.sparziel;
  return {
    month: month,
    currency: settings.waehrung,
    income: settings.einkommen,
    fixedCosts: round2_(fixed),
    savingsGoal: settings.sparziel,
    budget: round2_(budget),
    spent: round2_(spent),
    remaining: round2_(budget - spent),
    byCategory: byCategory,
  };
}

/** Händler-Regel: letzte Zuordnung dieses Händlers zu einer echten Kategorie gewinnt. */
function categoryForMerchant_(merchant) {
  const key = normalizeMerchant_(merchant);
  if (!key) return null;
  const rows = sheet_(SHEETS.expenses.name).getDataRange().getValues();
  const h = SHEETS.expenses.headers;
  for (let i = rows.length - 1; i >= 1; i--) {
    const cat = String(rows[i][h.indexOf('kategorie')] || '');
    if (cat && cat !== FALLBACK_CATEGORY && normalizeMerchant_(rows[i][h.indexOf('haendler')]) === key && categoryExists_(cat)) {
      return cat;
    }
  }
  return null;
}

function normalizeMerchant_(m) {
  return String(m || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\b(ag|gmbh|sa|ltd|inc)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// ───────────────────────────── Lesen ─────────────────────────────

function listExpenses_(month) {
  const rows = sheet_(SHEETS.expenses.name).getDataRange().getValues();
  const tz = Session.getScriptTimeZone();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    const d = r[1] instanceof Date ? r[1] : new Date(r[1]);
    if (isNaN(d)) continue;
    if (month && Utilities.formatDate(d, tz, 'yyyy-MM') !== month) continue;
    out.push({
      id: String(r[0]),
      datum: d.toISOString(),
      betrag: Number(r[2]) || 0,
      kategorie: String(r[3] || FALLBACK_CATEGORY),
      haendler: String(r[4] || ''),
      notiz: String(r[5] || ''),
      quelle: String(r[6] || ''),
    });
  }
  out.sort((a, b) => (a.datum < b.datum ? 1 : -1));
  return out;
}

function readSettings_() {
  const rows = sheet_(SHEETS.settings.name).getDataRange().getValues();
  const s = Object.assign({}, DEFAULT_SETTINGS);
  for (let i = 1; i < rows.length; i++) {
    const key = rows[i][0];
    if (key === 'waehrung') s.waehrung = String(rows[i][1] || 'CHF');
    else if (key === 'einkommen' || key === 'sparziel') s[key] = Number(rows[i][1]) || 0;
  }
  return s;
}

function readFixedCosts_() {
  const rows = sheet_(SHEETS.fixed.name).getDataRange().getValues();
  return rows.slice(1).filter((r) => r[0]).map((r) => ({ name: String(r[0]), betrag: Number(r[1]) || 0 }));
}

function readCategories_() {
  const rows = sheet_(SHEETS.categories.name).getDataRange().getValues();
  return rows.slice(1).filter((r) => r[0]).map((r) => ({ name: String(r[0]), emoji: String(r[1] || '•'), farbe: String(r[2] || '#8a8a85') }));
}

function categoryExists_(name) {
  return readCategories_().some((c) => c.name === name);
}

// ───────────────────────────── Hilfsfunktionen ─────────────────────────────

function respond_(fn) {
  let payload;
  try {
    const data = fn();
    payload = Object.assign({ ok: true }, data);
  } catch (err) {
    payload = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function checkToken_(token) {
  if (TOKEN === 'CHANGE_ME') throw new Error('TOKEN im Script ist noch nicht gesetzt');
  if (!token || String(token) !== TOKEN) throw new Error('Ungültiger Token');
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach((k) => {
    const def = SHEETS[k];
    let sh = ss.getSheetByName(def.name);
    if (!sh) {
      sh = ss.insertSheet(def.name);
      sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers]).setFontWeight('bold');
      sh.setFrozenRows(1);
      if (k === 'settings') {
        Object.keys(DEFAULT_SETTINGS).forEach((key) => sh.appendRow([key, DEFAULT_SETTINGS[key]]));
      }
      if (k === 'categories') {
        sh.getRange(2, 1, DEFAULT_CATEGORIES.length, 3).setValues(DEFAULT_CATEGORIES);
      }
      if (k === 'expenses') {
        sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
        sh.getRange('C:C').setNumberFormat('0.00');
      }
    }
  });
  // Fallback-Kategorie muss immer existieren.
  const cats = ss.getSheetByName(SHEETS.categories.name);
  if (findRowByName_(cats, FALLBACK_CATEGORY) < 0) cats.appendRow(DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1]);
}

function sheet_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function findRowById_(sheet, id) {
  if (!id) return -1;
  const ids = sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 1), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  return -1;
}

function findRowByName_(sheet, name) {
  return findRowById_(sheet, name);
}

function deleteByName_(sheetName, name) {
  const sheet = sheet_(sheetName);
  const row = findRowByName_(sheet, clean_(name));
  if (row > 0) sheet.deleteRow(row);
  return { deleted: row > 0 };
}

function renameCategoryInExpenses_(from, to) {
  const sheet = sheet_(SHEETS.expenses.name);
  const last = sheet.getLastRow();
  if (last < 2) return;
  const col = SHEETS.expenses.headers.indexOf('kategorie') + 1;
  const range = sheet.getRange(2, col, last - 1, 1);
  const values = range.getValues().map((r) => [r[0] === from ? to : r[0]]);
  range.setValues(values);
}

/** Akzeptiert 12.5, "12,50", "CHF 12.50", "12.50 CHF", "1'234.50", "-12.50" (Rückerstattung → Betrag absolut). */
function parseAmount_(v) {
  if (typeof v === 'number') return round2_(Math.abs(v));
  let s = String(v || '').replace(/[^\d.,'-]/g, '').replace(/'/g, '').replace(/^-/, '');
  if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) {
    // Tausendertrennzeichen ist das zuerst vorkommende Zeichen.
    s = s.indexOf(',') < s.indexOf('.') ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  } else {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : round2_(n);
}

function formatMoney_(n, currency) {
  const neg = n < 0;
  const parts = Math.abs(n).toFixed(2).split('.');
  const int = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  return (neg ? '-' : '') + (currency || 'CHF') + ' ' + int + '.' + parts[1];
}

function currentMonth_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM');
}

function clean_(v) {
  return v === undefined || v === null ? '' : String(v).trim();
}

function round2_(n) {
  return Math.round(n * 100) / 100;
}
