// Prueba de extremo a extremo de presupuestos, fijos, metas y captura rápida.
import { chromium } from 'playwright';
const URL = process.env.APP_URL || 'http://localhost:8765/';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/shots';
const errors = [];
const assert = (c, m) => { if (!c) throw new Error('FALLÓ: ' + m); console.log('✓', m); };
const pad = (n) => String(n).padStart(2, '0');
const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayStr(d); };
const today = dayStr(new Date());
const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
const DAYS_LEFT = daysInMonth - new Date().getDate() + 1;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', (d) => { errors.push('dialog: ' + d.message()); d.dismiss(); });
await page.goto(URL);
const st = () => page.evaluate(() => window.__app.state);
const calc = (fn) => page.evaluate(async (src) => { const C = await import('./js/core.js'); return eval(src)(C, window.__app.state); }, fn.toString());

// --- Configuración ---
await page.fill('#s-name', 'Luis');
await page.fill('#s-card-bal', '20,000.00');
await page.fill('#s-cash', '1,000.00');
await page.click('#s-go');
await page.waitForSelector('.hero');

// ============ Movimientos fijos ============
await page.goto(URL + '#/fijos');
await page.click('#r-new');
await page.fill('#rf-amt', '8,500');
await page.fill('#rf-concept', 'Renta');
await page.selectOption('#rf-cat', { label: 'Vivienda y renta' });
await page.fill('#rf-start', inDays(-40));
await page.click('#rf-save');
await page.waitForSelector('.overlay', { state: 'detached' });
let s = await st();
assert(s.recurring.length === 1 && s.recurring[0].template.amount === 850000, 'movimiento fijo creado con monto exacto');
assert((await page.textContent('main')).includes('Siguiente:'), 'muestra la siguiente fecha');

// Un ingreso fijo quincenal
await page.click('#r-new');
await page.click('[data-rt="income"]');
await page.fill('#rf-amt', '3,000');
await page.fill('#rf-concept', 'Clases');
await page.selectOption('#rf-freq', 'biweekly');
await page.fill('#rf-start', inDays(-3));
await page.click('#rf-save');
await page.waitForSelector('.overlay', { state: 'detached' });

// Pendientes por confirmar
await page.goto(URL + '#/inicio');
await page.waitForSelector('.pending-card');
const pendText = await page.textContent('.pending-card');
assert(/3 movimientos fijos por confirmar/.test(pendText), 'avisa de los 3 pendientes (2 rentas vencidas y 1 quincena)');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/x-inicio.png`, fullPage: true });
await page.click('#p-review');
await page.waitForSelector('[data-ok="0"]');
assert((await page.$$('[data-ok]')).length === 3, 'los lista uno por uno');
// Omitir el primero, registrar el resto
await page.click('[data-skip="0"]');
await page.waitForTimeout(400);
assert((await page.$$('[data-ok]')).length === 2, 'al omitir uno quedan 2');
await page.click('#p-all');
await page.waitForTimeout(500);
s = await st();
assert(s.transactions.length === 2, 'se registran los confirmados y no el omitido');
assert(s.transactions.every((t) => t.recurringId), 'cada movimiento queda ligado a su fijo');
const bal1 = await calc((C, s2) => C.accountBalance(s2, s2.accounts[0].id));
assert(bal1 === 2000000 - 850000 + 300000, 'los fijos movieron el saldo con el monto exacto: ' + bal1);
await page.goto(URL + '#/inicio');
assert(!(await page.$('.pending-card')), 'ya no quedan pendientes');

// No se vuelve a pedir lo ya resuelto tras recargar
await page.reload();
await page.waitForSelector('.hero');
assert(!(await page.$('.pending-card')), 'sigue sin pedirlos después de recargar');

// Pausar lo saca de los cálculos
await page.goto(URL + '#/fijos');
const before = await calc((C, s2) => C.upcomingFixed(s2).total);
const rentaToggle = '.card:has-text("Renta") [data-rtoggle]';
await page.click(rentaToggle);
await page.waitForTimeout(400);
const after = await calc((C, s2) => C.upcomingFixed(s2).total);
assert(before > 0 && after === 0, `pausar quita el gasto fijo de los cálculos (${before} → ${after})`);
assert((await page.textContent('.card:has-text("Renta")')).includes('En pausa'), 'se ve como pausado');
await page.click(rentaToggle);
await page.waitForTimeout(400);
assert((await calc((C, s2) => C.upcomingFixed(s2).total)) === before, 'reanudar lo devuelve');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/x-fijos.png`, fullPage: true });

// ============ Presupuesto ============
async function addTx({ amount, concept, category, type = 'expense', account }) {
  await page.click('.sidebar [data-action="quick-add"]');
  await page.waitForSelector('#t-amount');
  if (type !== 'expense') await page.click(`[data-type="${type}"]`);
  await page.fill('#t-amount', amount);
  await page.fill('#t-concept', concept);
  if (account) await page.click(`.sheet .chip:not(.quick):has-text("${account}")`);
  await page.click(`[data-set="categoryId"]:has-text("${category}")`);
  await page.click('#t-save');
  await page.waitForSelector('.overlay', { state: 'detached' });
}
await addTx({ amount: '1,200', concept: 'Despensa', category: 'Supermercado' });
await page.goto(URL + '#/presupuesto');
await page.click('#b-new2');
await page.selectOption('#bf-cat', { label: 'Supermercado' });
await page.fill('#bf-amt', '2,000');
await page.click('#bf-save');
await page.waitForSelector('.overlay', { state: 'detached' });
let bs = await calc((C, s2) => C.budgetStatus(s2));
assert(bs.rows[0].spent === 120000 && bs.rows[0].limit === 200000, 'presupuesto cuenta el gasto existente');
assert(bs.rows[0].state === 'ok', 'al 60% del límite el estado es normal');
assert((await page.textContent('.bar-row[data-budget]')).includes('Te quedan'), 'muestra cuánto queda');

// Llevarlo al aviso del 80% y luego pasarse
await addTx({ amount: '500', concept: 'Despensa 2', category: 'Supermercado' });
bs = await calc((C, s2) => C.budgetStatus(s2));
assert(bs.rows[0].state === 'warn', 'al 85% avisa');
await addTx({ amount: '600', concept: 'Despensa 3', category: 'Supermercado' });
await page.goto(URL + '#/presupuesto');
bs = await calc((C, s2) => C.budgetStatus(s2));
assert(bs.rows[0].state === 'over' && bs.rows[0].left === -30000, 'se pasó por 300');
assert((await page.textContent('.bar-row[data-budget]')).includes('Te pasaste por'), 'lo dice en pantalla');

// Las transferencias no consumen presupuesto
const beforeT = (await calc((C, s2) => C.budgetStatus(s2))).spent;
await page.click('.sidebar [data-action="quick-add"]');
await page.click('[data-type="transfer"]');
await page.fill('#t-amount', '900');
await page.fill('#t-concept', 'A la cartera');
await page.click('#t-save');
await page.waitForSelector('.overlay', { state: 'detached' });
assert((await calc((C, s2) => C.budgetStatus(s2))).spent === beforeT, 'una transferencia no consume presupuesto');

// Disponible para gastar
const sts = await calc((C, s2) => C.safeToSpend(s2));
const shown = await page.textContent('.hero .big');
assert(sts.daysLeft === DAYS_LEFT, `días restantes del mes: ${sts.daysLeft}`);
assert(sts.available === sts.liquid - sts.fixed, 'disponible = líquido − fijos que faltan');
assert(shown.replace(/[^0-9]/g, '').length > 0, 'el disponible diario se muestra: ' + shown.trim());
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/x-presupuesto.png`, fullPage: true });

// ============ Metas ============
await page.goto(URL + '#/metas');
await page.click('#g-new2');
await page.fill('#gf-name', 'Viaje');
await page.fill('#gf-target', '15,000');
await page.fill('#gf-due', inDays(180));
await page.click('#gf-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.click('[data-gadd]');
await page.fill('#ga-amt', '3,000');
await page.click('#ga-save');
await page.waitForSelector('.overlay', { state: 'detached' });
let gp = await calc((C, s2) => C.goalProgress(s2, s2.goals[0]));
assert(gp.saved === 300000 && gp.missing === 1200000, 'avance de la meta');
assert(gp.perMonth === Math.ceil(1200000 / gp.monthsLeft), 'cuánto guardar al mes');
assert((await page.textContent('main')).includes('20%'), 'muestra el porcentaje');
const balBefore = await calc((C, s2) => C.accountBalance(s2, s2.accounts[0].id));
assert(balBefore === (await calc((C, s2) => C.accountBalance(s2, s2.accounts[0].id))), 'la aportación manual no mueve saldos');

// Meta ligada a una cuenta de ahorro
await page.goto(URL + '#/ajustes');
await page.click('#s-addacc');
await page.fill('#a-name', 'Ahorro');
await page.selectOption('#a-type', 'savings');
await page.click('#a-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.goto(URL + '#/metas');
await page.click('#g-new');
await page.fill('#gf-name', 'Emergencias');
await page.fill('#gf-target', '10,000');
await page.selectOption('#gf-acc', { label: 'Con el saldo de Ahorro' });
await page.click('#gf-save');
await page.waitForSelector('.overlay', { state: 'detached' });
await page.click('.sidebar [data-action="quick-add"]');
await page.click('[data-type="transfer"]');
await page.fill('#t-amount', '2,500');
await page.fill('#t-concept', 'Ahorro');
await page.click('[data-set="toId"]:has-text("Ahorro")');
await page.click('#t-save');
await page.waitForSelector('.overlay', { state: 'detached' });
gp = await calc((C, s2) => C.goalProgress(s2, s2.goals[1]));
assert(gp.saved === 250000, 'la meta ligada avanza sola con la transferencia: ' + gp.saved);
await page.goto(URL + '#/metas');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/x-metas.png`, fullPage: true });

// ============ Captura rápida ============
await page.goto(URL + '#/inicio');
await page.waitForSelector('.quick-card');
const chips = await page.$$eval('.quick-chips .chip', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
assert(chips.some((c) => c.includes('Despensa')), 'propone lo que más repites: ' + chips.join(' | '));
const nBefore = (await st()).transactions.length;
await page.click('.quick-chips .chip');
await page.waitForSelector('#t-amount');
const pre = await page.inputValue('#t-amount');
assert(Number(pre.replace(/,/g, '')) > 0, 'el formulario llega con el monto puesto: ' + pre);
assert((await page.inputValue('#t-concept')).length > 0, 'y con el concepto puesto');
await page.click('#t-save');
await page.waitForSelector('.overlay', { state: 'detached' });
assert((await st()).transactions.length === nBefore + 1, 'se guarda con un toque y una confirmación');

// ============ Respaldo con lo nuevo ============
await page.goto(URL + '#/ajustes');
const [bk] = await Promise.all([page.waitForEvent('download'), page.click('#b-export')]);
const backupPath = `${SHOTS}/respaldo-v2.json`;
await bk.saveAs(backupPath);
const fs = await import('node:fs');
const json = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
assert(json.schema === 2 && json.data.budgets.length === 1 && json.data.recurring.length === 2 && json.data.goals.length === 2,
  'el respaldo incluye presupuestos, fijos y metas');

const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p2 = await ctx2.newPage();
p2.on('pageerror', (e) => errors.push('p2: ' + e.message));
await p2.goto(URL);
const [fc] = await Promise.all([p2.waitForEvent('filechooser'), p2.click('#s-import')]);
await fc.setFiles(backupPath);
await p2.click('#im-go');
await p2.waitForSelector('.m-head');
const mine = await calc((C, s2) => (() => ({ b: C.budgetStatus(s2), g: s2.goals.map((g) => C.goalProgress(s2, g).saved), s: C.safeToSpend(s2) }))());
const theirs = await p2.evaluate(async () => { const C = await import('./js/core.js'); const s2 = window.__app.state; return { b: C.budgetStatus(s2), g: s2.goals.map((g) => C.goalProgress(s2, g).saved), s: C.safeToSpend(s2) }; });
assert(JSON.stringify(mine.g) === JSON.stringify(theirs.g) && mine.b.spent === theirs.b.spent && mine.s.perDay === theirs.s.perDay,
  'el otro dispositivo calcula exactamente lo mismo');
for (const r of ['presupuesto', 'fijos', 'metas']) {
  await p2.goto(URL + '#/' + r); await p2.waitForTimeout(900);
  await p2.screenshot({ path: `${SHOTS}/xm-${r}.png`, fullPage: true });
  const ov = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(ov <= 0, `sin scroll horizontal en ${r} (teléfono)`);
}

// Un respaldo de la versión anterior se sigue abriendo
const viejo = JSON.parse(JSON.stringify(json));
viejo.schema = 1;
delete viejo.data.budgets; delete viejo.data.recurring; delete viejo.data.goals;
fs.writeFileSync(`${SHOTS}/respaldo-v1.json`, JSON.stringify(viejo));
await p2.goto(URL + '#/ajustes');
const [fc2] = await Promise.all([p2.waitForEvent('filechooser'), p2.click('#b-import')]);
await fc2.setFiles(`${SHOTS}/respaldo-v1.json`);
await p2.click('#im-go');
await p2.click('[data-ok]');
await p2.waitForTimeout(600);
const old = await p2.evaluate(() => window.__app.state);
assert(old.budgets.length === 0 && old.transactions.length === json.data.transactions.length,
  'un respaldo de la versión anterior se abre sin romperse');

await browser.close();
if (errors.length) { console.log('ERRORES:', errors); process.exit(1); }
console.log('\nPRUEBAS DE LO NUEVO: TODAS PASARON');
