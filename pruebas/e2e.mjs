// Prueba de extremo a extremo en navegador (requiere Playwright y un servidor local en :8765)
import { chromium } from 'playwright';
import fs from 'node:fs';
const URL = process.env.APP_URL || 'http://localhost:8765/';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/shots';
const errors = [];
const pad = (n) => String(n).padStart(2, '0');
const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayStr(d); };
const assert = (c, m) => { if (!c) throw new Error('FALLÓ: ' + m); console.log('✓', m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, hasTouch: false });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', (d) => { errors.push('dialog: ' + d.message()); d.dismiss(); });
await page.goto(URL);
const st = () => page.evaluate(() => window.__app.state);

// Configuración inicial
await page.fill('#s-name', 'Luis');
await page.fill('#s-card-bal', '10,000.00');
await page.fill('#s-last4', '4321');
await page.fill('#s-cash', '500');
await page.click('#s-go');
await page.waitForSelector('.hero');
await page.waitForTimeout(1000);
await page.screenshot({ path: `${SHOTS}/m-inicio-vacio.png` });
let s = await st();
assert(s.accounts.length === 2 && s.accounts[0].initialBalance === 1000000 && s.accounts[1].initialBalance === 50000, 'configuración inicial con saldos exactos');

// Registrar gasto rápido con tarjeta
async function addTx({ type = 'expense', amount, concept, account, category, scope, from, to }) {
  await page.click('.bottom-nav .fab');
  await page.waitForSelector('#t-amount');
  if (type !== 'expense') await page.click(`[data-type="${type}"]`);
  await page.fill('#t-amount', amount);
  await page.fill('#t-concept', concept);
  if (scope) await page.click(`[data-scope="${scope}"]`);
  if (account) await page.click(`.sheet .chip:has-text("${account}")`);
  if (from) await page.click(`[data-set="fromId"]:has-text("${from}")`);
  if (to) await page.click(`[data-set="toId"]:has-text("${to}")`);
  if (category) await page.click(`[data-set="categoryId"]:has-text("${category}")`);
  await page.click('#t-save');
  await page.waitForSelector('.overlay', { state: 'detached' });
}
await addTx({ amount: '250.50', concept: 'Despensa', account: 'Tarjeta de débito', category: 'Supermercado' });
await addTx({ amount: '80', concept: 'Taxi', account: 'Cartera', category: 'Transporte' });
await addTx({ type: 'income', amount: '1500', concept: 'Venta página web', account: 'Tarjeta de débito', category: 'Ventas', scope: 'business' });
await addTx({ type: 'transfer', amount: '1000', concept: 'Retiro cajero', from: 'Tarjeta de débito', to: 'Cartera' });
s = await st();
const bal = await page.evaluate(async () => { const C = await import('./js/core.js'); const s = window.__app.state; return { b: C.balances(s), sum: C.summary(s) }; });
const [deb, cash] = s.accounts;
assert(bal.b[deb.id] === 1000000 - 25050 + 150000 - 100000, 'saldo de tarjeta actualizado: ' + bal.b[deb.id]);
assert(bal.b[cash.id] === 50000 - 8000 + 100000, 'saldo de cartera actualizado: ' + bal.b[cash.id]);
assert(bal.sum.month.expense === 33050 && bal.sum.month.income === 150000, 'la transferencia no cuenta como gasto');
await page.waitForTimeout(1100);
const heroText = await page.textContent('.hero .big');
assert(heroText.includes('11,669.50'), 'total en pantalla: ' + heroText);

// Validación: sin monto
await page.click('.bottom-nav .fab');
await page.click('#t-save');
assert(await page.isVisible('.errors'), 'muestra error si falta el monto');
await page.click('[data-close]');

// Editar movimiento
await page.click('.tx:has-text("Taxi")');
await page.fill('#t-amount', '95');
await page.click('#t-save');
await page.waitForSelector('.overlay', { state: 'detached' });
s = await st();
assert(s.transactions.find((t) => t.concept === 'Taxi').amount === 9500, 'edición de movimiento');

// Tarjeta y cartera
await page.goto(URL + '#/tarjeta');
await page.waitForSelector('.debit-card');
await page.waitForTimeout(1100);
assert((await page.textContent('.debit-card .bal')).includes('10,249.50'), 'tarjeta muestra saldo');
assert((await page.textContent('.debit-card')).includes('4321'), 'tarjeta muestra últimos 4');
await page.screenshot({ path: `${SHOTS}/m-tarjeta.png`, fullPage: true });
await page.goto(URL + '#/cartera');
await page.waitForSelector('.wallet-svg');
await page.waitForTimeout(1100);
assert((await page.textContent('.wallet-amount')).includes('1,405.00'), 'cartera muestra efectivo');
await page.screenshot({ path: `${SHOTS}/m-cartera.png`, fullPage: true });

// Deuda: préstamo otorgado con entrega desde la tarjeta y cobro parcial en efectivo
await page.goto(URL + '#/deudas');
await page.click('#d-new');
await page.fill('#d-person', 'Ana');
await page.fill('#d-concept', 'Préstamo renta');
await page.fill('#d-original', '3000');
await page.fill('#d-dueDate', inDays(45));
await page.click('#d-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.click('[data-pay]');
await page.fill('#p-amt', '1000');
await page.selectOption('#p-acc', { index: 2 });
await page.click('#p-save');
await page.waitForSelector('.overlay', { state: 'detached' });
assert((await page.textContent('.badge.parcial')).includes('parcial'), 'estado pago parcial');
await page.screenshot({ path: `${SHOTS}/m-deudas.png`, fullPage: true });
// Sobrepago bloqueado
await page.click('[data-pay]');
await page.fill('#p-amt', '5000');
await page.click('#p-save');
assert(await page.isVisible('.errors'), 'bloquea pago mayor al pendiente');
await page.click('[data-close]');

// Inversión
await page.goto(URL + '#/inversiones');
await page.click('#i-new');
await page.fill('#n-name', 'CETES');
await page.click('#n-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.click('[data-inv="in"]');
await page.fill('#f-amt', '2000');
await page.selectOption('#f-acc', { index: 0 });
await page.click('#f-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.click('[data-inv="val"]');
await page.fill('#v-amt', '2100');
await page.click('#v-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.waitForTimeout(1100);
const invText = await page.textContent('main');
assert(invText.includes('+$100.00') && invText.includes('+5.00%'), 'rendimiento de inversión +100 (5%)');
await page.screenshot({ path: `${SHOTS}/m-inversiones.png`, fullPage: true });

const sum2 = await page.evaluate(async () => { const C = await import('./js/core.js'); return C.summary(window.__app.state); });
// banco: 1024950 - 300000 (préstamo) - 200000 (inversión) = 524950 ; efectivo 140500 + 100000 cobro = 240500 ; inversión 210000
assert(sum2.groups.bank === 524950, 'banco tras préstamo e inversión: ' + sum2.groups.bank);
assert(sum2.groups.cash === 240500, 'efectivo tras cobro: ' + sum2.groups.cash);
assert(sum2.total === 524950 + 240500 + 210000, 'total con inversión a valor actual');
assert(sum2.month.expense === 34550 && sum2.month.income === 150000, 'préstamos e inversiones no alteran ingresos/gastos');
assert(sum2.debts.receivable === 200000, 'pendiente por cobrar 2,000');

// Búsqueda
await page.goto(URL + '#/movimientos');
await page.fill('#m-q', 'despensa');
await page.waitForTimeout(500);
assert((await page.$$('.tx')).length === 1, 'búsqueda encuentra 1 movimiento');

// Análisis
await page.goto(URL + '#/analisis');
await page.waitForSelector('.vchart'); await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/m-analisis.png`, fullPage: true });
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#a-csv')]);
const rep = fs.readFileSync(await dl.path(), 'utf8');
assert(rep.includes('Gastos,345.50'), 'reporte CSV con gastos correctos');

// Respaldo: exportar
await page.goto(URL + '#/ajustes');
await page.waitForSelector('#b-export');
const [bk] = await Promise.all([page.waitForEvent('download'), page.click('#b-export')]);
const backupPath = `${SHOTS}/respaldo.json`;
await bk.saveAs(backupPath);
const backupJson = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
assert(backupJson.app === 'mis-finanzas-pwa' && backupJson.data.transactions.length === 7, 'respaldo con 7 movimientos');
await page.screenshot({ path: `${SHOTS}/m-ajustes.png`, fullPage: true });
const [csvDl] = await Promise.all([page.waitForEvent('download'), page.click('#b-csv')]);
assert(fs.readFileSync(await csvDl.path(), 'utf8').split('\r\n').length === 8, 'CSV con encabezado + 7 filas');

// Importar en "otro dispositivo" (contexto nuevo, datos vacíos)
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const p2 = await ctx2.newPage();
p2.on('pageerror', (e) => errors.push('p2: ' + e.message));
await p2.goto(URL);
const [fc] = await Promise.all([p2.waitForEvent('filechooser'), p2.click('#s-import')]);
await fc.setFiles(backupPath);
await p2.click('#im-go');
await p2.waitForSelector('.hero');
const sum3 = await p2.evaluate(async () => { const C = await import('./js/core.js'); return C.summary(window.__app.state); });
assert(JSON.stringify(sum3) === JSON.stringify(sum2), 'el otro dispositivo muestra exactamente los mismos saldos');
await p2.waitForTimeout(1500);
await p2.screenshot({ path: `${SHOTS}/d-inicio.png`, fullPage: true });
await p2.mouse.move(470, 470); await p2.waitForTimeout(400);
await p2.screenshot({ path: `${SHOTS}/d-inicio-hover.png` });
for (const r of ['tarjeta', 'cartera', 'analisis', 'deudas', 'inversiones', 'movimientos']) {
  await p2.goto(URL + '#/' + r); await p2.waitForTimeout(1300);
  await p2.screenshot({ path: `${SHOTS}/d-${r}.png`, fullPage: true });
}

// Importar sobre datos existentes: advertencia + deshacer
await p2.evaluate(() => {});
await p2.goto(URL + '#/inicio');
await p2.click('#view'); // noop
// agregar un movimiento local para que difiera
await p2.click('.sidebar [data-action="quick-add"]');
await p2.fill('#t-amount', '1');
await p2.click('[data-set="categoryId"] >> nth=0');
await p2.click('#t-save');
await p2.waitForSelector('.overlay', { state: 'detached' });
await p2.goto(URL + '#/ajustes');
const [fc2] = await Promise.all([p2.waitForEvent('filechooser'), p2.click('#b-import')]);
await fc2.setFiles(backupPath);
assert(await p2.waitForSelector('.notice:has-text("reemplazará")', { timeout: 5000 }), 'advierte antes de sobrescribir');
await p2.click('#im-go');
await p2.click('[data-ok]');
await p2.waitForTimeout(400);
assert((await p2.evaluate(() => window.__app.state.transactions.length)) === 7, 'importación reemplazó los datos');
await p2.goto(URL + '#/ajustes');
await p2.click('#b-undo');
await p2.click('[data-ok]');
await p2.waitForTimeout(400);
assert((await p2.evaluate(() => window.__app.state.transactions.length)) === 8, 'deshacer importación restaura los datos previos');

// Archivo inválido
fs.writeFileSync(`${SHOTS}/malo.json`, '{"hola":1}');
const [fc3] = await Promise.all([p2.waitForEvent('filechooser'), p2.click('#b-import')]);
await fc3.setFiles(`${SHOTS}/malo.json`);
assert(await p2.waitForSelector('.errors:has-text("no es un respaldo")', { timeout: 5000 }), 'rechaza archivo inválido');

// Persistencia tras recargar y funcionamiento sin conexión
await page.goto(URL);
await page.waitForSelector('.hero');
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); await page.waitForSelector('.hero');
await ctx.setOffline(true);
await page.reload();
await page.waitForSelector('.hero');
assert((await page.textContent('.hero .big')).length > 0, 'la app abre sin conexión y conserva datos');
await ctx.setOffline(false);

// Modo oscuro captura
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
const p3 = await ctx3.newPage();
await p3.goto(URL);
const [fc4] = await Promise.all([p3.waitForEvent('filechooser'), p3.click('#s-import')]);
await fc4.setFiles(backupPath); await p3.click('#im-go'); await p3.waitForSelector('.hero');
await p3.waitForTimeout(1300);
await p3.screenshot({ path: `${SHOTS}/m-oscuro.png`, fullPage: true });
await p3.click('.bottom-nav .fab'); await p3.waitForTimeout(300);
await p3.screenshot({ path: `${SHOTS}/m-form.png` });

// Sin desbordamiento horizontal en teléfono
for (const r of ['inicio', 'tarjeta', 'cartera', 'movimientos', 'deudas', 'inversiones', 'analisis', 'ajustes']) {
  await page.goto(URL + '#/' + r); await page.waitForTimeout(150);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(ov <= 0, `sin scroll horizontal en ${r}`);
}

await browser.close();
if (errors.length) { console.log('ERRORES:', errors); process.exit(1); }
console.log('\nTODAS LAS PRUEBAS E2E PASARON');
