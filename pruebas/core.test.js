import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

function base() {
  const s = C.createEmptyState({ currency: 'MXN' });
  const deb = C.makeAccount({ name: 'BBVA Débito', type: 'debit', initialBalance: 1000000 }); // $10,000.00
  const cash = C.makeAccount({ name: 'Cartera', type: 'cash', initialBalance: 50000 });      // $500.00
  const cred = C.makeAccount({ name: 'Crédito', type: 'credit', initialBalance: 0 });
  const inv = C.makeAccount({ name: 'CETES', type: 'investment', initialBalance: 0 });
  s.accounts.push(deb, cash, cred, inv);
  const cat = (n) => s.categories.find((c) => c.name === n).id;
  return { s, deb, cash, cred, inv, cat };
}
let seq = 0;
const tx = (o) => ({ id: C.newId(), time: '12:00', scope: 'personal', concept: 'x', createdAt: `2026-01-01T00:00:${String(seq++).padStart(2,'0')}`, ...o });

test('parseMoney: formatos comunes y precisión', () => {
  assert.equal(C.parseMoney('1234.56'), 123456);
  assert.equal(C.parseMoney('1,234.56'), 123456);
  assert.equal(C.parseMoney('1.234,56'), 123456);
  assert.equal(C.parseMoney('1234,5'), 123450);
  assert.equal(C.parseMoney('1,500'), 150000);
  assert.equal(C.parseMoney('$ 2 000'), 200000);
  assert.equal(C.parseMoney('0.1'), 10);
  assert.equal(C.parseMoney('0.29'), 29);
  assert.equal(C.parseMoney('1.2.3'), null);
  assert.equal(C.parseMoney('12.345'), 1234500); // agrupación de miles
  assert.equal(C.parseMoney('1.999'), 199900);
  assert.equal(C.parseMoney('abc'), null);
  assert.equal(C.parseMoney('1.234', 0), 1234);
  assert.equal(C.parseMoney('10.001'), 1000100);
  assert.equal(C.parseMoney('3.14159'), null); // más decimales de los permitidos
  assert.equal(C.minorToInput(123405), '1234.05');
  // suma de centavos sin error de punto flotante (0.1 + 0.2)
  assert.equal(C.parseMoney('0.1') + C.parseMoney('0.2'), C.parseMoney('0.3'));
});

test('saldos: gasto, ingreso y actualización inmediata', () => {
  const { s, deb, cash, cat } = base();
  s.transactions.push(tx({ type: 'expense', amount: 25050, date: '2026-09-02', accountId: deb.id, categoryId: cat('Supermercado') }));
  s.transactions.push(tx({ type: 'income', amount: 1500000, date: '2026-09-15', accountId: deb.id, categoryId: cat('Salario') }));
  s.transactions.push(tx({ type: 'expense', amount: 8000, date: '2026-09-03', accountId: cash.id, categoryId: cat('Transporte') }));
  const b = C.balances(s);
  assert.equal(b[deb.id], 1000000 - 25050 + 1500000);
  assert.equal(b[cash.id], 50000 - 8000);
  const st = C.periodStats(s, { from: '2026-09-01', to: '2026-09-30' });
  assert.equal(st.income, 1500000);
  assert.equal(st.expense, 33050);
  assert.equal(st.balance, 1500000 - 33050);
});

test('transferencias entre cuentas propias no duplican ni cuentan como gasto', () => {
  const { s, deb, cash } = base();
  const before = C.summary(s, '2026-09-16').total;
  s.transactions.push(tx({ type: 'transfer', amount: 200000, date: '2026-09-05', fromId: deb.id, toId: cash.id, method: 'Retiro en cajero' }));
  const sum = C.summary(s, '2026-09-16');
  assert.equal(sum.total, before, 'el total no cambia');
  assert.equal(sum.groups.cash, 250000);
  assert.equal(sum.groups.bank, 800000);
  assert.equal(sum.month.expense, 0);
  assert.equal(sum.month.income, 0);
  const f = C.accountFlows(s, deb.id, '2026-09-01', '2026-09-30');
  assert.equal(f.outflow, 200000);
  const g = C.accountFlows(s, cash.id, '2026-09-01', '2026-09-30');
  assert.equal(g.inflow, 200000);
});

test('tarjeta de crédito: gasto aumenta deuda, pago desde débito es transferencia', () => {
  const { s, deb, cred, cat } = base();
  s.transactions.push(tx({ type: 'expense', amount: 300000, date: '2026-09-04', accountId: cred.id, categoryId: cat('Ropa y cuidado personal') }));
  s.transactions.push(tx({ type: 'transfer', amount: 300000, date: '2026-09-10', fromId: deb.id, toId: cred.id }));
  const sum = C.summary(s, '2026-09-16');
  assert.equal(sum.groups.credit, 0);
  assert.equal(sum.month.expense, 300000, 'el gasto se cuenta una sola vez');
  assert.equal(sum.total, 1000000 + 50000 - 300000);
});

test('editar y eliminar un movimiento recalcula el saldo', () => {
  const { s, deb, cat } = base();
  const t = tx({ type: 'expense', amount: 10000, date: '2026-09-02', accountId: deb.id, categoryId: cat('Salud') });
  s.transactions.push(t);
  t.amount = 12000;
  assert.equal(C.accountBalance(s, deb.id), 1000000 - 12000);
  s.transactions = s.transactions.filter((x) => x.id !== t.id);
  assert.equal(C.accountBalance(s, deb.id), 1000000);
});

test('préstamo otorgado con pagos parciales: no es gasto ni ingreso', () => {
  const { s, deb, cash } = base();
  const d = { id: C.newId(), direction: 'receivable', kind: 'loan', person: 'Ana', original: 300000, date: '2026-09-01', dueDate: '2026-09-10', manualPayments: [] };
  s.debts.push(d);
  s.transactions.push(C.debtPrincipalTx(d, { date: '2026-09-01', time: '10:00', accountId: deb.id }));
  s.transactions.push(C.debtPaymentTx(d, { amount: 100000, date: '2026-09-05', time: '10:00', accountId: cash.id }));
  let i = C.debtInfo(s, d, '2026-09-08');
  assert.equal(i.paid, 100000); assert.equal(i.pending, 200000); assert.equal(i.status, 'parcial');
  assert.equal(C.debtInfo(s, d, '2026-09-11').status, 'vencida');
  const sum = C.summary(s, '2026-09-16');
  assert.equal(sum.month.expense, 0); assert.equal(sum.month.income, 0);
  assert.equal(C.accountBalance(s, deb.id), 700000);
  assert.equal(C.accountBalance(s, cash.id), 150000);
  assert.equal(sum.debts.receivable, 200000);
  assert.equal(sum.net, sum.total + 200000);
  d.manualPayments.push({ id: C.newId(), date: '2026-09-12', amount: 200000 });
  i = C.debtInfo(s, d, '2026-09-20');
  assert.equal(i.status, 'pagada'); assert.equal(i.pending, 0);
});

test('préstamo recibido y cuenta pendiente por pagar', () => {
  const { s, deb, cat } = base();
  const loan = { id: C.newId(), direction: 'payable', kind: 'loan', person: 'Banco', original: 500000, date: '2026-09-01', manualPayments: [] };
  const bill = { id: C.newId(), direction: 'payable', kind: 'bill', person: 'Dentista', original: 80000, categoryId: cat('Salud'), date: '2026-09-01', manualPayments: [] };
  s.debts.push(loan, bill);
  s.transactions.push(C.debtPrincipalTx(loan, { date: '2026-09-01', time: '09:00', accountId: deb.id }));
  s.transactions.push(C.debtPaymentTx(loan, { amount: 50000, date: '2026-09-15', time: '09:00', accountId: deb.id }));
  s.transactions.push(C.debtPaymentTx(bill, { amount: 80000, date: '2026-09-15', time: '09:00', accountId: deb.id }));
  assert.equal(C.accountBalance(s, deb.id), 1000000 + 500000 - 50000 - 80000);
  const sum = C.summary(s, '2026-09-16');
  assert.equal(sum.month.expense, 80000, 'solo la cuenta pendiente es gasto');
  assert.equal(sum.debts.payable, 450000);
  assert.equal(C.debtInfo(s, bill, '2026-09-16').status, 'pagada');
  // Borrar el movimiento de pago revierte el pago de la deuda
  const payId = C.debtInfo(s, loan).payments[0].txId;
  s.transactions = s.transactions.filter((t) => t.id !== payId);
  assert.equal(C.debtInfo(s, loan).pending, 500000);
});

test('inversiones: aportaciones, valuación, retiro y rendimiento', () => {
  const { s, deb, inv } = base();
  s.transactions.push(tx({ type: 'transfer', amount: 400000, date: '2026-08-01', fromId: deb.id, toId: inv.id }));
  let r = C.investmentSummary(s, inv.id);
  assert.equal(r.value, 400000); assert.equal(r.gain, 0);
  s.valuations.push({ id: C.newId(), accountId: inv.id, date: '2026-08-31', time: '23:00', value: 412000, createdAt: 'a' });
  r = C.investmentSummary(s, inv.id);
  assert.equal(r.gain, 12000); assert.equal(r.pct, 0.03);
  s.transactions.push(tx({ type: 'transfer', amount: 100000, date: '2026-09-02', fromId: deb.id, toId: inv.id }));
  s.transactions.push(tx({ type: 'transfer', amount: 50000, date: '2026-09-05', fromId: inv.id, toId: deb.id }));
  r = C.investmentSummary(s, inv.id);
  assert.equal(r.netContributed, 450000);
  assert.equal(r.value, 462000);
  assert.equal(r.gain, 12000);
  const sum = C.summary(s, '2026-09-16');
  assert.equal(sum.groups.investments, 462000);
  assert.equal(sum.total, 1000000 - 450000 + 50000 + 462000);
  assert.equal(sum.month.expense, 0, 'aportar no es gasto');
  s.valuations.push({ id: C.newId(), accountId: inv.id, date: '2026-09-15', time: '12:00', value: 440000, createdAt: 'b' });
  r = C.investmentSummary(s, inv.id);
  assert.equal(r.gain, -10000, 'pérdida estimada');
  // no se permite gasto directo desde inversión
  assert.ok(C.validateTx(s, { type: 'expense', amount: 1, date: '2026-09-01', accountId: inv.id }).length > 0);
});

test('validación de movimientos', () => {
  const { s, deb } = base();
  assert.deepEqual(C.validateTx(s, { type: 'expense', amount: 100, date: '2026-09-01', time: '10:30', accountId: deb.id }), []);
  assert.ok(C.validateTx(s, { type: 'expense', amount: 0, date: '2026-09-01', accountId: deb.id }).length);
  assert.ok(C.validateTx(s, { type: 'expense', amount: 10.5, date: '2026-09-01', accountId: deb.id }).length);
  assert.ok(C.validateTx(s, { type: 'expense', amount: 100, date: '2026-02-30', accountId: deb.id }).length);
  assert.ok(C.validateTx(s, { type: 'transfer', amount: 100, date: '2026-09-01', fromId: deb.id, toId: deb.id }).length);
});

test('análisis por categoría, cuenta, método, ámbito y comparación mensual', () => {
  const { s, deb, cash, cat } = base();
  s.transactions.push(tx({ type: 'expense', amount: 1000, date: '2026-08-10', accountId: deb.id, categoryId: cat('Supermercado'), method: 'Tarjeta de débito' }));
  s.transactions.push(tx({ type: 'expense', amount: 2000, date: '2026-09-10', accountId: cash.id, categoryId: cat('Supermercado'), method: 'Efectivo', scope: 'business' }));
  s.transactions.push(tx({ type: 'income', amount: 9000, date: '2026-09-11', accountId: deb.id, categoryId: cat('Ventas'), method: 'Transferencia', scope: 'business' }));
  const st = C.periodStats(s, { from: '2026-09-01', to: '2026-09-30' });
  assert.equal(st.byCategory[cat('Supermercado')].expense, 2000);
  assert.equal(st.byAccount[cash.id].expense, 2000);
  assert.equal(st.byMethod['Efectivo'].expense, 2000);
  assert.equal(st.byScope.business.income, 9000);
  assert.equal(st.top[0].amount, 9000);
  const series = C.monthlySeries(s, '2026-09', 3);
  assert.deepEqual(series.map((x) => x.ym), ['2026-07', '2026-08', '2026-09']);
  assert.equal(series[1].expense, 1000);
  assert.equal(C.periodStats(s, { scope: 'personal' }).expense, 1000);
  assert.equal(C.addMonths('2026-01', -1), '2025-12');
  assert.equal(C.addMonths('2026-12', 1), '2027-01');
  assert.deepEqual(C.monthRange('2028-02'), ['2028-02-01', '2028-02-29']);
});

test('búsqueda sin acentos', () => {
  const { s, deb } = base();
  const t = tx({ type: 'expense', amount: 100, date: '2026-09-01', accountId: deb.id, concept: 'Café con María' });
  assert.ok(C.matchesFilters(t, { q: 'cafe maria'.split(' ')[0] }));
  assert.ok(C.matchesFilters(t, { q: 'MARÍA' }));
  assert.ok(!C.matchesFilters(t, { q: 'té' }));
});

test('respaldo: exportar e importar conserva todo exactamente', () => {
  const { s, deb, cash, inv } = base();
  s.transactions.push(tx({ type: 'transfer', amount: 12345, date: '2026-09-05', fromId: deb.id, toId: cash.id, notes: 'con "comillas", y\nsalto' }));
  s.transactions.push(tx({ type: 'transfer', amount: 5000, date: '2026-09-05', fromId: deb.id, toId: inv.id }));
  s.valuations.push({ id: 'v1', accountId: inv.id, date: '2026-09-06', time: '10:00', value: 5100 });
  s.debts.push({ id: 'd1', direction: 'payable', kind: 'bill', person: 'Luz', original: 40000, manualPayments: [] });
  const text = JSON.stringify(C.buildBackup(s));
  const r = C.parseBackup(text);
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.transactions, s.transactions);
  assert.deepEqual(C.summary(r.state, '2026-09-16'), C.summary(s, '2026-09-16'));
  assert.equal(r.summary.transactions, 2);
  assert.equal(r.summary.accounts, 4);
});

test('respaldo: rechaza archivos dañados o ajenos', () => {
  const { s, deb } = base();
  assert.equal(C.parseBackup('no es json').ok, false);
  assert.equal(C.parseBackup('{"foo":1}').ok, false);
  const bad = C.buildBackup(s);
  bad.data = structuredClone(s);
  bad.data.transactions.push({ id: 'x', type: 'expense', amount: 10.5, date: '2026-09-01', accountId: deb.id });
  assert.equal(C.parseBackup(JSON.stringify(bad)).ok, false);
  const orphan = C.buildBackup(structuredClone(s));
  orphan.data.transactions.push({ id: 'y', type: 'expense', amount: 10, date: '2026-09-01', accountId: 'no-existe' });
  assert.equal(C.parseBackup(JSON.stringify(orphan)).ok, false);
  const future = C.buildBackup(s); future.schema = 99;
  assert.equal(C.parseBackup(JSON.stringify(future)).ok, false);
});

test('CSV: escapado, montos exactos y protección contra fórmulas', () => {
  const { s, deb, cat } = base();
  s.transactions.push(tx({ type: 'expense', amount: 123405, date: '2026-09-01', accountId: deb.id, categoryId: cat('Salud'), concept: '=HYPERLINK("x")', notes: 'a, "b"' }));
  const csv = C.transactionsToCSV(s, s.transactions);
  assert.ok(csv.startsWith('﻿fecha,'));
  assert.ok(csv.includes('1234.05,-1234.05,MXN'));
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes('"a, ""b"""'));
  const rep = C.reportToCSV(s, { from: '2026-09-01', to: '2026-09-30' });
  assert.ok(rep.includes('Gastos,1234.05'));
});

test('monedas sin decimales (CLP)', () => {
  assert.equal(C.minorDigits('CLP'), 0);
  assert.equal(C.parseMoney('15.000', 0), 15000);
  assert.equal(C.parseMoney('15000,5', 0), null);
  assert.ok(C.formatMoney(15000, 'CLP', 'es-CL').includes('15.000'));
});
