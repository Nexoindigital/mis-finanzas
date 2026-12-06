// Utilidades de interfaz: escape de HTML, íconos, ventanas, avisos y gráficas simples.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const P = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/><path d="M6 15h4"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><path d="M16 12.5h4v3h-4a1.5 1.5 0 0 1 0-3z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  debt: '<path d="M7 7h10v10"/><path d="M17 7L7 17"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/>',
  invest: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cart: '<circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2.5 3.5h2.6l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L21 8H6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M3 12.5h18"/><path d="M11 12.5v1.5h2v-1.5"/>',
  coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.6 1 .6 1.8 0 3M12 3.5c-.6 1 .6 1.8 0 3"/>',
  car: '<path d="M5 16.5V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4.5"/><rect x="3.5" y="11.5" width="17" height="5.5" rx="2"/><path d="M6 17v2M18 17v2"/><circle cx="7.5" cy="14.2" r=".8"/><circle cx="16.5" cy="14.2" r=".8"/>',
  fuel: '<path d="M4 20V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15"/><path d="M3 20h12"/><path d="M6.5 8h5"/><path d="M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8.5L18.5 6"/>',
  house: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><rect x="10" y="14" width="4" height="6"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.6-7.5 10-7.5 10z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  shirt: '<path d="M8 3.5 3.5 6l1.8 4 2.2-1V20h9V9l2.2 1 1.8-4L16 3.5a4 4 0 0 1-8 0z"/>',
  repeat: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8S10.5 3.5 8 4.5 8.5 8 12 8zM12 8s1.5-4.5 4-3.5S15.5 8 12 8z"/>',
  box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  megaphone: '<path d="M3.5 10v4a1 1 0 0 0 1 1H7l7 4.5v-15L7 9H4.5a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/><path d="M7 15l1.5 5h2.5L10 16.5"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  trendUp: '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
  tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4.2-4.6"/><circle cx="12" cy="17" r="1.4"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  skip: '<path d="M5 5l9 7-9 7z"/><path d="M19 5v14"/>',
  bolt2: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  swap: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
};
export const icon = (name, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[name] || ''}</svg>`;

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

let modalStack = [];
export function openModal(title, bodyHtml, { onMount, wide = false } = {}) {
  const root = $('#modal-root');
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${wide ? 'style="max-width:760px"' : ''}>
    <div class="sheet-head"><h2>${esc(title)}</h2><button class="btn ghost sm" data-close aria-label="Cerrar">${icon('close', 'width="20" height="20"')}</button></div>
    <div class="sheet-body">${bodyHtml}</div></div>`;
  root.appendChild(ov);
  modalStack.push(ov);
  const close = () => {
    modalStack = modalStack.filter((m) => m !== ov);
    if (reduce()) { ov.remove(); return; }
    ov.classList.add('closing');
    setTimeout(() => ov.remove(), 190);
  };
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  const first = ov.querySelector('input:not([type=hidden]), select, textarea');
  if (first && matchMedia('(min-width: 700px)').matches) setTimeout(() => first.focus(), 30);
  onMount && onMount(ov.querySelector('.sheet-body'), close);
  return close;
}
export function closeAllModals() { modalStack.forEach((m) => m.remove()); modalStack = []; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modalStack.length) { modalStack.pop().remove(); } });

export function confirmDialog(title, message, { okText = 'Confirmar', danger = false, requireText = null } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const close = openModal(title, `<div class="stack">
      <div>${message}</div>
      ${requireText ? `<label class="field">Para continuar escribe <b>${esc(requireText)}</b><input data-req autocomplete="off"></label>` : ''}
      <div class="row" style="justify-content:flex-end">
        <button class="btn" data-cancel>Cancelar</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-ok ${requireText ? 'disabled' : ''}>${esc(okText)}</button>
      </div></div>`, {
      onMount(body, closeFn) {
        const ok = body.querySelector('[data-ok]');
        const req = body.querySelector('[data-req]');
        req && req.addEventListener('input', () => { ok.disabled = req.value.trim().toUpperCase() !== requireText.toUpperCase(); });
        ok.onclick = () => { done = true; closeFn(); resolve(true); };
        body.querySelector('[data-cancel]').onclick = () => { done = true; closeFn(); resolve(false); };
        const obs = new MutationObserver(() => { if (!body.isConnected) { obs.disconnect(); if (!done) resolve(false); } });
        obs.observe(document.getElementById('modal-root'), { childList: true });
      },
    });
    void close;
  });
}

export function barList(items, fmt, { color = 'var(--primary)' } = {}) {
  if (!items.length) return '<div class="empty small">Sin datos en este periodo.</div>';
  const max = Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return `<div class="bars">${items.map((i) => `<div class="bar-row">
    <div class="top"><span>${i.dot ? `<span class="acc-dot" style="background:${esc(i.dot)};margin-right:6px"></span>` : ''}${esc(i.label)}</span>
    <span class="num">${fmt(i.value)} <span class="muted small">${Math.round((i.value / total) * 100)}%</span></span></div>
    <div class="bar"><i style="width:${(i.value / max) * 100}%;background:${esc(i.dot || color)}"></i></div></div>`).join('')}</div>`;
}

export function monthChart(series, fmtShort, labelFn) {
  const W = 640, H = 220, padL = 8, padB = 28, padT = 16;
  const max = Math.max(1, ...series.flatMap((s) => [s.income, s.expense]));
  const gw = (W - padL * 2) / series.length;
  const bw = Math.min(26, gw / 3);
  const y = (v) => H - padB - (v / max) * (H - padB - padT);
  let bars = '';
  series.forEach((s, i) => {
    const cx = padL + gw * i + gw / 2;
    bars += `<rect x="${cx - bw - 2}" y="${y(s.income)}" width="${bw}" height="${H - padB - y(s.income)}" rx="4" fill="var(--income)"><title>Ingresos ${fmtShort(s.income)}</title></rect>`;
    bars += `<rect x="${cx + 2}" y="${y(s.expense)}" width="${bw}" height="${H - padB - y(s.expense)}" rx="4" fill="var(--expense)"><title>Gastos ${fmtShort(s.expense)}</title></rect>`;
    bars += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--muted)">${esc(labelFn(s.ym))}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ingresos y gastos por mes">
    <line x1="0" x2="${W}" y1="${H - padB}" y2="${H - padB}" stroke="var(--border)"/>${bars}</svg></div>
    <div class="legend"><span><i style="background:var(--income)"></i>Ingresos</span><span><i style="background:var(--expense)"></i>Gastos</span></div>`;
}

export function download(filename, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareOrDownload(filename, content, type) {
  const file = new File([content], filename, { type });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  download(filename, content, type);
  return 'downloaded';
}

// ---------- Íconos por categoría ----------
const CAT_ICONS = [
  [/super|despensa|mercado/, 'cart'], [/comida|restaur|caf/, 'coffee'], [/gasolin|combust/, 'fuel'], [/transport|uber|taxi/, 'car'],
  [/vivienda|renta|casa|hipot/, 'house'], [/servicio|luz|agua|internet/, 'bolt'], [/salud|medic|farmac/, 'heart'],
  [/educa|curso|escuel/, 'book'], [/entreten|cine|ocio/, 'film'], [/ropa|cuidado/, 'shirt'], [/suscrip/, 'repeat'],
  [/regalo/, 'gift'], [/insumo|inventar/, 'box'], [/publicidad|marketing/, 'megaphone'], [/comision|interes|rendim/, 'percent'],
  [/salario|nomina|sueldo|servicios prof/, 'briefcase'], [/venta/, 'tag'], [/reembolso/, 'repeat'],
];
export function categoryIcon(name) {
  const n = String(name || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const [re, ic] of CAT_ICONS) if (re.test(n)) return ic;
  return null;
}

// ---------- Gráfica de columnas interactiva ----------
export function columnChart(items, fmt, { series = ['value'], classes = ['b'], currentKey = null, tipFn } = {}) {
  const max = Math.max(1, ...items.flatMap((it) => series.map((k) => it[k])));
  const nice = niceMax(max);
  const ticks = [0, .25, .5, .75, 1].map((f) => Math.round(nice * f));
  return `<div class="vchart" role="img" aria-label="Gráfica por mes">
    <div class="yaxis">${ticks.map((t) => `<span style="bottom:calc(26px + (100% - 26px) * ${t / nice})">${esc(fmt(t))}</span>`).join('')}</div>
    <div class="plot">
      ${ticks.slice(1).map((t) => `<div class="gridline" style="bottom:calc(26px + (100% - 26px) * ${t / nice})"></div>`).join('')}
      <div class="cols">${items.map((it, i) => {
        const hMax = Math.max(...series.map((k) => it[k])) / nice;
        return `<div class="col ${it.key === currentKey ? 'cur' : ''}" tabindex="0" style="--h:calc(${hMax} * (100%))">
          ${series.map((k, j) => `<div class="b ${classes[j] || ''}" style="height:${(it[k] / nice) * 100}%;--i:${i}"></div>`).join('')}
          <div class="tip">${esc(tipFn ? tipFn(it) : fmt(it[series[0]]))}</div>
          <div class="xl">${esc(it.label)}</div></div>`;
      }).join('')}</div>
    </div></div>`;
}
function niceMax(v) {
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

// ---------- Movimiento e interacción ----------
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lastValues = new Map();
export function animateNumbers(root, fmt) {
  $$('[data-count]', root).forEach((el) => {
    const key = el.dataset.key || null;
    const to = Number(el.dataset.count);
    const from = key && lastValues.has(key) ? lastValues.get(key) : (key ? 0 : to);
    if (key) lastValues.set(key, to);
    const suffix = el.dataset.suffix || '';
    const render = (v) => { el.innerHTML = fmt(Math.round(v), el.dataset.sign === '1') + suffix; };
    if (reduce() || from === to) { render(to); return; }
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      render(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    render(from);
    requestAnimationFrame(step);
  });
}

export function bindTilt(root) {
  if (reduce() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$('.tilt', root).forEach((el) => {
    const max = Number(el.dataset.tilt || 10);
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.classList.add('moving');
      el.style.setProperty('--ry', `${(x - .5) * max}deg`);
      el.style.setProperty('--rx', `${(.5 - y) * max}deg`);
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('moving');
      el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    });
  });
}

document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.btn, .chip, .fab');
  if (!b || reduce()) return;
  const r = b.getBoundingClientRect();
  const size = Math.max(r.width, r.height);
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.appendChild(s);
  setTimeout(() => s.remove(), 650);
});

// ---------- Ilustraciones ----------
export function wavesSVG(id = 'w') {
  let paths = '';
  for (let i = 0; i < 14; i++) {
    const o = i * 9;
    paths += `<path d="M${120 + o} -10 C ${200 + o} ${60 + i * 4}, ${170 + o} ${120 + i * 3}, ${260 + o} ${170 + i * 2} S ${330 + o} ${240}, ${400} ${230 - i * 6}" fill="none" stroke="url(#${id})" stroke-width="${i % 4 === 0 ? 1.1 : .6}" style="animation-delay:${.2 + i * .06}s"/>`;
  }
  return `<svg class="waves" viewBox="0 0 380 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#e8d6ae" stop-opacity=".05"/><stop offset=".6" stop-color="#e8d6ae" stop-opacity=".55"/><stop offset="1" stop-color="#c9a45c" stop-opacity=".25"/></linearGradient></defs>${paths}</svg>`;
}

export function walletSVG({ bills = true, uid = 'wl' } = {}) {
  const bill = (cls, x, y, r, c1, c2) => `<g class="bill ${cls}" style="--r:${r}deg">
    <rect x="${x}" y="${y}" width="150" height="80" rx="5" fill="${c1}" stroke="${c2}" stroke-width="1.2"/>
    <rect x="${x + 7}" y="${y + 7}" width="136" height="66" rx="3" fill="none" stroke="${c2}" stroke-width=".8" opacity=".6"/>
    <circle cx="${x + 75}" cy="${y + 34}" r="15" fill="none" stroke="${c2}" stroke-width="1"/>
    <text x="${x + 75}" y="${y + 40}" text-anchor="middle" font-size="17" font-family="Georgia, serif" fill="${c2}">$</text>
    <text x="${x + 16}" y="${y + 24}" font-size="10" font-family="Georgia, serif" fill="${c2}">100</text></g>`;
  return `<svg class="wallet-svg" viewBox="0 0 300 230" role="img" aria-label="Cartera con efectivo">
    <defs>
      <linearGradient id="${uid}-l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a5a2e"/><stop offset=".55" stop-color="#6e3b1b"/><stop offset="1" stop-color="#4a2610"/></linearGradient>
      <linearGradient id="${uid}-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a86535"/><stop offset="1" stop-color="#5a2f14"/></linearGradient>
      <radialGradient id="${uid}-s" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    ${bills ? `<g class="bills">
      ${bill('b1', 50, 34, -9, '#b9cfa9', '#5d7a4c')}
      ${bill('b2', 70, 26, -3, '#c8dbb7', '#58764a')}
      ${bill('b3', 88, 30, 5, '#d6e5c6', '#4f6d42')}
    </g>` : ''}
    <path d="M30 78 h210 a22 22 0 0 1 22 22 v96 a22 22 0 0 1 -22 22 h-210 a22 22 0 0 1 -22 -22 v-96 a22 22 0 0 1 22 -22z" fill="url(#${uid}-l)"/>
    <path d="M22 96 h214" stroke="#3b1e0c" stroke-width="2" opacity=".35"/>
    <path d="M18 88 v108 a14 14 0 0 0 14 14 h206 a14 14 0 0 0 14 -14 v-96 a14 14 0 0 0 -14 -14 h-206" fill="none" stroke="#e4b98a" stroke-width="1.4" stroke-dasharray="5 4" opacity=".7"/>
    <rect x="8" y="78" width="254" height="140" rx="22" fill="url(#${uid}-s)"/>
    <g class="flap">
      <path d="M150 112 h112 a26 26 0 0 1 26 26 v24 a26 26 0 0 1 -26 26 h-112 a14 14 0 0 1 -14 -14 v-48 a14 14 0 0 1 14 -14z" fill="url(#${uid}-f)"/>
      <path d="M152 120 h108 a20 20 0 0 1 20 20 v20 a20 20 0 0 1 -20 20 h-108 a8 8 0 0 1 -8 -8 v-44 a8 8 0 0 1 8 -8z" fill="none" stroke="#e4b98a" stroke-width="1.3" stroke-dasharray="5 4" opacity=".75"/>
      <circle cx="244" cy="150" r="13" fill="#caa468" stroke="#7a5626" stroke-width="2"/>
      <circle cx="244" cy="150" r="6" fill="#8e6a33"/>
      <circle cx="240" cy="146" r="3" fill="#fff" opacity=".45"/>
    </g>
    ${bills ? `<g class="coin"><circle cx="46" cy="214" r="13" fill="#e8c46a" stroke="#b58d2f" stroke-width="2.5"/><text x="46" y="219" text-anchor="middle" font-size="13" font-family="Georgia, serif" fill="#8a6a1e">$</text></g>` : ''}
  </svg>`;
}

export function scenerySVG() {
  return `<svg class="scenery" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 60 L40 38 L80 52 L130 20 L180 48 L220 30 L270 55 L320 24 L360 44 L400 32 V90 H0z" fill="#9fb3a4" opacity=".45"/>
    <path d="M0 72 L50 50 L100 66 L150 44 L210 70 L260 48 L310 68 L360 50 L400 62 V90 H0z" fill="#557a68" opacity=".55"/>
    <path d="M0 84 L60 66 L120 80 L180 64 L240 82 L300 68 L360 80 L400 72 V90 H0z" fill="#1f4a3d" opacity=".75"/>
  </svg>`;
}
