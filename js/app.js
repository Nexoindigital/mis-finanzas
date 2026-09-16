import * as C from './core.js';
import * as DB from './db.js';
import { esc, $, $$, icon, toast, openModal, closeAllModals, confirmDialog, barList, download, shareOrDownload, categoryIcon, columnChart, animateNumbers, bindTilt, wavesSVG, walletSVG, scenerySVG } from './ui.js';

export const APP_VERSION = '1.1.0';
let S = null;                 // estado completo en memoria
const ui = {                  // estado de la interfaz (no se guarda)
  period: { ym: C.ymOf(C.todayStr()), custom: false, from: '', to: '' },
  cardId: null, cashId: null, debtTab: 'receivable',
  txFilters: { q: '', type: '', accountId: '', categoryId: '', scope: '', method: '', from: '', to: '' }, txLimit: 150,
  analysisScope: '', homeYm: C.ymOf(C.todayStr()), lastRoute: null,
};
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('mis-finanzas') : null;

// ================= Persistencia =================
async function save() {
  await DB.set('state', S);
  channel && channel.postMessage('changed');
}
async function mutate(fn, msg) {
  const backup = structuredClone(S);
  try {
    fn(S);
    await save();
    msg && toast(msg);
  } catch (e) {
    S = backup;
    console.error(e);
    alert('No se pudo guardar el cambio: ' + (e.message || e));
  }
  render();
}

// ================= Formato =================
const cur = () => S.settings.currency;
const digits = () => C.minorDigits(cur());
const fmt = (m) => C.formatMoney(m, cur(), S.settings.locale);
const fmtShort = (m) => C.formatMoney(m, cur(), S.settings.locale, { notation: Math.abs(m) >= 100000000 ? 'compact' : 'standard' });
const money = (m, key, { sign = false, cls = '' } = {}) => `<span class="num ${cls}" data-count="${m}"${key ? ` data-key="${key}"` : ''}${sign ? ' data-sign="1"' : ''}>${countFmt(m, sign)}</span>`;
const countFmt = (m, sign) => (sign ? (m > 0 ? '+' : m < 0 ? '−' : '') : m < 0 ? '−' : '') + esc(C.formatMoney(Math.abs(m), cur(), S.settings.locale)) + `<span class="cur">${esc(cur())}</span>`;
const signed = (m) => (m > 0 ? '+' : m < 0 ? '−' : '') + fmt(Math.abs(m));
const acc = (id) => S.accounts.find((a) => a.id === id);
const accName = (id) => acc(id)?.name || '(cuenta eliminada)';
const cat = (id) => S.categories.find((c) => c.id === id);
const catName = (id) => cat(id)?.name || 'Sin categoría';
const activeAccounts = (filter = () => true) => S.accounts.filter((a) => !a.archived && filter(a));
const accColor = (a) => a.color || ({ debit: '#1d4d40', cash: '#8a5a2b', credit: '#b0413e', savings: '#3c7a8c', investment: '#6b4fa3', other: '#6d746f' }[a.type]);
const dateLabel = (d) => {
  const today = C.todayStr();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d === today) return 'Hoy';
  if (d === C.todayStr(y)) return 'Ayer';
  const [yy, mm, dd] = d.split('-').map(Number);
  return new Date(yy, mm - 1, dd).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: yy === new Date().getFullYear() ? undefined : 'numeric' });
};
const shortDate = (d) => { if (!d) return '—'; const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); };
const periodRange = () => ui.period.custom && ui.period.from && ui.period.to ? [ui.period.from, ui.period.to] : C.monthRange(ui.period.ym);
const periodLabel = () => ui.period.custom ? `${shortDate(periodRange()[0])} – ${shortDate(periodRange()[1])}` : cap(C.monthName(ui.period.ym));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ================= Navegación =================
const NAV = [
  ['inicio', 'Resumen', 'home'], ['tarjeta', 'Tarjeta', 'card'], ['cartera', 'Cartera', 'wallet'],
  ['movimientos', 'Movimientos', 'list'], ['deudas', 'Deudas y préstamos', 'debt'], ['inversiones', 'Inversiones', 'invest'],
  ['analisis', 'Análisis', 'chart'], ['ajustes', 'Ajustes y respaldo', 'gear'],
];
const route = () => (location.hash.replace(/^#\/?/, '') || 'inicio').split('?')[0];
function go(r) { if (route() === r) render(); else location.hash = '#/' + r; }

function renderNav() {
  const r = route();
  $('#side-nav').innerHTML = NAV.map(([id, label, ic]) => `<button data-go="${id}" class="${r === id ? 'active' : ''}">${icon(ic)}<span>${label}</span></button>`).join('');
  const inMore = !['inicio', 'movimientos', 'analisis'].includes(r);
  const b = (id, label, ic) => `<button data-go="${id}" class="${r === id ? 'active' : ''}">${icon(ic)}${label}</button>`;
  $('#bottom-nav').innerHTML = `${b('inicio', 'Inicio', 'home')}${b('movimientos', 'Movimientos', 'swap')}
    <button class="fab" data-action="quick-add" aria-label="Registrar movimiento">${icon('plus')}</button>
    ${b('analisis', 'Análisis', 'chart')}
    <button data-action="more" class="${inMore ? 'active' : ''}">${icon('more')}Más</button>`;
}

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { closeAllModals(); go(g.dataset.go); return; }
  const a = e.target.closest('[data-action]');
  if (!a) return;
  const act = a.dataset.action;
  if (act === 'quick-add') txForm();
  if (act === 'more') openModal('Más secciones', `<div class="stack stagger">${NAV.filter(([id]) => !['inicio', 'movimientos', 'analisis'].includes(id)).map(([id, label, ic]) =>
    `<button class="btn block" style="justify-content:flex-start" data-go="${id}">${icon(ic, 'width="20" height="20"')} ${label}</button>`).join('')}</div>`);
  if (act === 'edit-tx') { const t = S.transactions.find((x) => x.id === a.dataset.id); t && txForm(t); }
});

// ================= Render principal =================
function render() {
  if (!S) return;
  if (!S.settings.setupDone) { renderSetup(); return; }
  document.documentElement.dataset.theme = S.settings.theme === 'auto' ? '' : S.settings.theme;
  renderNav();
  const v = $('#view');
  const changed = ui.lastRoute !== route();
  ui.lastRoute = route();
  const views = { inicio: viewHome, tarjeta: viewCard, cartera: viewWallet, movimientos: viewTx, deudas: viewDebts, inversiones: viewInvest, analisis: viewAnalysis, ajustes: viewSettings };
  (views[route()] || viewHome)(v);
  enhance(v, changed);
}

function enhance(v, changed) {
  if (changed) { v.classList.remove('view-enter'); void v.offsetWidth; v.classList.add('view-enter'); }
  else v.classList.remove('view-enter');
  $$('.tx-list', v).forEach((ul) => $$('.tx', ul).forEach((li, i) => li.style.setProperty('--i', Math.min(i, 12))));
  if (!changed) $$('.tx', v).forEach((li) => li.style.animation = 'none');
  $$('.stagger', v).forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
  animateNumbers(v, countFmt);
  bindTilt(v);
  $$('.wallet-svg', v).forEach((w) => w.addEventListener('click', () => w.classList.toggle('open')));
}
window.addEventListener('hashchange', () => { render(); $('#view').focus({ preventScroll: true }); window.scrollTo(0, 0); });

// ================= Configuración inicial =================
function renderSetup() {
  $('#bottom-nav').innerHTML = ''; $('#side-nav').innerHTML = '';
  const v = $('#view');
  v.innerHTML = `<div style="max-width:560px;margin:0 auto" class="stack">
    <div class="welcome">${wavesSVG('wvw')}<div class="small" style="opacity:.8;letter-spacing:.12em;text-transform:uppercase">Bienvenido</div><h1>Mis finanzas</h1>
      <div style="opacity:.9">Buenas decisiones, una vida más libre. Tus datos se guardan solo en este dispositivo; nunca se pide una contraseña bancaria.</div></div>
    <div class="card stack">
      <h2>Configura tu app</h2>
      <label class="field">Tu nombre (opcional)<input id="s-name" autocomplete="given-name"></label>
      <label class="field">Moneda<select id="s-cur">${C.CURRENCIES.map(([c, n]) => `<option value="${c}" ${c === 'MXN' ? 'selected' : ''}>${c} — ${n}</option>`).join('')}</select></label>
      <div class="info">La moneda define el símbolo y los decimales. Podrás agregar más cuentas después.</div>
      <label class="field">Nombre de tu tarjeta de débito<input id="s-card" value="Tarjeta de débito"></label>
      <div class="form-grid">
        <label class="field">Saldo actual en la tarjeta<input id="s-card-bal" inputmode="decimal" placeholder="0.00"></label>
        <label class="field">Últimos 4 dígitos (opcional)<input id="s-last4" inputmode="numeric" maxlength="4" placeholder="1234"></label>
      </div>
      <label class="field">Efectivo que tienes ahora en tu cartera<input id="s-cash" inputmode="decimal" placeholder="0.00"></label>
      <div id="s-err"></div>
      <button class="btn primary block" id="s-go">Comenzar</button>
    </div>
    <div class="card stack">
      <h2>¿Ya usas la app en otro dispositivo?</h2>
      <p class="muted" style="margin:0">Importa el respaldo (.json) que exportaste en tu otro dispositivo.</p>
      <button class="btn block" id="s-import">${icon('upload', 'width="18" height="18"')} Importar respaldo</button>
    </div></div>`;
  $('#s-import').onclick = () => pickImport();
  $('#s-go').onclick = async () => {
    const currency = $('#s-cur').value, d = C.minorDigits(currency);
    const cb = $('#s-card-bal').value.trim() ? C.parseMoney($('#s-card-bal').value, d) : 0;
    const cash = $('#s-cash').value.trim() ? C.parseMoney($('#s-cash').value, d) : 0;
    const last4 = $('#s-last4').value.trim();
    const errs = [];
    if (cb === null) errs.push('El saldo de la tarjeta no es un número válido.');
    if (cash === null || cash < 0) errs.push('El efectivo no es un número válido.');
    if (last4 && !/^\d{4}$/.test(last4)) errs.push('Escribe solo los últimos 4 dígitos.');
    if (errs.length) { $('#s-err').innerHTML = `<div class="errors">${errs.map(esc).join('<br>')}</div>`; return; }
    S.settings.currency = currency;
    S.settings.name = $('#s-name').value.trim();
    S.accounts.push(C.makeAccount({ name: $('#s-card').value.trim() || 'Tarjeta de débito', type: 'debit', initialBalance: cb, last4 }));
    S.accounts.push(C.makeAccount({ name: 'Cartera', type: 'cash', initialBalance: cash }));
    S.settings.setupDone = true;
    await save();
    DB.requestPersistence();
    location.hash = '#/inicio';
    render();
  };
}

// ================= Componentes compartidos =================
function txIcon(t) { return t.type === 'transfer' ? 'swap' : (t.type === 'income' || t.type === 'loan_in') ? 'down' : 'up'; }

function flowLabel(t, delta, account) {
  if (t.type === 'transfer') {
    const o = acc(delta < 0 ? t.toId : t.fromId);
    const ot = o?.type;
    if (delta < 0) return account.type === 'cash' ? (ot === 'investment' ? 'Aportación a inversión' : 'Depósito al banco') : ot === 'cash' ? 'Retiro de efectivo' : ot === 'investment' ? 'Aportación a inversión' : ot === 'credit' ? 'Pago de tarjeta de crédito' : 'Transferencia enviada';
    return account.type === 'cash' ? (ot === 'investment' ? 'Retiro de inversión' : 'Retiro del banco') : ot === 'cash' ? 'Depósito en efectivo' : ot === 'investment' ? 'Retiro de inversión' : 'Transferencia recibida';
  }
  if (t.type === 'loan_in') return t.debtRole === 'payment' ? 'Cobro de préstamo' : 'Préstamo recibido';
  if (t.type === 'loan_out') return t.debtRole === 'payment' ? 'Pago de préstamo' : 'Préstamo otorgado';
  if (account.type === 'cash') return t.type === 'income' ? 'Efectivo recibido' : 'Gasto en efectivo';
  if (t.type === 'income') return 'Depósito / ingreso';
  return t.method === 'Domiciliación' ? 'Pago domiciliado' : t.method === 'Transferencia' ? 'Pago por transferencia' : 'Compra / pago';
}

function txRow(t, { delta = null, account = null } = {}) {
  let amt, cls, sub;
  if (delta !== null) {
    amt = signed(delta); cls = delta > 0 ? 'pos' : 'neg';
    sub = [flowLabel(t, delta, account), t.categoryId ? catName(t.categoryId) : '', t.time].filter(Boolean).join(' · ');
  } else if (t.type === 'transfer') {
    amt = fmt(t.amount); cls = 'neu';
    sub = `${accName(t.fromId)} → ${accName(t.toId)} · ${t.time || ''}`;
  } else {
    const plus = t.type === 'income' || t.type === 'loan_in';
    amt = (plus ? '+' : '−') + fmt(t.amount); cls = plus ? 'pos' : 'neg';
    sub = [t.type.startsWith('loan') ? C.TX_TYPES[t.type] : catName(t.categoryId), accName(t.accountId), t.time].filter(Boolean).join(' · ');
  }
  const scope = t.scope === 'business' ? ' <span class="badge business">Negocio</span>' : '';
  return `<li class="tx" data-action="edit-tx" data-id="${esc(t.id)}" role="button" tabindex="0">
    <div class="ico ${t.type}">${icon((t.categoryId && categoryIcon(catName(t.categoryId))) || (t.type === 'transfer' ? 'swap' : t.type.startsWith('loan') ? 'debt' : acc(t.accountId)?.type === 'cash' ? 'cash' : txIcon(t)))}</div>
    <div style="min-width:0"><div class="t1">${esc(t.concept || C.TX_TYPES[t.type])}${scope}</div><div class="t2">${esc(sub)}</div></div>
    <div class="amt num ${cls}">${amt}${t.type === 'transfer' && delta === null ? '<small>entre tus cuentas</small>' : ''}</div></li>`;
}

function groupedList(items, rowFn) {
  if (!items.length) return '<div class="empty">No hay movimientos en este periodo.</div>';
  let html = '<ul class="tx-list">', last = '';
  for (const it of items) {
    const d = (it.tx || it).date;
    if (d !== last) { html += `<li class="tx-day">${esc(dateLabel(d))}</li>`; last = d; }
    html += rowFn(it);
  }
  return html + '</ul>';
}

function periodPicker(onChange) {
  const html = `<div class="row no-print">
    <button class="btn sm" data-p="prev" aria-label="Mes anterior">‹</button>
    <b style="min-width:150px;text-align:center">${esc(periodLabel())}</b>
    <button class="btn sm" data-p="next" aria-label="Mes siguiente">›</button>
    <button class="btn sm ${ui.period.custom ? 'primary' : ''}" data-p="custom">Fechas…</button>
  </div>`;
  const bind = (root) => {
    $$('[data-p]', root).forEach((b) => b.onclick = () => {
      const p = b.dataset.p;
      if (p === 'prev' || p === 'next') { ui.period.custom = false; ui.period.ym = C.addMonths(ui.period.ym, p === 'prev' ? -1 : 1); onChange(); }
      if (p === 'custom') {
        const [f, t] = periodRange();
        openModal('Elegir periodo', `<div class="stack"><div class="form-grid">
          <label class="field">Desde<input type="date" id="pf" value="${f}"></label>
          <label class="field">Hasta<input type="date" id="pt" value="${t}"></label></div>
          <div class="row"><button class="btn" id="pm">Volver a vista mensual</button><button class="btn primary" id="pok" style="flex:1">Aplicar</button></div></div>`, {
          onMount(body, close) {
            $('#pok', body).onclick = () => {
              const from = $('#pf', body).value, to = $('#pt', body).value;
              if (!C.isValidDate(from) || !C.isValidDate(to) || from > to) { toast('Revisa las fechas'); return; }
              Object.assign(ui.period, { custom: true, from, to }); close(); onChange();
            };
            $('#pm', body).onclick = () => { ui.period.custom = false; close(); onChange(); };
          },
        });
      }
    });
  };
  return { html, bind };
}

// ================= Resumen =================
function cardHTML(a, bal, { link = true } = {}) {
  const custom = a.color && a.color.toLowerCase() !== '#1d4d40';
  const style = custom ? `style="--c1:${esc(shade(a.color, -0.55))};--c2:${esc(a.color)}"` : '';
  return `<div class="card-stack tilt" data-tilt="14"><div class="debit-card" ${style} ${link ? `data-go="tarjeta" role="link" aria-label="Ver tarjeta ${esc(a.name)}"` : ''}>
    ${wavesSVG('wv-' + a.id.slice(0, 6))}<div class="shine"></div>
    <div class="top"><span>${esc(a.bank || a.name)}</span>
      <svg class="contactless" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8 8.5a5 5 0 0 1 0 7M11.5 6a9 9 0 0 1 0 12M15 3.5a13 13 0 0 1 0 17"/></svg></div>
    <div><div class="chipimg"></div><div class="kind">Débito</div></div>
    <div>
      <div class="digits">•••• •••• ${esc(a.last4 || '····')}</div>
      <div class="bal">${money(bal, 'card-' + a.id)}</div>
    </div></div></div>`;
}

function viewHome(v) {
  const s = C.summary(S);
  const today = C.todayStr();
  const recent = C.sortTx(S.transactions).slice(0, 6);
  const hasData = S.transactions.length > 0;
  const lastB = S.settings.lastBackupAt ? new Date(S.settings.lastBackupAt) : null;
  const backupDue = hasData && (!lastB || (Date.now() - lastB) > 7 * 864e5);
  // Comparación contra el cierre del mes anterior
  const prevEnd = C.monthRange(C.addMonths(C.ymOf(today), -1))[1];
  const prevBal = C.balances(S, prevEnd);
  const prevTotal = S.accounts.reduce((t, a) => t + (prevBal[a.id] || 0), 0);
  const trend = prevTotal > 0 && S.transactions.some((t) => t.date <= prevEnd) ? (s.total - prevTotal) / prevTotal : null;
  const card = activeAccounts((a) => a.type === 'debit')[0];
  const wallet = activeAccounts((a) => a.type === 'cash')[0];
  const [mf, mt] = C.monthRange(C.ymOf(today));
  const cf = card ? C.accountFlows(S, card.id, mf, mt) : null;
  const wf = wallet ? C.accountFlows(S, wallet.id, mf, mt) : null;
  const walletBal = wallet ? C.accountBalance(S, wallet.id) : 0;
  const series = C.monthlySeries(S, ui.homeYm, 6).map((m) => ({ key: m.ym, label: C.monthName(m.ym, true), value: m.expense }));
  const monthOpts = Array.from({ length: 12 }, (_, i) => C.addMonths(C.ymOf(today), -i));
  const first = (S.settings.name || '').trim();
  const initial = first ? first[0].toUpperCase() : '$';
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';

  v.innerHTML = `
    <div class="m-head only-mobile">
      <div class="avatar">${esc(initial)}</div>
      <div><h1>${first ? `Hola, ${esc(first)}` : hello}</h1><div class="small muted">Disciplina hoy, más mañana.</div></div>
      <button class="icon-btn" data-go="ajustes" aria-label="Ajustes">${icon('gear')}</button>
    </div>
    <div class="page-head only-desktop">
      <div><h1>Mis finanzas</h1><div class="sub">${first ? `${hello}, ${esc(first)}. ` : ''}Aquí tienes el panorama de tus finanzas.</div></div>
      <div class="quote">Hoy es un gran día para avanzar.</div>
    </div>
    ${backupDue ? `<div class="notice banner" style="margin-bottom:16px"><span>${lastB ? 'Han pasado más de 7 días desde tu último respaldo.' : 'Aún no has hecho un respaldo de tus datos.'}</span><button class="btn sm" id="h-backup">Respaldar ahora</button></div>` : ''}
    <div class="stack">
      <div class="card hero">
        <div class="grow">
          <div class="label">Saldo total</div>
          <div class="big">${money(s.total, 'total')}</div>
        </div>
        ${trend !== null ? `<div class="trend"><b class="${trend < 0 ? 'down' : ''}">${icon(trend < 0 ? 'arrowDown' : 'trendUp')}${trend >= 0 ? '+' : '−'}${Math.abs(trend * 100).toFixed(Math.abs(trend) < .1 ? 1 : 0)}%</b><span>vs. cierre del mes anterior</span></div>` : ''}
        <button class="btn primary big cta" data-action="quick-add"><span class="plus">${icon('plus')}</span>Registrar movimiento</button>
        <div class="hero-chips">
          <span class="pill"><span class="dot" style="background:#1d4d40"></span>Bancos ${fmt(s.groups.bank)}</span>
          <span class="pill"><span class="dot" style="background:#8a5a2b"></span>Efectivo ${fmt(s.groups.cash)}</span>
          <span class="pill"><span class="dot" style="background:#6b4fa3"></span>Inversiones ${fmt(s.groups.investments)}</span>
          ${s.groups.credit ? `<span class="pill"><span class="dot" style="background:#b0413e"></span>Crédito ${fmt(s.groups.credit)}</span>` : ''}
        </div>
        ${scenerySVG()}
      </div>

      <div class="grid g-home">
        ${card ? `
        <div class="card lift only-desktop">
          <h2>Tarjeta de débito</h2><span class="chev">${icon('chev')}</span>
          <div class="panel-split">
            <div class="card-stage">${cardHTML(card, C.accountBalance(S, card.id))}</div>
            <div class="flow-list">
              <div class="flow"><div class="fi in">${icon('arrowDown')}</div><div><div class="fl">Entradas del mes</div><div class="fv pos">${money(cf.inflow, 'cin', { sign: true })}</div></div></div>
              <div class="flow"><div class="fi out">${icon('arrowUp')}</div><div><div class="fl">Salidas del mes</div><div class="fv neg">${money(-cf.outflow, 'cout', { sign: true })}</div></div></div>
            </div>
          </div>
        </div>
        <div class="mini-card only-mobile" data-go="tarjeta">
          ${wavesSVG('wvm')}
          <div class="row between"><span class="small" style="opacity:.85">Tarjeta de débito</span>${icon('chev', 'width="18" height="18"')}</div>
          <div class="row" style="margin-top:14px;gap:14px"><div class="chipimg" style="width:38px;height:28px"></div><span class="small" style="letter-spacing:.14em">•••• ${esc(card.last4 || '····')}</span></div>
          <div class="bal" style="margin-top:6px">${money(C.accountBalance(S, card.id), 'mcard')}</div>
        </div>` : `<div class="card empty">Agrega tu tarjeta de débito en Ajustes.</div>`}

        ${wallet ? `
        <div class="card lift link only-desktop" data-go="cartera">
          <h2>Mi efectivo</h2><span class="chev">${icon('chev')}</span>
          <div class="wallet-panel">
            <div class="wallet-stage">${walletSVG({ bills: walletBal > 0, uid: 'hw' })}</div>
            <div>
              <div class="muted">Saldo en cartera</div>
              <div class="wallet-amount"><div class="big">${money(walletBal, 'wallet')}</div></div>
              <div class="small muted" style="margin-top:8px">Este mes: <span class="pos">+${fmt(wf.inflow)}</span> · <span class="neg">−${fmt(wf.outflow)}</span></div>
              <div class="wallet-quote">“El control también está en lo simple.”</div>
            </div>
          </div>
        </div>
        <div class="card lift only-mobile mini-wallet" data-go="cartera">
          ${walletSVG({ bills: walletBal > 0, uid: 'mw' })}
          <div style="flex:1"><div class="small muted">Mi efectivo</div><div class="serif" style="font-size:1.5rem">${money(walletBal, 'mwallet')}</div></div>
          ${icon('chev', 'width="18" height="18" style="color:var(--muted)"')}
        </div>` : ''}
      </div>

      <div class="grid g-home">
        <div class="card">
          <div class="row between" style="margin-bottom:6px"><h2 style="margin:0">Gastos del mes</h2>
            <select class="select-inline" id="h-month" aria-label="Mes">${monthOpts.map((m) => `<option value="${m}" ${m === ui.homeYm ? 'selected' : ''}>${esc(cap(C.monthName(m, true)))} ${m.slice(0, 4)}</option>`).join('')}</select></div>
          <div style="padding:26px 0 30px">${columnChart(series, (m) => fmtShort(m).replace(/\.00$/, ''), { currentKey: ui.homeYm, tipFn: (it) => fmt(it.value) })}</div>
        </div>
        <div class="card">
          <div class="row between"><h2 style="margin:0">Movimientos recientes</h2><button class="linkbtn" data-go="movimientos">Ver todos ${icon('chev')}</button></div>
          ${recent.length ? `<ul class="tx-list">${recent.map((t) => txRow(t, { compact: true })).join('')}</ul>` : `<div class="empty">Aún no registras movimientos.<br><br><button class="btn primary" data-action="quick-add">Registrar el primero</button></div>`}
        </div>
      </div>

      <div class="grid g2">
        <div class="card"><div class="row between"><h2 style="margin:0">Mis cuentas</h2><button class="linkbtn" data-go="ajustes">Administrar ${icon('chev')}</button></div>
          <div class="stagger">${s.byAccount.map(({ account: a, value }) => `<div class="list-item">
            <div class="row" style="gap:10px;min-width:0"><span class="acc-dot" style="background:${esc(accColor(a))}"></span>
            <div style="min-width:0"><div style="font-weight:600">${esc(a.name)}</div><div class="small muted">${esc(C.ACCOUNT_TYPES[a.type])}${a.last4 ? ' · •••• ' + esc(a.last4) : ''}</div></div></div>
            <span class="serif ${value < 0 ? 'neg' : ''}" style="font-size:1.1rem">${fmt(value)}</span></div>`).join('')}</div>
        </div>
        <div class="card lift link" data-go="deudas"><h2>Deudas y préstamos</h2><span class="chev">${icon('chev')}</span>
          <div class="grid g2" style="gap:10px">
            <div class="stat"><div class="label">Me deben</div><div class="value pos">${money(s.debts.receivable, 'rec')}</div></div>
            <div class="stat"><div class="label">Debo</div><div class="value neg">${money(s.debts.payable, 'pay')}</div></div>
          </div>
          <div class="small muted" style="margin-top:12px">Patrimonio estimado (incluye deudas): <b class="num" style="color:var(--text)">${fmt(s.net)}</b></div>
          ${s.debts.overdue ? `<div class="notice" style="margin-top:10px">${s.debts.overdue} ${s.debts.overdue === 1 ? 'deuda vencida' : 'deudas vencidas'}</div>` : ''}
        </div>
      </div>
      <div class="grid g3">
        <div class="card stat"><div class="label">Ingresos del mes</div><div class="value pos">${money(s.month.income, 'minc')}</div></div>
        <div class="card stat"><div class="label">Gastos del mes</div><div class="value neg">${money(s.month.expense, 'mexp')}</div></div>
        <div class="card stat"><div class="label">Balance del mes</div><div class="value ${s.month.balance < 0 ? 'neg' : 'pos'}">${money(s.month.balance, 'mbal', { sign: true })}</div></div>
      </div>
    </div>`;
  const b = $('#h-backup', v); b && (b.onclick = exportBackup);
  $('#h-month', v).onchange = (e) => { ui.homeYm = e.target.value; render(); };
}

// ================= Tarjeta de débito =================
function viewCard(v) {
  const cards = activeAccounts((a) => a.type === 'debit');
  if (!cards.length) {
    v.innerHTML = `<div class="page-head"><h1>Tarjeta de débito</h1></div><div class="card empty">No tienes tarjetas de débito.<br><br><button class="btn primary" id="c-new">Agregar tarjeta</button></div>`;
    $('#c-new').onclick = () => accountForm(null, 'debit');
    return;
  }
  if (!cards.find((c) => c.id === ui.cardId)) ui.cardId = cards[0].id;
  const a = acc(ui.cardId);
  const bal = C.accountBalance(S, a.id);
  const [from, to] = periodRange();
  const f = C.accountFlows(S, a.id, from, to);
  const pp = periodPicker(() => render());
  v.innerHTML = `
    <div class="page-head"><h1>Tarjeta de débito</h1>${pp.html}</div>
    ${cards.length > 1 ? `<div class="chips-wrap" style="margin-bottom:12px">${cards.map((c) => `<button class="chip ${c.id === a.id ? 'on' : ''}" data-card="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    <div class="grid g2" style="align-items:start">
      <div class="stack">
        <div class="card-stage">${cardHTML(a, bal, { link: false })}</div>
        <div class="grid g3 g-auto stagger">
          <div class="card stat lift"><div class="flow"><div class="fi in">${icon('arrowDown')}</div><div><div class="label">Entró</div><div class="value pos">${money(f.inflow, 'cv-in')}</div></div></div></div>
          <div class="card stat lift"><div class="flow"><div class="fi out">${icon('arrowUp')}</div><div><div class="label">Salió</div><div class="value neg">${money(f.outflow, 'cv-out')}</div></div></div></div>
          <div class="card stat lift"><div class="label">Neto del periodo</div><div class="value ${f.net < 0 ? 'neg' : 'pos'}">${money(f.net, 'cv-net', { sign: true })}</div></div>
        </div>
        <div class="grid g2">
          <button class="btn primary" data-q="expense">Registrar compra / pago</button>
          <button class="btn" data-q="income">Registrar depósito</button>
          <button class="btn" data-q="withdraw">Retirar efectivo</button>
          <button class="btn" data-q="transfer">Transferir</button>
        </div>
        <button class="btn sm ghost" id="c-edit">Editar datos de la tarjeta</button>
      </div>
      <div class="card"><h2>Movimientos · ${esc(periodLabel())}</h2>${groupedList(f.list, (x) => txRow(x.tx, { delta: x.delta, account: a }))}</div>
    </div>`;
  pp.bind(v);
  $$('[data-card]', v).forEach((b) => b.onclick = () => { ui.cardId = b.dataset.card; render(); });
  $('#c-edit', v).onclick = () => accountForm(a);
  bindQuick(v, a);
}

function bindQuick(v, a) {
  const cash = activeAccounts((x) => x.type === 'cash')[0];
  const bank = activeAccounts((x) => x.type === 'debit')[0];
  $$('[data-q]', v).forEach((b) => b.onclick = () => {
    const q = b.dataset.q;
    if (q === 'expense' || q === 'income') txForm(null, { type: q, accountId: a.id });
    if (q === 'transfer') txForm(null, { type: 'transfer', fromId: a.id });
    if (q === 'withdraw') txForm(null, { type: 'transfer', fromId: a.id, toId: cash?.id, method: 'Retiro en cajero', concept: 'Retiro de efectivo' });
    if (q === 'frombank') txForm(null, { type: 'transfer', fromId: bank?.id, toId: a.id, method: 'Retiro en cajero', concept: 'Retiro de efectivo' });
    if (q === 'tobank') txForm(null, { type: 'transfer', fromId: a.id, toId: bank?.id, method: 'Depósito', concept: 'Depósito en efectivo' });
  });
}

function shade(hex, amt) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ================= Cartera =================
function viewWallet(v) {
  const wallets = activeAccounts((a) => a.type === 'cash');
  if (!wallets.length) {
    v.innerHTML = `<div class="page-head"><h1>Cartera</h1></div><div class="card empty">No tienes una cuenta de efectivo.<br><br><button class="btn primary" id="w-new">Agregar cartera</button></div>`;
    $('#w-new').onclick = () => accountForm(null, 'cash');
    return;
  }
  if (!wallets.find((c) => c.id === ui.cashId)) ui.cashId = wallets[0].id;
  const a = acc(ui.cashId);
  const bal = C.accountBalance(S, a.id);
  const [from, to] = periodRange();
  const f = C.accountFlows(S, a.id, from, to);
  const pp = periodPicker(() => render());
  v.innerHTML = `
    <div class="page-head"><h1>Cartera</h1>${pp.html}</div>
    ${wallets.length > 1 ? `<div class="chips-wrap" style="margin-bottom:12px">${wallets.map((c) => `<button class="chip ${c.id === a.id ? 'on' : ''}" data-w="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    <div class="grid g2" style="align-items:start">
      <div class="stack">
        <div class="card">
          <div class="wallet-stage" style="padding:10px 0 4px">${walletSVG({ bills: bal > 0, uid: 'wv' })}</div>
          <div class="wallet-amount" style="text-align:center"><div class="muted small">Efectivo en ${esc(a.name)}</div><div class="big ${bal < 0 ? 'neg' : ''}">${money(bal, 'wv-' + a.id)}</div>
          <div class="small muted">Toca la cartera para abrirla</div>
          ${bal < 0 ? '<div class="notice small">El saldo en efectivo es negativo: revisa si falta registrar un retiro o un ingreso.</div>' : ''}</div>
        </div>
        <div class="grid g3 g-auto stagger">
          <div class="card stat lift"><div class="flow"><div class="fi in">${icon('arrowDown')}</div><div><div class="label">Recibí</div><div class="value pos">${money(f.inflow, 'wv-in')}</div></div></div></div>
          <div class="card stat lift"><div class="flow"><div class="fi out">${icon('arrowUp')}</div><div><div class="label">Gasté / saqué</div><div class="value neg">${money(f.outflow, 'wv-out')}</div></div></div></div>
          <div class="card stat lift"><div class="label">Neto del periodo</div><div class="value ${f.net < 0 ? 'neg' : 'pos'}">${money(f.net, 'wv-net', { sign: true })}</div></div>
        </div>
        <div class="grid g2">
          <button class="btn primary" data-q="expense">Gasto en efectivo</button>
          <button class="btn" data-q="income">Recibí efectivo</button>
          <button class="btn" data-q="frombank">Retiré del banco</button>
          <button class="btn" data-q="tobank">Deposité al banco</button>
        </div>
      </div>
      <div class="card"><h2>Historial · ${esc(periodLabel())}</h2>${groupedList(f.list, (x) => txRow(x.tx, { delta: x.delta, account: a }))}</div>
    </div>`;
  pp.bind(v);
  $$('[data-w]', v).forEach((b) => b.onclick = () => { ui.cashId = b.dataset.w; render(); });
  bindQuick(v, a);
}

// ================= Formulario de movimiento =================
function txForm(existing = null, preset = {}) {
  const isEdit = !!existing;
  const lastAcc = S.settings.lastAccountId && acc(S.settings.lastAccountId) && !acc(S.settings.lastAccountId).archived && acc(S.settings.lastAccountId).type !== 'investment' ? S.settings.lastAccountId : null;
  const spendable = activeAccounts((a) => a.type !== 'investment');
  const allAcc = activeAccounts();
  if (!spendable.length) { toast('Primero agrega una cuenta en Ajustes'); go('ajustes'); return; }
  const f = existing ? structuredClone(existing) : {
    type: 'expense', amount: null, concept: '', scope: 'personal', categoryId: null,
    accountId: lastAcc || spendable[0].id, fromId: null, toId: null,
    date: C.todayStr(), time: C.nowTime(), method: null, notes: '', ...preset,
  };
  // Asegura que cuentas archivadas usadas en una edición sigan visibles
  const withCur = (list, ids) => { const out = [...list]; ids.forEach((id) => { const a = acc(id); if (a && !out.includes(a)) out.push(a); }); return out; };
  let methodTouched = isEdit || !!preset.method;
  const linked = !!f.debtId;
  if (!f.method) f.method = f.type === 'transfer' ? 'Transferencia' : C.defaultMethodFor(acc(f.accountId)?.type);
  if (f.type === 'transfer') { f.fromId ||= spendable[0].id; if (!f.toId || f.toId === f.fromId) f.toId = allAcc.find((a) => a.id !== f.fromId)?.id || null; }

  const body = () => {
    const kind = f.type === 'income' ? 'income' : 'expense';
    const cats = S.categories.filter((c) => c.kind === kind);
    const isLoan = f.type === 'loan_in' || f.type === 'loan_out';
    const accChips = (list, key) => `<div class="chips-wrap">${list.map((a) => `<button type="button" class="chip ${f[key] === a.id ? 'on' : ''}" data-set="${key}" data-val="${a.id}"><span class="dot" style="background:${esc(accColor(a))}"></span>${esc(a.name)}</button>`).join('')}</div>`;
    return `<div class="stack">
      ${linked ? `<div class="info">Movimiento ligado a una deuda o préstamo (${esc(C.TX_TYPES[f.type])}). Puedes corregir monto, fecha y cuenta.</div>` : `
      <div class="seg" role="tablist">
        <button type="button" class="expense ${f.type === 'expense' ? 'on' : ''}" data-type="expense">Gasto</button>
        <button type="button" class="income ${f.type === 'income' ? 'on' : ''}" data-type="income">Ingreso</button>
        <button type="button" class="transfer ${f.type === 'transfer' ? 'on' : ''}" data-type="transfer">Transferencia</button>
      </div>`}
      <input class="amount-input num" id="t-amount" inputmode="decimal" placeholder="0.00" aria-label="Monto" value="${f.amount ? C.minorToInput(f.amount, digits()) : ''}">
      <label class="field">Concepto<input id="t-concept" value="${esc(f.concept)}" placeholder="${f.type === 'transfer' ? 'Ej. Retiro en cajero' : 'Ej. Despensa, gasolina, venta…'}" maxlength="120"></label>
      ${f.type === 'transfer' ? `
        <div class="field"><span class="muted small"><b>Desde</b></span>${accChips(withCur(allAcc, [f.fromId]), 'fromId')}</div>
        <div class="field"><span class="muted small"><b>Hacia</b></span>${accChips(withCur(allAcc, [f.toId]), 'toId')}</div>
        <div class="info">Las transferencias entre tus cuentas no cuentan como gasto ni ingreso. Hacia una inversión = aportación; desde una inversión = retiro.</div>
      ` : `
        <div class="seg"><button type="button" class="${f.scope === 'personal' ? 'on' : ''}" data-scope="personal">Personal</button><button type="button" class="${f.scope === 'business' ? 'on' : ''}" data-scope="business">Negocio</button></div>
        <div class="field"><span class="muted small"><b>${f.type === 'income' || f.type === 'loan_in' ? 'Entró a' : 'Pagué con'}</b></span>${accChips(withCur(spendable, [f.accountId]), 'accountId')}</div>
        ${isLoan ? '' : `<div class="field"><span class="muted small"><b>Categoría</b></span><div class="chips-wrap">${cats.map((c) => `<button type="button" class="chip ${f.categoryId === c.id ? 'on' : ''}" data-set="categoryId" data-val="${c.id}"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</button>`).join('')}</div></div>`}
      `}
      <div class="form-grid">
        <label class="field">Fecha<input type="date" id="t-date" value="${esc(f.date)}"></label>
        <label class="field">Hora<input type="time" id="t-time" value="${esc(f.time || '')}"></label>
      </div>
      <details ${f.notes || (isEdit && f.type !== 'transfer') ? 'open' : ''}><summary>Más detalles (método de pago, notas)</summary>
        <div class="stack" style="margin-top:10px">
          <label class="field">Método de pago<select id="t-method">${C.METHODS.map((m) => `<option ${m === f.method ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
          <label class="field">Notas<textarea id="t-notes" maxlength="1000">${esc(f.notes || '')}</textarea></label>
        </div></details>
      <div id="t-err"></div>
      <div class="row">
        ${isEdit ? '<button type="button" class="btn danger" id="t-del">Eliminar</button>' : ''}
        <button type="button" class="btn primary" id="t-save" style="flex:1">${isEdit ? 'Guardar cambios' : 'Guardar'}</button>
      </div>
      ${!isEdit ? '<button type="button" class="btn ghost sm" id="t-save-more">Guardar y registrar otro</button>' : ''}
    </div>`;
  };

  const readInputs = (root) => {
    const amtEl = $('#t-amount', root);
    if (amtEl) { f._amountText = amtEl.value; }
    f.concept = $('#t-concept', root)?.value ?? f.concept;
    f.date = $('#t-date', root)?.value ?? f.date;
    f.time = $('#t-time', root)?.value ?? f.time;
    f.notes = $('#t-notes', root)?.value ?? f.notes;
    const m = $('#t-method', root); if (m) f.method = m.value;
  };

  openModal(isEdit ? 'Editar movimiento' : 'Registrar movimiento', '<div id="txf"></div>', {
    onMount(root, close) {
      const host = $('#txf', root);
      const draw = () => {
        host.innerHTML = body();
        if (f._amountText !== undefined) $('#t-amount', host).value = f._amountText;
        $('#t-method', host).onchange = () => { methodTouched = true; };
        $$('[data-type]', host).forEach((b) => b.onclick = () => {
          readInputs(host);
          const prev = f.type; f.type = b.dataset.type;
          if (f.type === 'transfer') {
            f.fromId = (acc(f.accountId) ? f.accountId : spendable[0].id);
            f.toId = allAcc.find((a) => a.id !== f.fromId)?.id || null;
            if (!methodTouched) f.method = 'Transferencia';
          } else {
            if (prev === 'transfer') f.accountId = spendable.find((a) => a.id === f.fromId)?.id || spendable[0].id;
            if (prev !== f.type) f.categoryId = null;
            if (!methodTouched) f.method = f.type === 'income' && acc(f.accountId)?.type !== 'cash' ? 'Transferencia' : C.defaultMethodFor(acc(f.accountId)?.type);
          }
          draw();
        });
        $$('[data-scope]', host).forEach((b) => b.onclick = () => { readInputs(host); f.scope = b.dataset.scope; draw(); });
        $$('[data-set]', host).forEach((b) => b.onclick = () => {
          readInputs(host);
          const k = b.dataset.set; f[k] = b.dataset.val;
          if (k === 'accountId' && !methodTouched) f.method = f.type === 'income' && acc(f.accountId)?.type !== 'cash' ? 'Transferencia' : C.defaultMethodFor(acc(f.accountId)?.type);
          if (k === 'toId' || k === 'fromId') {
            const from = acc(f.fromId), to = acc(f.toId);
            if (!methodTouched && from && to) f.method = from.type === 'debit' && to.type === 'cash' ? 'Retiro en cajero' : from.type === 'cash' && to.type !== 'cash' ? 'Depósito' : 'Transferencia';
          }
          draw();
        });
        const doSave = async (again) => {
          readInputs(host);
          const amount = C.parseMoney(f._amountText ?? '', digits());
          const tx = {
            id: existing?.id || C.newId(), type: f.type, amount, concept: (f.concept || '').trim(),
            date: f.date, time: f.time || '', method: f.method, notes: (f.notes || '').trim(),
            scope: f.type === 'transfer' ? (existing?.scope || 'personal') : f.scope,
            categoryId: f.type === 'income' || f.type === 'expense' ? f.categoryId : null,
            accountId: f.type === 'transfer' ? null : f.accountId,
            fromId: f.type === 'transfer' ? f.fromId : null, toId: f.type === 'transfer' ? f.toId : null,
            debtId: existing?.debtId || null, debtRole: existing?.debtRole || null,
            createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
          };
          const errors = amount === null ? ['Escribe un monto válido (ej. 250 o 1,250.50).'] : C.validateTx(S, tx);
          if ((tx.type === 'income' || tx.type === 'expense') && !tx.categoryId) errors.push('Elige una categoría.');
          if (errors.length) { $('#t-err', host).innerHTML = `<div class="errors">${errors.map(esc).join('<br>')}</div>`; return; }
          if (!tx.concept) tx.concept = tx.categoryId ? catName(tx.categoryId) : (tx.type === 'transfer' ? `${accName(tx.fromId)} → ${accName(tx.toId)}` : C.TX_TYPES[tx.type]);
          if (tx.type === 'expense' && acc(tx.accountId)?.type === 'cash' && C.accountBalance(S, tx.accountId) - (existing && existing.accountId === tx.accountId ? -existing.amount : 0) - tx.amount < 0) {
            toast('Aviso: el efectivo quedará en negativo');
          }
          await mutate((st) => {
            if (isEdit) st.transactions = st.transactions.map((x) => (x.id === tx.id ? tx : x));
            else st.transactions.push(tx);
            if (tx.accountId) st.settings.lastAccountId = tx.accountId;
          }, isEdit ? 'Movimiento actualizado' : 'Movimiento guardado');
          if (again) { f._amountText = ''; f.concept = ''; f.notes = ''; f.time = C.nowTime(); draw(); $('#t-amount', host).focus(); }
          else close();
        };
        $('#t-save', host).onclick = () => doSave(false);
        const more = $('#t-save-more', host); more && (more.onclick = () => doSave(true));
        const del = $('#t-del', host);
        del && (del.onclick = async () => {
          const ok = await confirmDialog('Eliminar movimiento', `¿Eliminar <b>${esc(existing.concept)}</b> por <b>${fmt(existing.amount)}</b>? Los saldos se recalcularán.${existing.debtId ? '<br><br>Este movimiento es un pago/entrega de una deuda; la deuda se actualizará.' : ''}`, { okText: 'Eliminar', danger: true });
          if (!ok) return;
          await mutate((st) => { st.transactions = st.transactions.filter((x) => x.id !== existing.id); }, 'Movimiento eliminado');
          close();
        });
      };
      draw();
      if (!isEdit) setTimeout(() => $('#t-amount', host)?.focus(), 60);
    },
  });
}

// ================= Movimientos =================
function viewTx(v) {
  const F = ui.txFilters;
  const list = C.sortTx(S.transactions.filter((t) => C.matchesFilters(t, F)));
  let inc = 0, exp = 0;
  for (const t of list) { if (t.type === 'income') inc += t.amount; if (t.type === 'expense') exp += t.amount; }
  const opt = (val, label, sel) => `<option value="${esc(val)}" ${val === sel ? 'selected' : ''}>${esc(label)}</option>`;
  const shown = list.slice(0, ui.txLimit);
  const anyFilter = Object.values(F).some(Boolean);
  v.innerHTML = `
    <div class="page-head"><h1>Movimientos</h1>
      <div class="row"><button class="btn sm" id="m-csv">${icon('download', 'width="16" height="16"')} Exportar CSV</button><button class="btn primary sm" data-action="quick-add">＋ Nuevo</button></div></div>
    <div class="card stack" style="margin-bottom:14px">
      <label class="field"><span class="row" style="gap:6px">${icon('search', 'width="16" height="16"')} Buscar</span><input id="m-q" type="search" placeholder="Concepto, nota o monto" value="${esc(F.q)}"></label>
      <details ${anyFilter && !(Object.keys(F).filter((k) => F[k]).join() === 'q') ? 'open' : ''}><summary>Filtros</summary>
      <div class="form-grid" style="margin-top:10px">
        <label class="field">Tipo<select data-f="type">${opt('', 'Todos', F.type)}${Object.entries(C.TX_TYPES).map(([k, l]) => opt(k, l, F.type)).join('')}</select></label>
        <label class="field">Cuenta<select data-f="accountId">${opt('', 'Todas', F.accountId)}${S.accounts.map((a) => opt(a.id, a.name, F.accountId)).join('')}</select></label>
        <label class="field">Categoría<select data-f="categoryId">${opt('', 'Todas', F.categoryId)}${S.categories.map((c) => opt(c.id, c.name, F.categoryId)).join('')}</select></label>
        <label class="field">Ámbito<select data-f="scope">${opt('', 'Personal y negocio', F.scope)}${opt('personal', 'Personal', F.scope)}${opt('business', 'Negocio', F.scope)}</select></label>
        <label class="field">Método<select data-f="method">${opt('', 'Todos', F.method)}${C.METHODS.map((m) => opt(m, m, F.method)).join('')}</select></label>
        <div></div>
        <label class="field">Desde<input type="date" data-f="from" value="${esc(F.from)}"></label>
        <label class="field">Hasta<input type="date" data-f="to" value="${esc(F.to)}"></label>
      </div>
      <button class="btn sm" id="m-clear" style="margin-top:10px">Limpiar filtros</button></details>
      <div class="row small muted"><span>${list.length} movimientos</span><span>·</span><span class="pos">Ingresos ${fmt(inc)}</span><span>·</span><span class="neg">Gastos ${fmt(exp)}</span></div>
    </div>
    <div class="card" id="m-list">${groupedList(shown, (t) => txRow(t))}
      ${list.length > shown.length ? `<div style="text-align:center;margin-top:10px"><button class="btn" id="m-more">Ver más (${list.length - shown.length} restantes)</button></div>` : ''}</div>`;
  let timer;
  $('#m-q', v).oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { F.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#m-q'); q.focus(); q.setSelectionRange(pos, pos); }, 250); };
  $$('[data-f]', v).forEach((el) => el.onchange = () => { F[el.dataset.f] = el.value; ui.txLimit = 150; render(); });
  $('#m-clear', v).onclick = () => { Object.keys(F).forEach((k) => F[k] = ''); render(); };
  const more = $('#m-more', v); more && (more.onclick = () => { ui.txLimit += 300; render(); });
  $('#m-csv', v).onclick = () => shareOrDownload(`movimientos-${C.todayStr()}.csv`, C.transactionsToCSV(S, list), 'text/csv;charset=utf-8');
}

// ================= Deudas y préstamos =================
const STATUS_LABEL = { pendiente: 'Pendiente', parcial: 'Pago parcial', pagada: 'Liquidada', vencida: 'Vencida' };
function viewDebts(v) {
  const tab = ui.debtTab;
  const totals = C.debtTotals(S);
  const list = S.debts.filter((d) => d.direction === tab).map((d) => ({ d, i: C.debtInfo(S, d) }))
    .sort((a, b) => (a.i.status === 'pagada') - (b.i.status === 'pagada') || (a.d.dueDate || '9999').localeCompare(b.d.dueDate || '9999'));
  v.innerHTML = `
    <div class="page-head"><h1>Deudas y préstamos</h1><button class="btn primary sm" id="d-new">＋ Nuevo registro</button></div>
    <div class="grid g2" style="margin-bottom:14px">
      <div class="card stat"><div class="label">Me deben (pendiente)</div><div class="value num pos">${fmt(totals.receivable)}</div></div>
      <div class="card stat"><div class="label">Debo (pendiente)</div><div class="value num neg">${fmt(totals.payable)}</div></div>
    </div>
    <div class="seg" style="margin-bottom:14px"><button class="${tab === 'receivable' ? 'on' : ''}" data-tab="receivable">Me deben</button><button class="${tab === 'payable' ? 'on' : ''}" data-tab="payable">Debo</button></div>
    <div class="grid g2">${list.length ? list.map(({ d, i }) => `
      <div class="card stack" style="gap:10px">
        <div class="row between"><div style="min-width:0"><div style="font-weight:700">${esc(d.person)}</div><div class="small muted">${esc(d.concept || '')}</div></div>
          <span class="badge ${i.status}">${STATUS_LABEL[i.status]}</span></div>
        <div class="row small"><span class="badge">${d.kind === 'loan' ? 'Préstamo de dinero' : (tab === 'receivable' ? 'Cuenta por cobrar' : 'Cuenta por pagar')}</span>${d.scope === 'business' ? '<span class="badge business">Negocio</span>' : ''}</div>
        <div class="progress" aria-label="Avance"><i style="width:${Math.min(100, (i.paid / d.original) * 100)}%"></i></div>
        <div class="grid g3 small">
          <div><div class="muted">Original</div><b class="num">${fmt(d.original)}</b></div>
          <div><div class="muted">${tab === 'receivable' ? 'Cobrado' : 'Pagado'}</div><b class="num">${fmt(i.paid)}</b></div>
          <div><div class="muted">Pendiente</div><b class="num ${i.pending ? (tab === 'receivable' ? 'pos' : 'neg') : ''}">${fmt(i.pending)}</b></div>
        </div>
        <div class="small muted">Desde ${shortDate(d.date)} · Vence ${d.dueDate ? shortDate(d.dueDate) : 'sin fecha'}</div>
        <div class="row">
          ${i.pending ? `<button class="btn primary sm" data-pay="${d.id}">${tab === 'receivable' ? 'Registrar cobro' : 'Registrar pago'}</button>` : ''}
          <button class="btn sm" data-detail="${d.id}">Detalle (${i.payments.length})</button>
          <button class="btn sm" data-edit="${d.id}">Editar</button>
        </div>
      </div>`).join('') : `<div class="card empty">${tab === 'receivable' ? 'Nadie te debe dinero registrado.' : 'No tienes deudas registradas.'}</div>`}</div>`;
  $('#d-new', v).onclick = () => debtForm(null);
  $$('[data-tab]', v).forEach((b) => b.onclick = () => { ui.debtTab = b.dataset.tab; render(); });
  $$('[data-pay]', v).forEach((b) => b.onclick = () => debtPaymentForm(S.debts.find((d) => d.id === b.dataset.pay)));
  $$('[data-edit]', v).forEach((b) => b.onclick = () => debtForm(S.debts.find((d) => d.id === b.dataset.edit)));
  $$('[data-detail]', v).forEach((b) => b.onclick = () => debtDetail(S.debts.find((d) => d.id === b.dataset.detail)));
}

function accountSelect(id, selected, { allowNone = false, noneLabel = '', filter = (a) => a.type !== 'investment' } = {}) {
  return `<select id="${id}">${allowNone ? `<option value="">${esc(noneLabel)}</option>` : ''}${activeAccounts(filter).map((a) => `<option value="${a.id}" ${a.id === selected ? 'selected' : ''}>${esc(a.name)} (${fmt(C.accountBalance(S, a.id))})</option>`).join('')}</select>`;
}

function debtForm(existing) {
  const d = existing ? structuredClone(existing) : { id: C.newId(), direction: ui.debtTab, kind: 'loan', person: '', concept: '', original: 0, date: C.todayStr(), dueDate: '', scope: 'personal', categoryId: null, notes: '', manualPayments: [], createdAt: new Date().toISOString() };
  const principal = existing ? C.debtInfo(S, existing).principalTx : null;
  openModal(existing ? 'Editar registro' : 'Nueva deuda o préstamo', '<div id="dfh"></div>', {
    onMount(root, close) {
      const host = $('#dfh', root);
      const keep = {};
      const read = () => ['person', 'concept', 'original', 'date', 'dueDate', 'notes', 'acc', 'cat'].forEach((k) => { const el = $('#d-' + k, host); if (el) keep[k] = el.value; });
      const draw = () => {
        const rec = d.direction === 'receivable';
        const cats = S.categories.filter((c) => c.kind === (rec ? 'income' : 'expense'));
        host.innerHTML = `<div class="stack">
          <div class="seg"><button class="${rec ? 'on' : ''}" data-dir="receivable">Me deben</button><button class="${!rec ? 'on' : ''}" data-dir="payable">Yo debo</button></div>
          <div class="seg"><button class="${d.kind === 'loan' ? 'on' : ''}" data-kind="loan">Préstamo de dinero</button><button class="${d.kind === 'bill' ? 'on' : ''}" data-kind="bill">Cuenta pendiente</button></div>
          <div class="info">${d.kind === 'loan'
            ? (rec ? 'Prestaste dinero. Entregarlo y recibir los pagos mueve tus cuentas, pero no cuenta como gasto ni ingreso.' : 'Te prestaron dinero. Recibirlo y pagarlo mueve tus cuentas, pero no cuenta como ingreso ni gasto.')
            : (rec ? 'Alguien te debe por una venta o servicio. Cada cobro se registra como ingreso.' : 'Algo que debes pagar (servicio, compra, factura). Cada pago se registra como gasto.')}</div>
          <label class="field">${rec ? 'Persona o entidad que te debe' : 'Persona o entidad a quien debes'}<input id="d-person" value="${esc(keep.person ?? d.person)}" maxlength="80"></label>
          <label class="field">Concepto<input id="d-concept" value="${esc(keep.concept ?? d.concept)}" maxlength="120" placeholder="Ej. préstamo para renta"></label>
          <div class="form-grid">
            <label class="field">Monto original<input id="d-original" inputmode="decimal" value="${esc(keep.original ?? (d.original ? C.minorToInput(d.original, digits()) : ''))}"></label>
            <label class="field">Fecha<input type="date" id="d-date" value="${esc(keep.date ?? d.date)}"></label>
            <label class="field">Vencimiento (opcional)<input type="date" id="d-dueDate" value="${esc(keep.dueDate ?? d.dueDate ?? '')}"></label>
            <label class="field">Ámbito<select id="d-scope"><option value="personal">Personal</option><option value="business" ${d.scope === 'business' ? 'selected' : ''}>Negocio</option></select></label>
          </div>
          ${d.kind === 'bill' ? `<label class="field">Categoría para ${rec ? 'el ingreso' : 'el gasto'}<select id="d-cat">${cats.map((c) => `<option value="${c.id}" ${c.id === (keep.cat ?? d.categoryId) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
          ${d.kind === 'loan' && !existing ? `<label class="field">${rec ? '¿De qué cuenta salió el dinero?' : '¿A qué cuenta entró el dinero?'}
            ${accountSelect('d-acc', keep.acc, { allowNone: true, noneLabel: 'No mover ninguna cuenta (ya estaba registrado)' })}</label>` : ''}
          ${principal ? `<div class="info">La entrega inicial está registrada en ${esc(accName(principal.accountId))}. Si cambias el monto original, también se corregirá ese movimiento.</div>` : ''}
          <label class="field">Notas<textarea id="d-notes">${esc(keep.notes ?? d.notes ?? '')}</textarea></label>
          <div id="d-err"></div>
          <div class="row">${existing ? '<button class="btn danger" id="d-del">Eliminar</button>' : ''}<button class="btn primary" id="d-save" style="flex:1">Guardar</button></div>
        </div>`;
        if (!existing) { const s = $('#d-acc', host); if (s && keep.acc === undefined) s.value = activeAccounts((a) => a.type !== 'investment')[0]?.id || ''; }
        $$('[data-dir]', host).forEach((b) => b.onclick = () => { read(); d.direction = b.dataset.dir; keep.cat = undefined; draw(); });
        $$('[data-kind]', host).forEach((b) => b.onclick = () => { read(); d.kind = b.dataset.kind; draw(); });
        $('#d-save', host).onclick = async () => {
          read();
          const original = C.parseMoney(keep.original, digits());
          const errs = [];
          if (!keep.person.trim()) errs.push('Escribe la persona o entidad.');
          if (!original || original <= 0) errs.push('Escribe un monto original válido.');
          if (!C.isValidDate(keep.date)) errs.push('Fecha inválida.');
          if (keep.dueDate && !C.isValidDate(keep.dueDate)) errs.push('Fecha de vencimiento inválida.');
          if (existing && original && original < C.debtInfo(S, existing).paid) errs.push('El monto original no puede ser menor que lo ya pagado.');
          if (errs.length) { $('#d-err', host).innerHTML = `<div class="errors">${errs.join('<br>')}</div>`; return; }
          Object.assign(d, { person: keep.person.trim(), concept: keep.concept.trim(), original, date: keep.date, dueDate: keep.dueDate || '', notes: keep.notes.trim(), scope: $('#d-scope', host).value, categoryId: d.kind === 'bill' ? keep.cat || null : null, updatedAt: new Date().toISOString() });
          await mutate((st) => {
            if (existing) {
              st.debts = st.debts.map((x) => (x.id === d.id ? d : x));
              st.transactions.forEach((t) => { if (t.debtId === d.id && t.debtRole === 'principal') { t.amount = d.original; t.updatedAt = d.updatedAt; } });
            } else {
              st.debts.push(d);
              if (d.kind === 'loan' && keep.acc) st.transactions.push(C.debtPrincipalTx(d, { date: d.date, time: C.nowTime(), accountId: keep.acc }));
            }
          }, 'Registro guardado');
          ui.debtTab = d.direction;
          close();
        };
        const del = $('#d-del', host);
        del && (del.onclick = async () => {
          const n = S.transactions.filter((t) => t.debtId === d.id).length;
          const ok = await confirmDialog('Eliminar registro', `¿Eliminar el registro de <b>${esc(d.person)}</b>?${n ? `<br><br>Tiene ${n} movimiento(s) ligados. Se conservarán en tus movimientos (tus saldos no cambian); si también quieres quitarlos, elimínalos desde Movimientos.` : ''}`, { okText: 'Eliminar', danger: true });
          if (!ok) return;
          await mutate((st) => {
            st.debts = st.debts.filter((x) => x.id !== d.id);
            st.transactions.forEach((t) => { if (t.debtId === d.id) { t.debtId = null; t.debtRole = null; t.notes = [t.notes, `(Deuda eliminada: ${d.person})`].filter(Boolean).join(' '); } });
          }, 'Registro eliminado');
          close();
        });
      };
      draw();
    },
  });
}

function debtPaymentForm(debt) {
  const info = C.debtInfo(S, debt);
  const rec = debt.direction === 'receivable';
  const cats = S.categories.filter((c) => c.kind === (rec ? 'income' : 'expense'));
  openModal(rec ? `Cobro de ${debt.person}` : `Pago a ${debt.person}`, `<div class="stack">
    <div class="info">Pendiente: <b class="num">${fmt(info.pending)}</b>. ${debt.kind === 'loan' ? 'Este movimiento no cuenta como ingreso ni gasto.' : (rec ? 'Se registrará como ingreso.' : 'Se registrará como gasto.')}</div>
    <input class="amount-input num" id="p-amt" inputmode="decimal" value="${C.minorToInput(info.pending, digits())}" aria-label="Monto">
    <div class="form-grid">
      <label class="field">Fecha<input type="date" id="p-date" value="${C.todayStr()}"></label>
      <label class="field">Hora<input type="time" id="p-time" value="${C.nowTime()}"></label>
    </div>
    <label class="field">${rec ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'}${accountSelect('p-acc', S.settings.lastAccountId, { allowNone: true, noneLabel: 'Ninguna: solo anotar el pago (no mueve saldos)' })}</label>
    ${debt.kind === 'bill' ? `<label class="field">Categoría<select id="p-cat">${cats.map((c) => `<option value="${c.id}" ${c.id === debt.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    <label class="field">Nota<input id="p-note" maxlength="200"></label>
    <div id="p-err"></div>
    <button class="btn primary" id="p-save">Guardar</button></div>`, {
    onMount(root, close) {
      const s = $('#p-acc', root); if (s && !S.settings.lastAccountId) s.selectedIndex = 1;
      $('#p-save', root).onclick = async () => {
        const amount = C.parseMoney($('#p-amt', root).value, digits());
        const date = $('#p-date', root).value, time = $('#p-time', root).value;
        const accountId = $('#p-acc', root).value;
        const errs = [];
        if (!amount || amount <= 0) errs.push('Monto inválido.');
        else if (amount > info.pending) errs.push(`El monto supera lo pendiente (${fmt(info.pending)}). Si hubo intereses, registra la diferencia como ${rec ? 'ingreso' : 'gasto'} aparte.`);
        if (!C.isValidDate(date)) errs.push('Fecha inválida.');
        if (errs.length) { $('#p-err', root).innerHTML = `<div class="errors">${errs.join('<br>')}</div>`; return; }
        const note = $('#p-note', root).value.trim();
        await mutate((st) => {
          if (accountId) {
            st.transactions.push(C.debtPaymentTx(debt, { amount, date, time, accountId, categoryId: $('#p-cat', root)?.value, notes: note }));
            st.settings.lastAccountId = accountId;
          } else {
            const d = st.debts.find((x) => x.id === debt.id);
            (d.manualPayments ||= []).push({ id: C.newId(), date, time, amount, note });
          }
        }, 'Pago registrado');
        close();
      };
    },
  });
}

function debtDetail(debt) {
  const info = C.debtInfo(S, debt);
  openModal(`Detalle · ${debt.person}`, `<div class="stack">
    <div class="grid g3 small">
      <div><div class="muted">Original</div><b class="num">${fmt(debt.original)}</b></div>
      <div><div class="muted">Pagado</div><b class="num">${fmt(info.paid)}</b></div>
      <div><div class="muted">Pendiente</div><b class="num">${fmt(info.pending)}</b></div>
    </div>
    ${debt.notes ? `<div class="info">${esc(debt.notes)}</div>` : ''}
    ${info.principalTx ? `<div class="list-item"><span>Entrega inicial · ${shortDate(info.principalTx.date)} · ${esc(accName(info.principalTx.accountId))}</span><button class="btn sm" data-action="edit-tx" data-id="${info.principalTx.id}">Ver</button></div>` : ''}
    <h2 style="margin-top:6px">Pagos</h2>
    ${info.payments.length ? info.payments.map((p) => `<div class="list-item"><div><b class="num">${fmt(p.amount)}</b><div class="small muted">${shortDate(p.date)} · ${p.txId ? esc(accName(p.accountId)) : 'Sin mover cuentas'}${p.note ? ' · ' + esc(p.note) : ''}</div></div>
      ${p.txId ? `<button class="btn sm" data-action="edit-tx" data-id="${p.txId}">Editar</button>` : `<button class="btn sm danger" data-delman="${p.id}">Quitar</button>`}</div>`).join('') : '<div class="empty small">Sin pagos todavía.</div>'}
  </div>`, {
    onMount(root, close) {
      $$('[data-delman]', root).forEach((b) => b.onclick = async () => {
        await mutate((st) => { const d = st.debts.find((x) => x.id === debt.id); d.manualPayments = d.manualPayments.filter((p) => p.id !== b.dataset.delman); }, 'Pago eliminado');
        close();
      });
    },
  });
}

// ================= Inversiones =================
function viewInvest(v) {
  const invs = S.accounts.filter((a) => a.type === 'investment' && !a.archived).map((a) => C.investmentSummary(S, a.id));
  const tot = invs.reduce((s, i) => ({ c: s.c + i.netContributed, v: s.v + i.value }), { c: 0, v: 0 });
  const pct = (p) => (p === null ? '—' : (p >= 0 ? '+' : '') + (p * 100).toFixed(2) + '%');
  v.innerHTML = `
    <div class="page-head"><h1>Inversiones</h1><button class="btn primary sm" id="i-new">＋ Nueva inversión</button></div>
    <div class="grid g3" style="margin-bottom:14px">
      <div class="card stat"><div class="label">Dinero aportado (neto)</div><div class="value num">${fmt(tot.c)}</div></div>
      <div class="card stat"><div class="label">Valor actual estimado</div><div class="value num">${fmt(tot.v)}</div></div>
      <div class="card stat"><div class="label">Ganancia / pérdida estimada</div><div class="value num ${tot.v - tot.c < 0 ? 'neg' : 'pos'}">${signed(tot.v - tot.c)}</div><div class="small muted">${pct(tot.c > 0 ? (tot.v - tot.c) / tot.c : null)}</div></div>
    </div>
    <div class="info" style="margin-bottom:14px">Aportar o retirar se registra como <b>transferencia</b> entre tus cuentas, no como gasto. La ganancia es una estimación: valor actual que tú actualizas − dinero aportado neto.</div>
    <div class="grid g2">${invs.length ? invs.map((i) => `
      <div class="card stack" style="gap:10px">
        <div class="row between"><div><div style="font-weight:700">${esc(i.account.name)}</div><div class="small muted">${esc(i.account.bank || 'Inversión')}</div></div><span class="badge invest">${pct(i.pct)}</span></div>
        <div class="grid g3 small">
          <div><div class="muted">Aportado neto</div><b class="num">${fmt(i.netContributed)}</b></div>
          <div><div class="muted">Valor actual</div><b class="num">${fmt(i.value)}</b></div>
          <div><div class="muted">Rendimiento</div><b class="num ${i.gain < 0 ? 'neg' : 'pos'}">${signed(i.gain)}</b></div>
        </div>
        <div class="small muted">Total aportado ${fmt(i.contributed)} · retirado ${fmt(i.withdrawn)} · ${i.lastValuation ? 'valor actualizado el ' + shortDate(i.lastValuation.date) : 'sin valuación: se usa lo aportado'}</div>
        <div class="row">
          <button class="btn primary sm" data-inv="in" data-id="${i.account.id}">Aportar</button>
          <button class="btn sm" data-inv="out" data-id="${i.account.id}">Retirar</button>
          <button class="btn sm" data-inv="val" data-id="${i.account.id}">Actualizar valor</button>
          <button class="btn sm ghost" data-inv="hist" data-id="${i.account.id}">Historial</button>
        </div>
      </div>`).join('') : '<div class="card empty">Aún no registras inversiones.</div>'}</div>`;
  $('#i-new', v).onclick = () => investmentForm();
  $$('[data-inv]', v).forEach((b) => b.onclick = () => {
    const id = b.dataset.id, k = b.dataset.inv;
    if (k === 'in') investFlowForm(id, true);
    if (k === 'out') investFlowForm(id, false);
    if (k === 'val') valuationForm(id);
    if (k === 'hist') investHistory(id);
  });
}

function investmentForm() {
  openModal('Nueva inversión', `<div class="stack">
    <label class="field">Nombre<input id="n-name" placeholder="Ej. CETES, fondo, acciones" maxlength="60"></label>
    <label class="field">Institución (opcional)<input id="n-bank" maxlength="60"></label>
    <label class="field">¿Cuánto tenías invertido antes de usar la app? (dinero aportado)<input id="n-init" inputmode="decimal" placeholder="0.00"></label>
    <label class="field">Valor actual (opcional)<input id="n-val" inputmode="decimal" placeholder="Si lo dejas vacío, se usa lo aportado"></label>
    <div class="info">Para invertir dinero nuevo desde tu tarjeta o efectivo, crea la inversión y después usa “Aportar”.</div>
    <div id="n-err"></div><button class="btn primary" id="n-save">Crear</button></div>`, {
    onMount(root, close) {
      $('#n-save', root).onclick = async () => {
        const name = $('#n-name', root).value.trim();
        const init = $('#n-init', root).value.trim() ? C.parseMoney($('#n-init', root).value, digits()) : 0;
        const val = $('#n-val', root).value.trim() ? C.parseMoney($('#n-val', root).value, digits()) : null;
        const errs = [];
        if (!name) errs.push('Escribe un nombre.');
        if (init === null || init < 0) errs.push('Monto aportado inválido.');
        if ($('#n-val', root).value.trim() && (val === null || val < 0)) errs.push('Valor actual inválido.');
        if (errs.length) { $('#n-err', root).innerHTML = `<div class="errors">${errs.join('<br>')}</div>`; return; }
        const a = C.makeAccount({ name, type: 'investment', initialBalance: init, bank: $('#n-bank', root).value.trim() });
        await mutate((st) => {
          st.accounts.push(a);
          if (val !== null) st.valuations.push({ id: C.newId(), accountId: a.id, date: C.todayStr(), time: C.nowTime(), value: val, note: 'Valor inicial', createdAt: new Date().toISOString() });
        }, 'Inversión creada');
        close();
      };
    },
  });
}

function investFlowForm(invId, isIn) {
  const inv = acc(invId);
  const max = isIn ? null : C.investmentSummary(S, invId).value;
  openModal(`${isIn ? 'Aportar a' : 'Retirar de'} ${inv.name}`, `<div class="stack">
    <input class="amount-input num" id="f-amt" inputmode="decimal" placeholder="0.00" aria-label="Monto">
    <label class="field">${isIn ? 'Desde la cuenta' : 'Hacia la cuenta'}${accountSelect('f-acc', S.settings.lastAccountId)}</label>
    <div class="form-grid"><label class="field">Fecha<input type="date" id="f-date" value="${C.todayStr()}"></label><label class="field">Hora<input type="time" id="f-time" value="${C.nowTime()}"></label></div>
    <label class="field">Nota<input id="f-note" maxlength="200"></label>
    ${!isIn ? `<div class="info">Valor actual estimado: ${fmt(max)}. Si el retiro incluye ganancias, primero actualiza el valor.</div>` : ''}
    <div id="f-err"></div><button class="btn primary" id="f-save">Guardar</button></div>`, {
    onMount(root, close) {
      $('#f-save', root).onclick = async () => {
        const amount = C.parseMoney($('#f-amt', root).value, digits());
        const other = $('#f-acc', root).value;
        const tx = { id: C.newId(), type: 'transfer', amount, concept: `${isIn ? 'Aportación a' : 'Retiro de'} ${inv.name}`, date: $('#f-date', root).value, time: $('#f-time', root).value,
          method: 'Transferencia', notes: $('#f-note', root).value.trim(), scope: 'personal', categoryId: null, accountId: null,
          fromId: isIn ? other : invId, toId: isIn ? invId : other, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        const errs = amount === null ? ['Monto inválido.'] : C.validateTx(S, tx);
        if (!isIn && amount > max) errs.push('El retiro supera el valor actual estimado. Actualiza el valor primero.');
        if (errs.length) { $('#f-err', root).innerHTML = `<div class="errors">${errs.join('<br>')}</div>`; return; }
        await mutate((st) => { st.transactions.push(tx); }, isIn ? 'Aportación registrada' : 'Retiro registrado');
        close();
      };
    },
  });
}

function valuationForm(invId) {
  const inv = C.investmentSummary(S, invId);
  openModal(`Valor actual · ${inv.account.name}`, `<div class="stack">
    <div class="info">Escribe cuánto vale hoy la inversión según tu estado de cuenta. Valor estimado actual: ${fmt(inv.value)}.</div>
    <input class="amount-input num" id="v-amt" inputmode="decimal" value="${C.minorToInput(inv.value, digits())}" aria-label="Valor">
    <div class="form-grid"><label class="field">Fecha<input type="date" id="v-date" value="${C.todayStr()}"></label><label class="field">Hora<input type="time" id="v-time" value="${C.nowTime()}"></label></div>
    <label class="field">Nota<input id="v-note" maxlength="200"></label>
    <div id="v-err"></div><button class="btn primary" id="v-save">Guardar</button></div>`, {
    onMount(root, close) {
      $('#v-save', root).onclick = async () => {
        const value = C.parseMoney($('#v-amt', root).value, digits());
        const date = $('#v-date', root).value;
        if (value === null || value < 0 || !C.isValidDate(date)) { $('#v-err', root).innerHTML = '<div class="errors">Revisa el valor y la fecha.</div>'; return; }
        await mutate((st) => st.valuations.push({ id: C.newId(), accountId: invId, date, time: $('#v-time', root).value, value, note: $('#v-note', root).value.trim(), createdAt: new Date().toISOString() }), 'Valor actualizado');
        close();
      };
    },
  });
}

function investHistory(invId) {
  const inv = C.investmentSummary(S, invId);
  const items = [
    ...inv.flows.map((t) => ({ date: t.date, time: t.time, html: `<div><b>${t.toId === invId ? 'Aportación' : 'Retiro'}</b> <span class="num ${t.toId === invId ? 'pos' : 'neg'}">${fmt(t.amount)}</span><div class="small muted">${shortDate(t.date)} · ${esc(accName(t.toId === invId ? t.fromId : t.toId))}</div></div><button class="btn sm" data-action="edit-tx" data-id="${t.id}">Editar</button>` })),
    ...inv.valuations.map((x) => ({ date: x.date, time: x.time, html: `<div><b>Valor actualizado</b> <span class="num">${fmt(x.value)}</span><div class="small muted">${shortDate(x.date)}${x.note ? ' · ' + esc(x.note) : ''}</div></div><button class="btn sm danger" data-delval="${x.id}">Quitar</button>` })),
  ].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  openModal(`Historial · ${inv.account.name}`, `<div class="stack">
    ${inv.account.initialBalance ? `<div class="info">Aportado antes de usar la app: ${fmt(inv.account.initialBalance)}</div>` : ''}
    ${items.map((i) => `<div class="list-item">${i.html}</div>`).join('') || '<div class="empty">Sin movimientos.</div>'}
    <div class="row"><button class="btn sm" id="h-edit">Editar inversión</button></div></div>`, {
    onMount(root, close) {
      $$('[data-delval]', root).forEach((b) => b.onclick = async () => {
        const ok = await confirmDialog('Quitar valuación', '¿Quitar este registro de valor?', { okText: 'Quitar', danger: true });
        if (!ok) return;
        await mutate((st) => { st.valuations = st.valuations.filter((x) => x.id !== b.dataset.delval); }, 'Valuación eliminada');
        close();
      });
      $('#h-edit', root).onclick = () => { close(); accountForm(inv.account); };
    },
  });
}

// ================= Análisis =================
function viewAnalysis(v) {
  const [from, to] = periodRange();
  const filters = { from, to, scope: ui.analysisScope };
  const s = C.periodStats(S, filters);
  const endYm = C.ymOf(to);
  const series = C.monthlySeries(S, endYm, 6, { scope: ui.analysisScope });
  const prevYm = C.addMonths(endYm, -1);
  const [pf, pt] = C.monthRange(prevYm);
  const prev = C.periodStats(S, { from: pf, to: pt, scope: ui.analysisScope });
  const delta = (a, b) => (b ? `${a >= b ? '▲' : '▼'} ${Math.abs(((a - b) / b) * 100).toFixed(0)}% vs ${C.monthName(prevYm, true)}` : `sin datos en ${C.monthName(prevYm, true)}`);
  const pp = periodPicker(() => render());
  const toItems = (obj, key, nameFn, colorFn) => Object.entries(obj).filter(([, x]) => x[key] > 0).map(([k, x]) => ({ label: nameFn(k), value: x[key], dot: colorFn ? colorFn(k) : null })).sort((a, b) => b.value - a.value);
  const catColor = (k) => cat(k)?.color || '#94a3b8';
  v.innerHTML = `
    <div class="page-head"><h1>Análisis</h1>${pp.html}</div>
    <div class="row no-print" style="margin-bottom:14px">
      <div class="seg" style="min-width:280px"><button class="${!ui.analysisScope ? 'on' : ''}" data-sc="">Todo</button><button class="${ui.analysisScope === 'personal' ? 'on' : ''}" data-sc="personal">Personal</button><button class="${ui.analysisScope === 'business' ? 'on' : ''}" data-sc="business">Negocio</button></div>
      <button class="btn sm" id="a-csv">${icon('download', 'width="16" height="16"')} Exportar reporte (CSV)</button>
      <button class="btn sm" id="a-print">Imprimir / PDF</button>
    </div>
    <div class="stack">
      <div class="grid g3">
        <div class="card stat"><div class="label">Ingresos</div><div class="value pos">${money(s.income, 'an-inc')}</div>${ui.period.custom ? '' : `<div class="small muted">${delta(s.income, prev.income)}</div>`}</div>
        <div class="card stat"><div class="label">Gastos</div><div class="value neg">${money(s.expense, 'an-exp')}</div>${ui.period.custom ? '' : `<div class="small muted">${delta(s.expense, prev.expense)}</div>`}</div>
        <div class="card stat"><div class="label">Balance</div><div class="value ${s.balance < 0 ? 'neg' : 'pos'}">${money(s.balance, 'an-bal', { sign: true })}</div><div class="small muted">${s.income ? `Ahorro: ${((s.balance / s.income) * 100).toFixed(0)}% de tus ingresos` : ''}</div></div>
      </div>
      <div class="card"><h2>Últimos 6 meses</h2><div style="padding:30px 0 0">${columnChart(series.map((m) => ({ ...m, key: m.ym, label: C.monthName(m.ym, true) })), (m) => fmtShort(m).replace(/\.00$/, ''), { series: ['income', 'expense'], classes: ['inc', 'exp'], currentKey: endYm, tipFn: (it) => `+${fmt(it.income)} · −${fmt(it.expense)}` })}</div>
        <div class="legend"><span><i style="background:var(--income)"></i>Ingresos</span><span><i style="background:var(--expense)"></i>Gastos</span></div></div>
      <div class="grid g2">
        <div class="card"><h2>Gastos por categoría</h2>${barList(toItems(s.byCategory, 'expense', catName, catColor), fmt)}</div>
        <div class="card"><h2>Ingresos por categoría</h2>${barList(toItems(s.byCategory, 'income', catName, catColor), fmt)}</div>
        <div class="card"><h2>Gastos por cuenta</h2>${barList(toItems(s.byAccount, 'expense', accName, (k) => acc(k) ? accColor(acc(k)) : null), fmt)}</div>
        <div class="card"><h2>Gastos por método de pago</h2>${barList(toItems(s.byMethod, 'expense', (k) => k), fmt)}</div>
      </div>
      <div class="card"><h2>Personal vs. negocio</h2><div class="table-wrap"><table class="simple">
        <thead><tr><th></th><th class="r">Ingresos</th><th class="r">Gastos</th><th class="r">Balance</th></tr></thead><tbody>
        ${['personal', 'business'].map((k) => { const x = s.byScope[k] || { income: 0, expense: 0 }; return `<tr><td>${C.SCOPES[k]}</td><td class="r num pos">${fmt(x.income)}</td><td class="r num neg">${fmt(x.expense)}</td><td class="r num">${signed(x.income - x.expense)}</td></tr>`; }).join('')}
        </tbody></table></div></div>
      <div class="card"><h2>Movimientos más importantes</h2>${s.top.length ? `<ul class="tx-list">${s.top.map((t) => txRow(t)).join('')}</ul>` : '<div class="empty">Sin movimientos.</div>'}</div>
      <div class="info small">El análisis considera solo ingresos y gastos. Las transferencias entre tus cuentas, aportaciones a inversiones y préstamos no se cuentan para no duplicar dinero.</div>
    </div>`;
  pp.bind(v);
  $$('[data-sc]', v).forEach((b) => b.onclick = () => { ui.analysisScope = b.dataset.sc; render(); });
  $('#a-csv', v).onclick = () => shareOrDownload(`reporte-${from}_${to}.csv`, C.reportToCSV(S, filters), 'text/csv;charset=utf-8');
  $('#a-print', v).onclick = () => window.print();
}

// ================= Ajustes =================
function accountForm(existing, type = 'debit') {
  const a = existing ? structuredClone(existing) : { type, name: '', initialBalance: 0, color: '', last4: '', bank: '' };
  const used = existing && (S.transactions.some((t) => C.txEffects(t).some((e) => e.acc === existing.id)) || S.valuations.some((x) => x.accountId === existing.id));
  openModal(existing ? 'Editar cuenta' : 'Nueva cuenta', `<div class="stack">
    <label class="field">Nombre<input id="a-name" value="${esc(a.name)}" maxlength="50" placeholder="Ej. Nómina BBVA"></label>
    <label class="field">Tipo<select id="a-type" ${existing ? 'disabled' : ''}>${Object.entries(C.ACCOUNT_TYPES).map(([k, l]) => `<option value="${k}" ${k === a.type ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="form-grid">
      <label class="field">Banco o institución<input id="a-bank" value="${esc(a.bank || '')}" maxlength="40"></label>
      <label class="field">Últimos 4 dígitos<input id="a-last4" value="${esc(a.last4 || '')}" inputmode="numeric" maxlength="4"></label>
    </div>
    <label class="field"><span id="a-init-label">${a.type === 'investment' ? 'Aportado antes de usar la app' : a.type === 'credit' ? 'Saldo inicial (lo que debías, en negativo: -1500)' : 'Saldo al empezar a usar la app'}</span><input id="a-init" inputmode="decimal" value="${a.initialBalance ? C.minorToInput(a.initialBalance, digits()) : ''}" placeholder="0.00"></label>
    ${existing ? `<div class="info">Saldo actual: <b>${fmt(C.accountBalance(S, a.id))}</b>. Cambiar el saldo inicial recalcula el saldo actual. Para cuadrar con tu banco, ajusta el saldo inicial por la diferencia.</div>` : ''}
    <label class="field">Color<input type="color" id="a-color" value="${esc(a.color || accColor(a))}" style="padding:4px;height:44px"></label>
    <div id="a-err"></div>
    <div class="row">
      ${existing ? (used ? `<button class="btn" id="a-arch">${a.archived ? 'Reactivar' : 'Archivar'}</button>` : '<button class="btn danger" id="a-del">Eliminar</button>') : ''}
      <button class="btn primary" id="a-save" style="flex:1">Guardar</button></div>
    ${existing && existing.type !== 'investment' ? `<button class="btn sm ghost" id="a-reconcile">Cuadrar con el saldo real del banco…</button>` : ''}
  </div>`, {
    onMount(root, close) {
      $('#a-type', root).onchange = (e) => { a.type = e.target.value; $('#a-color', root).value = accColor({ type: a.type }); };
      $('#a-save', root).onclick = async () => {
        const name = $('#a-name', root).value.trim();
        const raw = $('#a-init', root).value.trim();
        const init = raw ? C.parseMoney(raw, digits()) : 0;
        const last4 = $('#a-last4', root).value.trim();
        const errs = [];
        if (!name) errs.push('Escribe un nombre.');
        if (init === null) errs.push('Saldo inválido.');
        if (last4 && !/^\d{4}$/.test(last4)) errs.push('Solo los últimos 4 dígitos.');
        if (errs.length) { $('#a-err', root).innerHTML = `<div class="errors">${errs.join('<br>')}</div>`; return; }
        await mutate((st) => {
          const data = { name, initialBalance: init, last4, bank: $('#a-bank', root).value.trim(), color: $('#a-color', root).value };
          if (existing) Object.assign(st.accounts.find((x) => x.id === existing.id), data);
          else st.accounts.push(C.makeAccount({ ...data, type: $('#a-type', root).value }));
        }, 'Cuenta guardada');
        close();
      };
      const arch = $('#a-arch', root);
      arch && (arch.onclick = async () => { await mutate((st) => { const x = st.accounts.find((y) => y.id === existing.id); x.archived = !x.archived; }, existing.archived ? 'Cuenta reactivada' : 'Cuenta archivada'); close(); });
      const del = $('#a-del', root);
      del && (del.onclick = async () => {
        if (!(await confirmDialog('Eliminar cuenta', `¿Eliminar <b>${esc(existing.name)}</b>? No tiene movimientos.`, { okText: 'Eliminar', danger: true }))) return;
        await mutate((st) => { st.accounts = st.accounts.filter((x) => x.id !== existing.id); }, 'Cuenta eliminada');
        close();
      });
      const rec = $('#a-reconcile', root);
      rec && (rec.onclick = () => {
        close();
        const current = C.accountBalance(S, existing.id);
        openModal('Cuadrar saldo', `<div class="stack"><div class="info">Saldo en la app: <b>${fmt(current)}</b>. Escribe el saldo real que ves en tu banco o cartera. La diferencia se registrará como un movimiento de ajuste (categoría “Otros”), que podrás editar.</div>
          <input class="amount-input num" id="r-amt" inputmode="decimal" value="${C.minorToInput(current, digits())}"><div id="r-err"></div><button class="btn primary" id="r-ok">Registrar ajuste</button></div>`, {
          onMount(r, c2) {
            $('#r-ok', r).onclick = async () => {
              const real = C.parseMoney($('#r-amt', r).value, digits());
              if (real === null) { $('#r-err', r).innerHTML = '<div class="errors">Monto inválido.</div>'; return; }
              const diff = real - current;
              if (diff === 0) { toast('El saldo ya cuadra'); c2(); return; }
              const kind = diff > 0 ? 'income' : 'expense';
              const catId = S.categories.find((x) => x.kind === kind && /^otros/i.test(x.name))?.id || S.categories.find((x) => x.kind === kind)?.id;
              await mutate((st) => st.transactions.push({ id: C.newId(), type: kind, amount: Math.abs(diff), concept: 'Ajuste de saldo', categoryId: catId, accountId: existing.id,
                date: C.todayStr(), time: C.nowTime(), method: 'Otro', notes: 'Ajuste para cuadrar con el saldo real', scope: 'personal', fromId: null, toId: null,
                createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }), 'Saldo ajustado');
              c2();
            };
          },
        });
      });
    },
  });
}

function categoryForm(existing, kind = 'expense') {
  const c = existing || { name: '', kind, color: '#4f7cff' };
  const used = existing && S.transactions.some((t) => t.categoryId === existing.id) || existing && S.debts.some((d) => d.categoryId === existing.id);
  openModal(existing ? 'Editar categoría' : 'Nueva categoría', `<div class="stack">
    <label class="field">Nombre<input id="c-name" value="${esc(c.name)}" maxlength="40"></label>
    <label class="field">Tipo<select id="c-kind" ${existing ? 'disabled' : ''}><option value="expense">Gasto</option><option value="income" ${c.kind === 'income' ? 'selected' : ''}>Ingreso</option></select></label>
    <label class="field">Color<input type="color" id="c-color" value="${esc(c.color)}" style="padding:4px;height:44px"></label>
    ${used ? '<div class="info">Esta categoría ya tiene movimientos; puedes renombrarla pero no eliminarla.</div>' : ''}
    <div class="row">${existing && !used ? '<button class="btn danger" id="c-del">Eliminar</button>' : ''}<button class="btn primary" id="c-save" style="flex:1">Guardar</button></div></div>`, {
    onMount(root, close) {
      $('#c-save', root).onclick = async () => {
        const name = $('#c-name', root).value.trim();
        if (!name) { toast('Escribe un nombre'); return; }
        await mutate((st) => {
          if (existing) Object.assign(st.categories.find((x) => x.id === existing.id), { name, color: $('#c-color', root).value });
          else st.categories.push({ id: C.newId(), name, kind: $('#c-kind', root).value, color: $('#c-color', root).value });
        }, 'Categoría guardada');
        close();
      };
      const del = $('#c-del', root);
      del && (del.onclick = async () => { await mutate((st) => { st.categories = st.categories.filter((x) => x.id !== existing.id); }, 'Categoría eliminada'); close(); });
    },
  });
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

async function viewSettings(v) {
  const lastB = S.settings.lastBackupAt ? new Date(S.settings.lastBackupAt).toLocaleString('es-MX') : 'nunca';
  const hasPrev = !!(await DB.get('prev-state'));
  const info = await DB.storageInfo();
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const accRow = (a) => `<div class="list-item"><div class="row" style="min-width:0"><span class="acc-dot" style="background:${esc(accColor(a))}"></span><div style="min-width:0"><div style="font-weight:600">${esc(a.name)} ${a.archived ? '<span class="badge">Archivada</span>' : ''}</div><div class="small muted">${esc(C.ACCOUNT_TYPES[a.type])} · ${fmt(a.type === 'investment' ? C.investmentSummary(S, a.id).value : C.accountBalance(S, a.id))}</div></div></div><button class="btn sm" data-acc="${a.id}">Editar</button></div>`;
  const catRow = (c) => `<button class="chip" data-cat="${c.id}"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</button>`;
  v.innerHTML = `
    <div class="page-head"><h1>Ajustes y respaldo</h1></div>
    <div class="grid g2" style="align-items:start">
      <div class="stack">
        <div class="card stack">
          <h2>Respaldo de datos</h2>
          <div class="info">Último respaldo: <b>${esc(lastB)}</b>. Tus datos viven solo en este dispositivo: haz un respaldo con frecuencia y guárdalo en un lugar seguro (por ejemplo, iCloud Drive o Google Drive).</div>
          <button class="btn primary" id="b-export">${icon('download', 'width="18" height="18"')} Exportar respaldo completo (.json)</button>
          <button class="btn" id="b-import">${icon('upload', 'width="18" height="18"')} Importar respaldo…</button>
          <button class="btn" id="b-csv">Exportar todos los movimientos (CSV)</button>
          ${hasPrev ? '<button class="btn" id="b-undo">Deshacer la última importación</button>' : ''}
          <div class="small muted">Para pasar tus datos a otro dispositivo: exporta aquí, envía el archivo al otro dispositivo (AirDrop, correo, WhatsApp o nube) e impórtalo allá. La importación reemplaza los datos del otro dispositivo.</div>
        </div>
        <div class="card stack">
          <h2>Cuentas</h2>
          ${S.accounts.map(accRow).join('') || '<div class="empty">Sin cuentas</div>'}
          <button class="btn" id="s-addacc">＋ Agregar cuenta o tarjeta</button>
        </div>
        <div class="card stack">
          <h2>Categorías</h2>
          <div class="small muted">Gastos</div><div class="chips-wrap">${S.categories.filter((c) => c.kind === 'expense').map(catRow).join('')}</div>
          <div class="small muted">Ingresos</div><div class="chips-wrap">${S.categories.filter((c) => c.kind === 'income').map(catRow).join('')}</div>
          <button class="btn" id="s-addcat">＋ Nueva categoría</button>
        </div>
      </div>
      <div class="stack">
        <div class="card stack">
          <h2>General</h2>
          <label class="field">Tu nombre<input id="g-name" value="${esc(S.settings.name || '')}"></label>
          <label class="field">Moneda<select id="g-cur">${C.CURRENCIES.map(([c, n]) => `<option value="${c}" ${c === cur() ? 'selected' : ''}>${c} — ${n}</option>`).join('')}</select></label>
          <label class="field">Apariencia<select id="g-theme"><option value="auto">Automática (según el sistema)</option><option value="light" ${S.settings.theme === 'light' ? 'selected' : ''}>Clara</option><option value="dark" ${S.settings.theme === 'dark' ? 'selected' : ''}>Oscura</option></select></label>
          <button class="btn primary" id="g-save">Guardar</button>
        </div>
        <div class="card stack">
          <h2>Instalación y almacenamiento</h2>
          <div class="small">${standalone ? 'La app está instalada en este dispositivo.' : 'Puedes instalar la app para abrirla como aplicación y usarla sin internet.'}</div>
          ${!standalone ? `<button class="btn" id="i-install">Instalar app</button>` : ''}
          <div class="small muted">Almacenamiento protegido: <b>${info.persisted === null ? 'no disponible en este navegador' : info.persisted ? 'sí' : 'no (el navegador podría borrar datos si falta espacio)'}</b>${info.usage !== null ? ` · Uso: ${(info.usage / 1048576).toFixed(2)} MB` : ''}</div>
          ${info.persisted === false ? '<button class="btn sm" id="i-persist">Pedir almacenamiento protegido</button>' : ''}
          <div class="small muted">Versión ${APP_VERSION}</div>
          <button class="btn sm" id="i-update">Buscar actualización</button>
        </div>
        <div class="card stack">
          <h2>Zona de cuidado</h2>
          <button class="btn danger" id="z-wipe">Borrar todos los datos de este dispositivo</button>
        </div>
      </div>
    </div>`;
  $('#b-export', v).onclick = exportBackup;
  $('#b-import', v).onclick = pickImport;
  $('#b-csv', v).onclick = () => shareOrDownload(`movimientos-${C.todayStr()}.csv`, C.transactionsToCSV(S, S.transactions), 'text/csv;charset=utf-8');
  const undo = $('#b-undo', v);
  undo && (undo.onclick = async () => {
    if (!(await confirmDialog('Deshacer importación', 'Se restaurarán los datos que tenías antes de la última importación. Los datos actuales se reemplazarán.', { okText: 'Restaurar', danger: true }))) return;
    const prev = await DB.get('prev-state');
    S = C.migrate(prev); await save(); await DB.del('prev-state'); toast('Datos restaurados'); render();
  });
  $$('[data-acc]', v).forEach((b) => b.onclick = () => accountForm(acc(b.dataset.acc)));
  $$('[data-cat]', v).forEach((b) => b.onclick = () => categoryForm(cat(b.dataset.cat)));
  $('#s-addacc', v).onclick = () => accountForm(null);
  $('#s-addcat', v).onclick = () => categoryForm(null);
  $('#g-save', v).onclick = async () => {
    const newCur = $('#g-cur', v).value;
    if (newCur !== cur()) {
      const hasMoney = S.transactions.length || S.accounts.some((a) => a.initialBalance) || S.debts.length || S.valuations.length;
      if (hasMoney && C.minorDigits(newCur) !== digits()) { toast('No se puede cambiar a una moneda con distinto número de decimales si ya hay datos.'); return; }
      if (hasMoney && !(await confirmDialog('Cambiar moneda', 'Solo cambia el símbolo mostrado. <b>No convierte</b> tus montos a la nueva moneda. ¿Continuar?'))) return;
    }
    await mutate((st) => { st.settings.name = $('#g-name', v).value.trim(); st.settings.currency = newCur; st.settings.theme = $('#g-theme', v).value; }, 'Ajustes guardados');
  };
  const inst = $('#i-install', v);
  inst && (inst.onclick = async () => {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
    openModal('Instalar app', `<div class="stack small">
      <div><b>iPhone / iPad (Safari):</b> toca el botón Compartir → “Agregar a pantalla de inicio”.</div>
      <div><b>Android (Chrome):</b> menú ⋮ → “Instalar app” o “Agregar a pantalla principal”.</div>
      <div><b>Mac (Safari 17+):</b> menú Archivo → “Agregar al Dock”.</div>
      <div><b>Computadora (Chrome o Edge):</b> ícono de instalar en la barra de direcciones, o menú → “Instalar Mis Finanzas”.</div></div>`);
  });
  const per = $('#i-persist', v);
  per && (per.onclick = async () => { const ok = await DB.requestPersistence(); toast(ok ? 'Almacenamiento protegido activado' : 'El navegador no lo concedió; instala la app y respalda seguido'); render(); });
  $('#i-update', v).onclick = async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) { toast('Actualizaciones automáticas no disponibles aquí'); return; }
    await reg.update(); toast(reg.installing || reg.waiting ? 'Descargando nueva versión…' : 'Ya tienes la versión más reciente');
  };
  $('#z-wipe', v).onclick = async () => {
    if (!(await confirmDialog('Borrar todo', 'Se eliminarán <b>todos</b> tus datos de este dispositivo. Esta acción no se puede deshacer. Te recomendamos exportar un respaldo antes.', { okText: 'Borrar todo', danger: true, requireText: 'BORRAR' }))) return;
    await DB.set('prev-state', S);
    S = C.createEmptyState(); await save(); toast('Datos borrados'); render();
  };
}

// ================= Respaldo: exportar / importar =================
async function exportBackup() {
  const data = C.buildBackup(S);
  const name = `mis-finanzas-respaldo-${C.todayStr()}_${C.nowTime().replace(':', '')}.json`;
  const res = await shareOrDownload(name, JSON.stringify(data, null, 1), 'application/json');
  if (res === 'cancelled') return;
  S.settings.lastBackupAt = new Date().toISOString();
  await save();
  toast('Respaldo exportado: guárdalo en un lugar seguro');
  render();
}

function pickImport() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files[0]; if (!file) return;
    if (file.size > 50 * 1048576) { toast('El archivo es demasiado grande'); return; }
    const text = await file.text();
    const r = C.parseBackup(text);
    if (!r.ok) { openModal('No se pudo importar', `<div class="errors">${r.errors.map(esc).join('<br>')}</div>`); return; }
    const sm = r.summary;
    const hasData = S.settings.setupDone && (S.transactions.length || S.accounts.length);
    const f2 = (m) => C.formatMoney(m, sm.currency, 'es-MX');
    const sumNew = C.summary(r.state);
    openModal('Importar respaldo', `<div class="stack">
      <div class="info"><b>Contenido del archivo</b><br>
        Exportado: ${sm.exportedAt ? esc(new Date(sm.exportedAt).toLocaleString('es-MX')) : '—'}<br>
        Moneda: ${esc(sm.currency)} · ${sm.accounts} cuentas · ${sm.transactions} movimientos · ${sm.debts} deudas · ${sm.valuations} valuaciones<br>
        ${sm.firstDate ? `Movimientos del ${shortDate(sm.firstDate)} al ${shortDate(sm.lastDate)}<br>` : ''}
        Dinero total en el respaldo: <b>${f2(sumNew.total)}</b></div>
      ${hasData ? `<div class="notice"><b>Atención:</b> esto reemplazará los datos actuales de este dispositivo (${S.accounts.length} cuentas, ${S.transactions.length} movimientos, dinero total ${fmt(C.summary(S).total)}). Guardaremos una copia para que puedas deshacerlo desde Ajustes.</div>
        <button class="btn" id="im-backup">Descargar primero un respaldo de lo actual</button>` : ''}
      <button class="btn ${hasData ? 'danger' : 'primary'}" id="im-go">${hasData ? 'Reemplazar mis datos' : 'Importar'}</button></div>`, {
      onMount(root, close) {
        const b = $('#im-backup', root);
        b && (b.onclick = exportBackup);
        $('#im-go', root).onclick = async () => {
          if (hasData && !(await confirmDialog('Confirmar reemplazo', '¿Seguro que quieres reemplazar los datos de este dispositivo por los del respaldo?', { okText: 'Sí, reemplazar', danger: true }))) return;
          try {
            if (hasData) await DB.set('prev-state', S);
            const next = r.state; next.settings.setupDone = true;
            await DB.set('state', next);
            S = next;
            channel && channel.postMessage('changed');
            close(); closeAllModals();
            toast('Respaldo importado correctamente');
            location.hash = '#/inicio'; render();
          } catch (e) { alert('Error al importar: ' + e.message); }
        };
      },
    });
  };
  input.click();
}

// ================= Arranque =================
async function init() {
  try {
    const stored = await DB.get('state');
    S = stored ? C.migrate(stored) : C.createEmptyState();
  } catch (e) {
    $('#view').innerHTML = `<div class="card errors">No se pudo abrir el almacenamiento local: ${esc(e.message)}. Si usas navegación privada, ábrela en una ventana normal.</div>`;
    return;
  }
  render();
  if (S.settings.setupDone) DB.requestPersistence();
  channel && (channel.onmessage = async () => { const st = await DB.get('state'); if (st) { S = C.migrate(st); render(); } });
  window.__app = { get state() { return S; } }; // útil para pruebas
  registerSW();
}

function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (w) => {
      const bar = document.createElement('div');
      bar.className = 'card banner no-print';
      bar.style.cssText = 'position:fixed;left:16px;right:16px;top:12px;z-index:70;max-width:520px;margin:0 auto';
      bar.innerHTML = '<span>Hay una nueva versión de la app.</span><button class="btn primary sm">Actualizar</button>';
      bar.querySelector('button').onclick = () => w.postMessage('skipWaiting');
      document.body.appendChild(bar);
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => {});
  // Solo recargar cuando se reemplaza una versión anterior (no en la primera visita)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}

init();
