import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

function base() {
  const s = C.createEmptyState({ currency: 'MXN' });
  const deb = C.makeAccount({ name: 'BBVA', type: 'debit', initialBalance: 1000000 });
  const cash = C.makeAccount({ name: 'Cartera', type: 'cash', initialBalance: 50000 });
  const aho = C.makeAccount({ name: 'Ahorro', type: 'savings', initialBalance: 0 });
  s.accounts.push(deb, cash, aho);
  const cat = (n) => s.categories.find((c) => c.name === n).id;
  return { s, deb, cash, aho, cat };
}
let seq = 0;
const tx = (o) => ({ id: C.newId(), time: '12:00', scope: 'personal', concept: 'x', createdAt: `2026-01-01T00:00:${String(seq++).padStart(2, '0')}`, ...o });

test('fechas: addDays, daysBetween y fin de mes', () => {
  assert.equal(C.addDays('2026-02-27', 2), '2026-03-01');
  assert.equal(C.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(C.addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(C.daysBetween('2026-03-01', '2026-03-31'), 30);
  assert.equal(C.weekdayOf('2026-12-06'), 0);
});

test('recurrentes mensuales: respeta el día y lo ajusta en meses cortos', () => {
  const r = C.makeRecurring({ template: { type: 'expense', amount: 100 }, freq: 'monthly', startDate: '2026-01-31' });
  assert.deepEqual(C.occurrences(r, '2026-01-01', '2026-05-01'),
    ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  const bis = C.makeRecurring({ template: {}, freq: 'monthly', startDate: '2028-01-31' });
  assert.ok(C.occurrences(bis, '2028-02-01', '2028-02-29').includes('2028-02-29'), 'año bisiesto');
});

test('recurrentes semanales, quincenales y anuales', () => {
  const w = C.makeRecurring({ template: {}, freq: 'weekly', startDate: '2026-12-01' });
  assert.deepEqual(C.occurrences(w, '2026-12-01', '2026-12-22'), ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22']);
  assert.deepEqual(C.occurrences(w, '2026-12-10', '2026-12-20'), ['2026-12-15']);
  const q = C.makeRecurring({ template: {}, freq: 'biweekly', startDate: '2026-11-02' });
  assert.deepEqual(C.occurrences(q, '2026-11-01', '2026-12-15'), ['2026-11-02', '2026-11-16', '2026-11-30', '2026-12-14']);
  const y = C.makeRecurring({ template: {}, freq: 'yearly', startDate: '2026-03-15' });
  assert.deepEqual(C.occurrences(y, '2026-01-01', '2029-01-01'), ['2026-03-15', '2027-03-15', '2028-03-15']);
});

test('recurrentes: fecha de fin y próxima ocurrencia', () => {
  const r = C.makeRecurring({ template: {}, freq: 'monthly', startDate: '2026-01-10', endDate: '2026-03-31' });
  assert.deepEqual(C.occurrences(r, '2026-01-01', '2026-12-31'), ['2026-01-10', '2026-02-10', '2026-03-10']);
  assert.equal(C.nextOccurrence(r, '2026-02-10'), '2026-03-10');
  assert.equal(C.nextOccurrence(r, '2026-03-10'), null, 'ya terminó');
});

test('pendientes por confirmar: no se repiten una vez registrados', () => {
  const { s, deb, cat } = base();
  const rec = C.makeRecurring({
    template: { type: 'expense', amount: 850000, concept: 'Renta', categoryId: cat('Vivienda y renta'), accountId: deb.id, method: 'Transferencia', scope: 'personal' },
    freq: 'monthly', startDate: '2026-10-05',
  });
  s.recurring.push(rec);
  let pend = C.pendingOccurrences(s, '2026-12-06');
  assert.deepEqual(pend.map((p) => p.date), ['2026-10-05', '2026-11-05', '2026-12-05']);
  // Confirmo las dos primeras
  for (const p of pend.slice(0, 2)) s.transactions.push(C.recurringTx(p.rec, p.date));
  rec.lastRunDate = '2026-11-05';
  pend = C.pendingOccurrences(s, '2026-12-06');
  assert.deepEqual(pend.map((p) => p.date), ['2026-12-05']);
  assert.equal(C.accountBalance(s, deb.id), 1000000 - 1700000);
  const t = C.recurringTx(rec, '2026-12-05');
  assert.deepEqual(C.validateTx(s, t), [], 'el movimiento generado es válido');
  assert.equal(t.recurringId, rec.id);
  // Desactivar lo saca de pendientes
  rec.active = false;
  assert.equal(C.pendingOccurrences(s, '2026-12-06').length, 0);
});

test('presupuestos: avance, aviso al 80% y excedido', () => {
  const { s, deb, cat } = base();
  s.budgets.push({ id: C.newId(), categoryId: cat('Supermercado'), amount: 500000 });
  s.budgets.push({ id: C.newId(), categoryId: cat('Transporte'), amount: 100000 });
  s.transactions.push(tx({ type: 'expense', amount: 420000, date: '2026-12-02', accountId: deb.id, categoryId: cat('Supermercado') }));
  s.transactions.push(tx({ type: 'expense', amount: 150000, date: '2026-12-03', accountId: deb.id, categoryId: cat('Transporte') }));
  s.transactions.push(tx({ type: 'expense', amount: 30000, date: '2026-12-03', accountId: deb.id, categoryId: cat('Salud') }));
  s.transactions.push(tx({ type: 'expense', amount: 999, date: '2026-11-30', accountId: deb.id, categoryId: cat('Supermercado') }));
  const b = C.budgetStatus(s, '2026-12', '2026-12-06');
  assert.equal(b.rows[0].category.name, 'Transporte');
  assert.equal(b.rows[0].state, 'over');
  assert.equal(b.rows[0].left, -50000);
  const sup = b.rows.find((r) => r.category.name === 'Supermercado');
  assert.equal(sup.state, 'warn');
  assert.equal(sup.spent, 420000, 'no cuenta el mes anterior');
  assert.equal(b.limit, 600000);
  assert.equal(b.spent, 570000);
  assert.equal(b.unbudgeted, 30000, 'gasto sin presupuesto');
  assert.equal(b.over, 1);
  assert.ok(Math.abs(b.elapsed - 6 / 31) < 1e-9);
});

test('presupuestos: transferencias y préstamos no consumen presupuesto', () => {
  const { s, deb, cash, cat } = base();
  s.budgets.push({ id: C.newId(), categoryId: cat('Supermercado'), amount: 100000 });
  s.transactions.push(tx({ type: 'transfer', amount: 500000, date: '2026-12-02', fromId: deb.id, toId: cash.id }));
  assert.equal(C.budgetStatus(s, '2026-12', '2026-12-06').spent, 0);
});

test('disponible diario: resta los gastos fijos que faltan', () => {
  const { s, deb, cat } = base();
  s.recurring.push(C.makeRecurring({
    template: { type: 'expense', amount: 300000, concept: 'Renta', categoryId: cat('Vivienda y renta'), accountId: deb.id },
    freq: 'monthly', startDate: '2026-12-20',
  }));
  s.recurring.push(C.makeRecurring({
    template: { type: 'income', amount: 900000, concept: 'Nómina', categoryId: cat('Salario'), accountId: deb.id },
    freq: 'monthly', startDate: '2026-12-30',
  }));
  const up = C.upcomingFixed(s, '2026-12-06');
  assert.equal(up.total, 300000, 'solo los gastos, no los ingresos');
  assert.equal(up.list[0].pending, false, 'aún no vence');
  const r = C.safeToSpend(s, '2026-12-06');
  assert.equal(r.liquid, 1050000);
  assert.equal(r.available, 750000);
  assert.equal(r.daysLeft, 26);
  assert.equal(r.perDay, Math.floor(750000 / 26));
  // Las inversiones no cuentan como disponible
  s.accounts.push(C.makeAccount({ name: 'CETES', type: 'investment', initialBalance: 500000 }));
  assert.equal(C.safeToSpend(s, '2026-12-06').liquid, 1050000);
  // Un gasto fijo que ya venció y sigue sin confirmar también se descuenta
  s.recurring.push(C.makeRecurring({
    template: { type: 'expense', amount: 60000, concept: 'Internet', categoryId: cat('Servicios (luz, agua, internet)'), accountId: deb.id },
    freq: 'monthly', startDate: '2026-12-02',
  }));
  const up2 = C.upcomingFixed(s, '2026-12-06');
  assert.equal(up2.total, 360000, 'incluye el vencido sin confirmar');
  assert.equal(up2.list[0].pending, true);
  assert.equal(C.safeToSpend(s, '2026-12-06').available, 690000);
  // Una vez confirmado, deja de descontarse dos veces
  s.recurring[2].lastRunDate = '2026-12-02';
  s.transactions.push(C.recurringTx(s.recurring[2], '2026-12-02'));
  const r2 = C.safeToSpend(s, '2026-12-06');
  assert.equal(C.upcomingFixed(s, '2026-12-06').total, 300000);
  assert.equal(r2.liquid, 1050000 - 60000);
  assert.equal(r2.available, 690000, 'el disponible no cambia al confirmarlo');
});

test('gastos frecuentes: toma la mediana y exige al menos dos veces', () => {
  const { s, deb, cash, cat } = base();
  const add = (amount, date, concept, catName, accId) => s.transactions.push(tx({ type: 'expense', amount, date, concept, categoryId: cat(catName), accountId: accId, method: 'Efectivo' }));
  add(12000, '2026-12-01', 'Comida', 'Comida y restaurantes', cash.id);
  add(13000, '2026-12-03', 'Comida', 'Comida y restaurantes', cash.id);
  add(50000, '2026-12-04', 'Tacos', 'Comida y restaurantes', cash.id);
  add(50000, '2026-11-20', 'Gasolina', 'Gasolina', deb.id);
  add(50000, '2026-11-27', 'Gasolina', 'Gasolina', deb.id);
  add(99900, '2026-12-05', 'Algo único', 'Salud', deb.id);
  add(70000, '2026-05-01', 'Viejo', 'Ropa y cuidado personal', deb.id);
  add(70000, '2026-05-02', 'Viejo', 'Ropa y cuidado personal', deb.id);
  const f = C.frequentTemplates(s, { today: '2026-12-06' });
  const names = f.map((x) => x.concept);
  assert.ok(names.includes('Comida') && names.includes('Gasolina'));
  assert.ok(!names.includes('Algo único'), 'una sola vez no es frecuente');
  assert.ok(!names.includes('Viejo'), 'fuera de los últimos 90 días');
  const comida = f.find((x) => x.concept === 'Comida');
  assert.equal(comida.amount, 13000, 'mediana, no promedio');
  assert.equal(comida.count, 3, 'agrupa conceptos distintos de la misma categoría y cuenta');
  assert.equal(comida.sameAmount, false);
  assert.equal(f.find((x) => x.concept === 'Gasolina').sameAmount, true);
  assert.equal(comida.accountId, cash.id);
});

test('metas: con cuenta ligada y con aportaciones manuales', () => {
  const { s, deb, aho } = base();
  const g1 = C.makeGoal({ name: 'Viaje', target: 1500000, accountId: aho.id, dueDate: '2027-06-06' });
  const g2 = C.makeGoal({ name: 'Cámara', target: 800000 });
  s.goals.push(g1, g2);
  s.transactions.push(tx({ type: 'transfer', amount: 300000, date: '2026-12-01', fromId: deb.id, toId: aho.id }));
  let p = C.goalProgress(s, g1, '2026-12-06');
  assert.equal(p.saved, 300000);
  assert.equal(p.missing, 1200000);
  assert.equal(p.monthsLeft, 6);
  assert.equal(p.perMonth, 200000);
  assert.equal(p.done, false);
  g2.contributions.push({ id: C.newId(), date: '2026-12-02', amount: 800000 });
  p = C.goalProgress(s, g2, '2026-12-06');
  assert.equal(p.done, true);
  assert.equal(p.missing, 0);
  assert.equal(p.perMonth, null);
  const g3 = C.makeGoal({ name: 'Tarde', target: 100, dueDate: '2026-01-01' });
  assert.equal(C.goalProgress(s, g3, '2026-12-06').late, true);
});

test('respaldo: conserva presupuestos, recurrentes y metas, y acepta respaldos viejos', () => {
  const { s, deb, aho, cat } = base();
  s.budgets.push({ id: C.newId(), categoryId: cat('Supermercado'), amount: 500000 });
  s.recurring.push(C.makeRecurring({ template: { type: 'expense', amount: 1000, concept: 'Spotify', categoryId: cat('Suscripciones'), accountId: deb.id }, freq: 'monthly', startDate: '2026-01-01' }));
  s.goals.push(C.makeGoal({ name: 'Viaje', target: 100000, accountId: aho.id }));
  const r = C.parseBackup(JSON.stringify(C.buildBackup(s)));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.deepEqual(r.state.budgets, s.budgets);
  assert.deepEqual(r.state.recurring, s.recurring);
  assert.deepEqual(r.state.goals, s.goals);
  // Un respaldo de la versión anterior (sin estas secciones) se sigue abriendo
  const viejo = C.buildBackup(s);
  viejo.schema = 1;
  delete viejo.data.budgets; delete viejo.data.recurring; delete viejo.data.goals;
  const r2 = C.parseBackup(JSON.stringify(viejo));
  assert.equal(r2.ok, true, JSON.stringify(r2.errors));
  assert.deepEqual(r2.state.budgets, []);
  assert.deepEqual(r2.state.goals, []);
});

test('respaldo: rechaza presupuestos, recurrentes y metas inválidos', () => {
  const { s, cat } = base();
  const bad = (fn) => { const c = structuredClone(s); fn(c, cat); const b = C.buildBackup(c); return C.parseBackup(JSON.stringify(b)).ok; };
  assert.equal(bad((c) => c.budgets.push({ id: 'b', categoryId: 'no-existe', amount: 100 })), false);
  assert.equal(bad((c, k) => c.budgets.push({ id: 'b', categoryId: k('Salud'), amount: -5 })), false);
  assert.equal(bad((c) => c.recurring.push({ id: 'r', freq: 'cada rato', startDate: '2026-01-01', template: {} })), false);
  assert.equal(bad((c) => c.recurring.push({ id: 'r', freq: 'monthly', startDate: 'ayer', template: {} })), false);
  assert.equal(bad((c) => c.goals.push({ id: 'g', name: 'x', target: 0 })), false);
  assert.equal(bad((c) => c.goals.push({ id: 'g', name: 'x', target: 100, accountId: 'no-existe' })), false);
});
