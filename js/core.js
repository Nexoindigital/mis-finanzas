// ============================================================
// Mis Finanzas — lógica financiera pura (sin interfaz).
// Todos los importes se manejan como ENTEROS en la unidad mínima
// de la moneda (centavos), para evitar errores de redondeo.
// ============================================================

export const APP_ID = 'mis-finanzas-pwa';
export const SCHEMA_VERSION = 1;

export const ACCOUNT_TYPES = {
  debit: 'Tarjeta de débito',
  cash: 'Efectivo (cartera)',
  credit: 'Tarjeta de crédito',
  savings: 'Cuenta de ahorro',
  investment: 'Inversión',
  other: 'Otra cuenta',
};

export const TX_TYPES = {
  income: 'Ingreso',
  expense: 'Gasto',
  transfer: 'Transferencia',
  loan_in: 'Entrada por préstamo',
  loan_out: 'Salida por préstamo',
};

export const METHODS = [
  'Tarjeta de débito', 'Tarjeta de crédito', 'Efectivo', 'Transferencia',
  'Depósito', 'Retiro en cajero', 'Domiciliación', 'Otro',
];

export const SCOPES = { personal: 'Personal', business: 'Negocio' };

export const CURRENCIES = [
  ['MXN', 'Peso mexicano'], ['USD', 'Dólar estadounidense'], ['EUR', 'Euro'],
  ['COP', 'Peso colombiano'], ['ARS', 'Peso argentino'], ['CLP', 'Peso chileno'],
  ['PEN', 'Sol peruano'], ['GTQ', 'Quetzal'], ['CAD', 'Dólar canadiense'],
  ['GBP', 'Libra esterlina'], ['BRL', 'Real brasileño'], ['UYU', 'Peso uruguayo'],
  ['DOP', 'Peso dominicano'], ['CRC', 'Colón costarricense'], ['BOB', 'Boliviano'],
];

const CAT_COLORS = ['#4f7cff', '#16a37f', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4',
  '#ec4899', '#84cc16', '#f97316', '#14b8a6', '#6366f1', '#a855f7', '#0ea5e9', '#e11d48', '#65a30d', '#64748b'];

export function newId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

// ---------- Fechas (siempre en hora local, formato YYYY-MM-DD / HH:MM) ----------
const pad = (n) => String(n).padStart(2, '0');
export function todayStr(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function nowTime(d = new Date()) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}
export function isValidTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
export function ymOf(date) { return date.slice(0, 7); }
export function addMonths(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1;
  return `${y}-${pad(m)}`;
}
export function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return [`${ym}-01`, `${ym}-${pad(last)}`];
}
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function monthName(ym, short = false) {
  const [y, m] = ym.split('-').map(Number);
  const n = MONTHS[m - 1];
  return short ? n.slice(0, 3) : `${n} ${y}`;
}
const stamp = (o) => `${o.date}T${o.time || '00:00'}`;

// ---------- Dinero ----------
export function minorDigits(currency) {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits; }
  catch { return 2; }
}

/** Convierte texto escrito por la persona a entero en centavos. Devuelve null si no es válido. */
export function parseMoney(input, digits = 2) {
  if (input === null || input === undefined) return null;
  let s = String(input).trim().replace(/[\s$€£¥]/g, '').replace(/[A-Za-z]/g, '');
  if (!s) return null;
  let neg = false;
  if (s.startsWith('-')) { neg = true; s = s.slice(1); }
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  let intPart, fracPart = '';
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = Math.max(lastDot, lastComma);
    const other = dec === lastDot ? ',' : '.';
    intPart = s.slice(0, dec);
    if (intPart.includes(s[dec])) return null; // separador decimal repetido
    intPart = intPart.split(other).join('');
    fracPart = s.slice(dec + 1);
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const parts = s.split(sep);
    const groupsOk = parts.length > 1 && parts.slice(1).every((p) => p.length === 3) && parts[0].length >= 1 && parts[0].length <= 3;
    if (parts.length === 2 && digits > 0 && parts[1].length !== 3) {
      intPart = parts[0] || '0'; fracPart = parts[1];
    } else if (groupsOk) {
      intPart = parts.join('');
    } else return null;
  } else intPart = s;
  if (intPart === '') intPart = '0';
  if (!/^\d+$/.test(intPart) || (fracPart && !/^\d+$/.test(fracPart))) return null;
  if (fracPart.length > digits) return null;
  const scale = 10 ** digits;
  const value = Number(intPart) * scale + (digits ? Number((fracPart || '').padEnd(digits, '0')) : 0);
  if (!Number.isSafeInteger(value)) return null;
  return neg ? -value : value;
}

export function minorToInput(minor, digits = 2) {
  const neg = minor < 0; const abs = Math.abs(minor);
  if (!digits) return (neg ? '-' : '') + String(abs);
  const scale = 10 ** digits;
  return (neg ? '-' : '') + Math.floor(abs / scale) + '.' + String(abs % scale).padStart(digits, '0');
}

export function formatMoney(minor, currency = 'MXN', locale = 'es-MX', opts = {}) {
  const d = minorDigits(currency);
  const value = minor / 10 ** d;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: d, maximumFractionDigits: d, ...opts }).format(value);
  } catch { return minorToInput(minor, d) + ' ' + currency; }
}

// ---------- Estado inicial ----------
export function defaultCategories() {
  const exp = ['Comida y restaurantes', 'Supermercado', 'Transporte', 'Gasolina', 'Vivienda y renta', 'Servicios (luz, agua, internet)',
    'Salud', 'Educación', 'Entretenimiento', 'Ropa y cuidado personal', 'Suscripciones', 'Regalos', 'Insumos del negocio',
    'Publicidad y marketing', 'Comisiones e intereses', 'Otros gastos'];
  const inc = ['Salario', 'Ventas', 'Servicios profesionales', 'Intereses y rendimientos cobrados', 'Reembolsos', 'Regalos recibidos', 'Otros ingresos'];
  return [
    ...exp.map((name, i) => ({ id: newId(), name, kind: 'expense', color: CAT_COLORS[i % CAT_COLORS.length] })),
    ...inc.map((name, i) => ({ id: newId(), name, kind: 'income', color: CAT_COLORS[(i + 1) % CAT_COLORS.length] })),
  ];
}

export function createEmptyState({ currency = 'MXN', locale = 'es-MX', name = '' } = {}) {
  return {
    schema: SCHEMA_VERSION,
    settings: { currency, locale, name, setupDone: false, lastBackupAt: null, createdAt: new Date().toISOString(), theme: 'auto' },
    accounts: [],
    categories: defaultCategories(),
    transactions: [],
    debts: [],
    valuations: [],
  };
}

export function makeAccount({ name, type = 'debit', initialBalance = 0, color = '', last4 = '', bank = '' }) {
  return { id: newId(), name: String(name || '').trim(), type, initialBalance, color, last4, bank, archived: false, createdAt: new Date().toISOString() };
}

export function defaultMethodFor(accountType) {
  return { debit: 'Tarjeta de débito', credit: 'Tarjeta de crédito', cash: 'Efectivo' }[accountType] || 'Transferencia';
}

// ---------- Saldos ----------
export function txEffects(tx) {
  const a = tx.amount;
  switch (tx.type) {
    case 'income': case 'loan_in': return [{ acc: tx.accountId, delta: a }];
    case 'expense': case 'loan_out': return [{ acc: tx.accountId, delta: -a }];
    case 'transfer': return [{ acc: tx.fromId, delta: -a }, { acc: tx.toId, delta: a }];
    default: return [];
  }
}

/** Saldo contable de cada cuenta: saldo inicial + efectos de movimientos (hasta una fecha opcional, inclusive). */
export function balances(state, until = null) {
  const map = {};
  for (const a of state.accounts) map[a.id] = a.initialBalance || 0;
  for (const tx of state.transactions) {
    if (until && tx.date > until) continue;
    for (const e of txEffects(tx)) if (e.acc in map) map[e.acc] += e.delta;
  }
  return map;
}

export function accountBalance(state, accountId, until = null) { return balances(state, until)[accountId] ?? 0; }

// ---------- Inversiones ----------
export function investmentSummary(state, accountId) {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return null;
  const flows = state.transactions
    .filter((t) => t.type === 'transfer' && (t.toId === accountId || t.fromId === accountId))
    .map((t) => ({ t, amt: t.toId === accountId ? t.amount : -t.amount }));
  let contributedIn = acc.initialBalance || 0, withdrawn = 0;
  for (const f of flows) { if (f.amt > 0) contributedIn += f.amt; else withdrawn += -f.amt; }
  const netContributed = contributedIn - withdrawn;
  const vals = state.valuations.filter((v) => v.accountId === accountId)
    .sort((a, b) => stamp(a).localeCompare(stamp(b)) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const last = vals[vals.length - 1] || null;
  let value;
  if (!last) value = netContributed;
  else {
    const lk = stamp(last);
    value = last.value;
    for (const f of flows) {
      const k = stamp(f.t);
      if (k > lk || (k === lk && (f.t.createdAt || '') > (last.createdAt || ''))) value += f.amt;
    }
  }
  const gain = value - netContributed;
  const pct = netContributed > 0 ? gain / netContributed : null;
  return { account: acc, contributed: contributedIn, withdrawn, netContributed, value, gain, pct, lastValuation: last, valuations: vals, flows: flows.map((f) => f.t) };
}

// ---------- Deudas y préstamos ----------
// direction: 'receivable' (me deben) | 'payable' (yo debo)
// kind: 'loan' (préstamo: el dinero NO es ingreso/gasto) | 'bill' (cuenta pendiente: al cobrar/pagar SÍ es ingreso/gasto)
export function debtInfo(state, debt, today = todayStr()) {
  const txs = state.transactions.filter((t) => t.debtId === debt.id);
  const paymentsTx = txs.filter((t) => t.debtRole === 'payment');
  const manual = debt.manualPayments || [];
  const payments = [
    ...paymentsTx.map((t) => ({ id: t.id, date: t.date, time: t.time, amount: t.amount, accountId: t.type === 'transfer' ? null : t.accountId, txId: t.id, note: t.notes || '' })),
    ...manual.map((p) => ({ ...p, txId: null })),
  ].sort((a, b) => stamp(a).localeCompare(stamp(b)));
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const pending = Math.max(0, debt.original - paid);
  let status = 'pendiente';
  if (pending === 0) status = 'pagada';
  else if (debt.dueDate && debt.dueDate < today) status = 'vencida';
  else if (paid > 0) status = 'parcial';
  const principalTx = txs.find((t) => t.debtRole === 'principal') || null;
  return { paid, pending, status, payments, principalTx, overpaid: Math.max(0, paid - debt.original) };
}

export function debtTotals(state, today = todayStr()) {
  let receivable = 0, payable = 0, overdue = 0;
  for (const d of state.debts) {
    const i = debtInfo(state, d, today);
    if (d.direction === 'receivable') receivable += i.pending; else payable += i.pending;
    if (i.status === 'vencida') overdue++;
  }
  return { receivable, payable, overdue };
}

/** Crea el movimiento que corresponde a un pago de deuda. */
export function debtPaymentTx(debt, { amount, date, time, accountId, categoryId = null, notes = '' }) {
  const isLoan = debt.kind === 'loan';
  let type;
  if (debt.direction === 'receivable') type = isLoan ? 'loan_in' : 'income';
  else type = isLoan ? 'loan_out' : 'expense';
  return {
    id: newId(), type, amount, date, time, accountId,
    concept: (debt.direction === 'receivable' ? 'Cobro: ' : 'Pago: ') + (debt.concept || debt.person),
    categoryId: isLoan ? null : (categoryId || debt.categoryId || null),
    method: null, notes, scope: debt.scope || 'personal', debtId: debt.id, debtRole: 'payment',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
}

/** Movimiento de la entrega inicial del préstamo (solo para préstamos). */
export function debtPrincipalTx(debt, { date, time, accountId }) {
  return {
    id: newId(), type: debt.direction === 'receivable' ? 'loan_out' : 'loan_in',
    amount: debt.original, date, time, accountId,
    concept: (debt.direction === 'receivable' ? 'Préstamo a ' : 'Préstamo de ') + debt.person,
    categoryId: null, method: null, notes: '', scope: debt.scope || 'personal', debtId: debt.id, debtRole: 'principal',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
}

// ---------- Resumen ----------
export function summary(state, today = todayStr()) {
  const bal = balances(state);
  const active = state.accounts.filter((a) => !a.archived || bal[a.id] !== 0);
  const groups = { bank: 0, cash: 0, credit: 0, investments: 0 };
  const byAccount = [];
  for (const a of active) {
    let value = bal[a.id];
    if (a.type === 'investment') {
      const inv = investmentSummary(state, a.id);
      value = inv.value; groups.investments += value;
    } else if (a.type === 'cash') groups.cash += value;
    else if (a.type === 'credit') groups.credit += value;
    else groups.bank += value;
    byAccount.push({ account: a, value });
  }
  const total = groups.bank + groups.cash + groups.credit + groups.investments;
  const debts = debtTotals(state, today);
  const [from, to] = monthRange(ymOf(today));
  const month = periodStats(state, { from, to });
  return { total, groups, byAccount, debts, net: total + debts.receivable - debts.payable, month };
}

// ---------- Análisis ----------
export function matchesFilters(tx, f = {}) {
  if (f.from && tx.date < f.from) return false;
  if (f.to && tx.date > f.to) return false;
  if (f.scope && tx.scope !== f.scope) return false;
  if (f.type && tx.type !== f.type) return false;
  if (f.accountId && tx.accountId !== f.accountId && tx.fromId !== f.accountId && tx.toId !== f.accountId) return false;
  if (f.categoryId && tx.categoryId !== f.categoryId) return false;
  if (f.method && tx.method !== f.method) return false;
  if (f.q) {
    const q = normalize(f.q);
    const hay = normalize([tx.concept, tx.notes, tx.method, String(tx.amount / 100)].join(' '));
    if (!hay.includes(q)) return false;
  }
  return true;
}
export function normalize(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

/** Ingresos y gastos REALES del periodo. Transferencias entre cuentas propias y préstamos NO cuentan. */
export function periodStats(state, filters = {}) {
  const txs = state.transactions.filter((t) => (t.type === 'income' || t.type === 'expense') && matchesFilters(t, filters));
  const res = { income: 0, expense: 0, balance: 0, count: txs.length, byCategory: {}, byAccount: {}, byMethod: {}, byScope: {}, top: [] };
  const add = (bucket, key, t) => {
    const b = (bucket[key] ||= { income: 0, expense: 0 });
    b[t.type] += t.amount;
  };
  for (const t of txs) {
    res[t.type] += t.amount;
    add(res.byCategory, t.categoryId || '—', t);
    add(res.byAccount, t.accountId || '—', t);
    add(res.byMethod, t.method || 'Sin método', t);
    add(res.byScope, t.scope || 'personal', t);
  }
  res.balance = res.income - res.expense;
  res.top = [...txs].sort((a, b) => b.amount - a.amount).slice(0, 10);
  return res;
}

export function monthlySeries(state, endYm, n = 6, filters = {}) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ym = addMonths(endYm, -i);
    const [from, to] = monthRange(ym);
    const s = periodStats(state, { ...filters, from, to });
    out.push({ ym, income: s.income, expense: s.expense, balance: s.balance });
  }
  return out;
}

/** Entradas y salidas REALES de dinero de una cuenta en un periodo (incluye transferencias y préstamos). */
export function accountFlows(state, accountId, from, to) {
  let inflow = 0, outflow = 0;
  const list = [];
  for (const t of state.transactions) {
    if (from && t.date < from) continue;
    if (to && t.date > to) continue;
    for (const e of txEffects(t)) {
      if (e.acc !== accountId) continue;
      if (e.delta > 0) inflow += e.delta; else outflow += -e.delta;
      list.push({ tx: t, delta: e.delta });
    }
  }
  list.sort((a, b) => stamp(b.tx).localeCompare(stamp(a.tx)) || (b.tx.createdAt || '').localeCompare(a.tx.createdAt || ''));
  return { inflow, outflow, net: inflow - outflow, list };
}

export function sortTx(txs) {
  return [...txs].sort((a, b) => stamp(b).localeCompare(stamp(a)) || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

// ---------- Validación ----------
export function validateTx(state, tx) {
  const errors = [];
  const acc = (id) => state.accounts.find((a) => a.id === id);
  if (!TX_TYPES[tx.type]) errors.push('Tipo de movimiento no válido.');
  if (!Number.isSafeInteger(tx.amount) || tx.amount <= 0) errors.push('El monto debe ser mayor que cero.');
  if (!isValidDate(tx.date)) errors.push('La fecha no es válida.');
  if (tx.time && !isValidTime(tx.time)) errors.push('La hora no es válida.');
  if (tx.type === 'transfer') {
    if (!acc(tx.fromId)) errors.push('Elige la cuenta de origen.');
    if (!acc(tx.toId)) errors.push('Elige la cuenta de destino.');
    if (tx.fromId && tx.fromId === tx.toId) errors.push('El origen y el destino deben ser distintos.');
  } else if (TX_TYPES[tx.type]) {
    const a = acc(tx.accountId);
    if (!a) errors.push('Elige la cuenta.');
    else if (a.type === 'investment') errors.push('Para mover dinero a o desde una inversión usa una transferencia (aportación o retiro).');
  }
  if (tx.scope && !SCOPES[tx.scope]) errors.push('Ámbito no válido.');
  return errors;
}

export function validateState(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['El archivo no contiene datos.'];
  for (const k of ['accounts', 'categories', 'transactions', 'debts', 'valuations']) {
    if (!Array.isArray(data[k])) errors.push(`Falta la sección "${k}".`);
  }
  if (!data.settings || typeof data.settings.currency !== 'string') errors.push('Falta la configuración de moneda.');
  if (errors.length) return errors;
  const ids = new Set(data.accounts.map((a) => a.id));
  data.accounts.forEach((a, i) => {
    if (!a.id || !ACCOUNT_TYPES[a.type]) errors.push(`Cuenta #${i + 1} inválida.`);
    if (!Number.isSafeInteger(a.initialBalance ?? 0)) errors.push(`Saldo inicial inválido en la cuenta "${a.name}".`);
  });
  data.transactions.forEach((t, i) => {
    const e = validateTx({ accounts: data.accounts.map((a) => ({ ...a })) }, t);
    if (e.length) errors.push(`Movimiento #${i + 1} (${t.date || 'sin fecha'}): ${e[0]}`);
    for (const x of txEffects(t)) if (!ids.has(x.acc)) errors.push(`Movimiento #${i + 1} usa una cuenta inexistente.`);
  });
  data.debts.forEach((d, i) => {
    if (!Number.isSafeInteger(d.original) || d.original <= 0) errors.push(`Deuda #${i + 1}: monto inválido.`);
  });
  data.valuations.forEach((v, i) => {
    if (!Number.isSafeInteger(v.value) || !ids.has(v.accountId)) errors.push(`Valuación #${i + 1} inválida.`);
  });
  return errors.slice(0, 20);
}

// ---------- Respaldo ----------
export function migrate(data) {
  const s = structuredClone(data);
  s.schema = SCHEMA_VERSION;
  s.settings = { theme: 'auto', lastBackupAt: null, locale: 'es-MX', ...s.settings };
  for (const d of s.debts) d.manualPayments ||= [];
  return s;
}

export function buildBackup(state) {
  return { app: APP_ID, schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: state };
}

export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, errors: ['El archivo no es un respaldo JSON válido.'] }; }
  if (!obj || obj.app !== APP_ID) return { ok: false, errors: ['Este archivo no es un respaldo de Mis Finanzas.'] };
  if (typeof obj.schema !== 'number' || obj.schema > SCHEMA_VERSION) return { ok: false, errors: ['El respaldo es de una versión más nueva de la app. Actualiza la app primero.'] };
  const errors = validateState(obj.data);
  if (errors.length) return { ok: false, errors };
  const state = migrate(obj.data);
  const dates = state.transactions.map((t) => t.date).sort();
  return {
    ok: true, state,
    summary: {
      exportedAt: obj.exportedAt, currency: state.settings.currency,
      accounts: state.accounts.length, transactions: state.transactions.length,
      debts: state.debts.length, valuations: state.valuations.length,
      firstDate: dates[0] || null, lastDate: dates[dates.length - 1] || null,
    },
  };
}

// ---------- CSV ----------
function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita fórmulas al abrir en Excel
  if (/[",\n\r;]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function csvNum(minor, digits) { return minorToInput(minor, digits); }

export function transactionsToCSV(state, txs) {
  const cur = state.settings.currency, d = minorDigits(cur);
  const accName = (id) => state.accounts.find((a) => a.id === id)?.name || '';
  const catName = (id) => state.categories.find((c) => c.id === id)?.name || '';
  const head = ['fecha', 'hora', 'tipo', 'concepto', 'categoria', 'monto', 'efecto_en_saldo', 'moneda', 'cuenta', 'cuenta_origen', 'cuenta_destino', 'metodo_pago', 'ambito', 'notas', 'id'];
  const rows = [head.join(',')];
  for (const t of sortTx(txs)) {
    const signed = t.type === 'income' || t.type === 'loan_in' ? t.amount : t.type === 'transfer' ? 0 : -t.amount;
    rows.push([
      t.date, t.time || '', TX_TYPES[t.type], t.concept, catName(t.categoryId),
      csvNum(t.amount, d), t.type === 'transfer' ? '0 (entre cuentas propias)' : csvNum(signed, d), cur,
      t.type === 'transfer' ? '' : accName(t.accountId), t.type === 'transfer' ? accName(t.fromId) : '',
      t.type === 'transfer' ? accName(t.toId) : '', t.method || '', SCOPES[t.scope] || '', t.notes || '', t.id,
    ].map((v, i) => (i === 5 || i === 6 ? v : csvCell(v))).join(','));
  }
  return '﻿' + rows.join('\r\n');
}

export function reportToCSV(state, filters) {
  const cur = state.settings.currency, d = minorDigits(cur);
  const s = periodStats(state, filters);
  const catName = (id) => state.categories.find((c) => c.id === id)?.name || 'Sin categoría';
  const accName = (id) => state.accounts.find((a) => a.id === id)?.name || '—';
  const lines = ['﻿Reporte Mis Finanzas', `Periodo,${filters.from || ''},${filters.to || ''}`, `Moneda,${cur}`, '',
    `Ingresos,${csvNum(s.income, d)}`, `Gastos,${csvNum(s.expense, d)}`, `Balance,${csvNum(s.balance, d)}`, ''];
  const section = (title, obj, nameFn) => {
    lines.push(title, 'nombre,ingresos,gastos');
    for (const [k, v] of Object.entries(obj).sort((a, b) => b[1].expense - a[1].expense)) lines.push([csvCell(nameFn(k)), csvNum(v.income, d), csvNum(v.expense, d)].join(','));
    lines.push('');
  };
  section('Por categoría', s.byCategory, catName);
  section('Por cuenta', s.byAccount, accName);
  section('Por método de pago', s.byMethod, (k) => k);
  section('Personal / Negocio', s.byScope, (k) => SCOPES[k] || k);
  lines.push('Movimientos del periodo');
  const txs = state.transactions.filter((t) => matchesFilters(t, filters));
  lines.push(transactionsToCSV(state, txs).replace('﻿', ''));
  return lines.join('\r\n');
}
