/* Skyfall web — UI, matched screen for screen to the Android app (1dp = 1px). Renders from the local cache. */
'use strict';
{
const $ = s => document.querySelector(s);
/* Anti-clickjacking: GitHub Pages can't send frame-ancestors headers, so refuse to render inside someone else's frame. */
if (window.top !== window.self) { document.documentElement.classList.add('framed'); try { window.top.location = window.self.location; } catch { } }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* User customisation (mirror of Android ui/Settings.kt Prefs). Defaults = the original app. */
const PDEF = { theme: 'atmos', activities: ['golf'], hiddenTabs: [], hiddenCore: [], liveSky: true, boot: true, persona: 'deadpan', alertsOn: true, briefingOn: true, briefingAt: '07:00', textScale: 1, broadcastOn: false };
const Prefs = Object.assign({}, PDEF, Store.get('prefs', {}));
if (!Prefs.tsV3) { Prefs.textScale = 1; Prefs.tsV3 = true; }   // 130% default was too big
Prefs.activities = (Prefs.activities || []).filter(id => Activities.find(id));
Voice.id = Prefs.persona;
window.SkyPrefs = Prefs;
const savePrefs = () => { Voice.id = Prefs.persona; Store.set('prefs', Prefs); };
const primaryAct = () => Activities.find(Prefs.activities[0] || '') || null;
const ALL_TABS = [['CORE', 'CORE', 'p-core'], ['24H', 'SCAN', 'p-scan'], ['10D', 'TRAJ', 'p-traj'], ['DATA', 'DATA', 'p-data'], ['GOLF', 'GOLF', 'p-golf'], ['AIR', 'AIR', 'p-air']];   // INTEL (news) is phone-only: news sites block browsers from reading their feeds
const TAB_PREF = { SCAN: 'SCAN', TRAJ: 'TRAJ', DATA: 'DATA', GOLF: 'ACT', AIR: 'AIR', NEWS: 'NEWS' };
let TABS = ALL_TABS;
function computeTabs() {
  TABS = ALL_TABS.filter(([, k]) => k === 'CORE' || (!Prefs.hiddenTabs.includes(TAB_PREF[k]) && (k !== 'GOLF' || Prefs.activities.length)));
  ALL_TABS.forEach(t => { const el = document.getElementById(t[2]); if (el) el.style.display = TABS.includes(t) ? '' : 'none'; });
  if (S.tab >= TABS.length) S.tab = 0;
}
const tabKey = i => (TABS[i] ? TABS[i][1] : '');
const curAct = () => { if (!Prefs.activities.includes(S.actId)) { S.actId = Smart.Habits.suggest(Prefs.activities) || Prefs.activities[0]; if (S.actId) Smart.Habits.record(S.actId); } return Activities.find(S.actId || '') || null; };
const GOOGLE_KEY = /^AIza[0-9A-Za-z_-]{35}$/;
let INK = '#e6fbff', AMBER = '#ffb547', ALERT = '#ff4d6a', MAGENTA = '#ff3b30', GOOD = '#3dff9a', VOID = '#020409';
function setPalette() {
  THEME = CATALOG.themes.find(t => t.id === Prefs.theme) || CATALOG.themes[0];
  const p = LIGHT ? THEME.light : THEME.dark, b = document.body, st = b.style, F = CATALOG.fonts;
  const rgb = h => hexToRgb(h).join(',');
  b.classList.toggle('light', LIGHT);
  Object.assign(b.dataset, { shape: THEME.shape, backdrop: THEME.backdrop, sky: THEME.sky, theme: THEME.id });
  document.documentElement.classList.toggle('mono', !!THEME.mono);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.bg);
  st.setProperty('--void', p.bg); st.setProperty('--ink', p.ink); st.setProperty('--inkrgb', rgb(p.ink)); st.setProperty('--voidrgb', rgb(p.bg));
  st.setProperty('--dim', `rgba(${rgb(p.ink)},${LIGHT ? .66 : .58})`); st.setProperty('--faint', `rgba(${rgb(p.ink)},${LIGHT ? .4 : .32})`);
  st.setProperty('--fd', `'${THEME.display}'`); st.setProperty('--fl', `'${THEME.label}'`);
  const ts = Prefs.textScale || 1; st.setProperty('--ts', ts); st.setProperty('--ds', F[THEME.display][1] * ts); st.setProperty('--ls', F[THEME.label][1] * ts); st.setProperty('--rad', THEME.radius + 'px');
  st.setProperty('--shade', LIGHT ? '255,255,255' : rgb(lerpHex(p.bg, '#000000', .6)));
  INK = p.ink.toLowerCase(); VOID = p.bg.toLowerCase();
  AMBER = M('#ffb547'); ALERT = M(p.alert.toLowerCase()); MAGENTA = M('#ff3b30'); GOOD = M(p.good.toLowerCase());
  st.setProperty('--alert', ALERT); st.setProperty('--good', GOOD); st.setProperty('--amber', AMBER);
  $('#sky').hidden = !Prefs.liveSky;
}
const AC = () => getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() || '#00e5ff';

const S = {
  place: Store.get('place', null), w: null, air: null, pollen: null, golfW: null,
  coreDay: null, golfDay: null, golfSlot: null, golfTab: 'BRIEF',
  hand: Store.get('hand', 'L'), pollenKey: Store.get('pollenKey', ''), pollenError: null, tab: 0, error: null,
};
window.SkyState = S;

/* ---------- shared bits ---------- */
const deg = x => (x == null || isNaN(x) ? '--' : R(x) + '°');
const ddmm = date => `${date.slice(8, 10)}.${date.slice(5, 7)}`;
const dayShort = date => `${DOW[dow(T(date + 'T00:00'))]} ${date.slice(8, 10)}`;
const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
function scoreColor(s) {
  if (s >= 70) return lerpHex(M('#b6ff3d'), M('#3dff9a'), Math.max(0, Math.min(1, (s - 70) / 30)));
  if (s >= 40) return lerpHex(M('#ff9a3d'), M('#b6ff3d'), (s - 40) / 30);
  return lerpHex(ALERT, M('#ff9a3d'), Math.max(0, s) / 40);
}
const pollenColor = v => v < 1.5 ? GOOD : v < 2.5 ? M('#b6ff3d') : v < 3.5 ? M('#ffd23d') : v < 4.5 ? M('#ff7a3d') : ALERT;
const seen = new Set();
let pIndex = 0;
function panel(title, code, body, opts = {}) {
  const k = opts.key || title || ('p' + pIndex);
  const i = opts.i ?? pIndex++;
  return `<section class="panel ${seen.has(k) ? 'seen' : ''} ${opts.cls || ''}" data-k="${esc(k)}" style="--i:${i}">${title ? `<div class="ph"><i></i><b>${esc(title)}</b>${code ? `<span>${esc(code)}</span>` : ''}</div>` : ''}${body}</section>`;
}
const readout = (l, v, col = INK, style = '') => `<div style="${style}"><div class="rl">${esc(l)}</div><div class="rv" style="color:${col}">${v}</div></div>`;
const note = t => `<div class="note">${esc(t)}</div>`;
const big = (v, u, col = INK) => `<div class="big"><span class="bv" style="color:${col}" data-decode="${esc(v)}">${esc(v)}</span>${u ? `<span class="bu">${esc(u)}</span>` : ''}</div>`;

/* Chamfered panel frames: fill, traced edge, corner brackets (drawn to the panel's pixel size). */
const frameRO = new ResizeObserver(es => es.forEach(e => drawFrame(e.target)));
function drawFrame(p) {
  const w = p.offsetWidth, h = p.offsetHeight, c = 14, l = 12;
  if (!w || !h) return;
  let svg = p.querySelector(':scope>svg.frame');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'frame'); svg.setAttribute('aria-hidden', 'true'); p.prepend(svg); }
  // Panel shape per theme (Android ui/Hud.kt panelPath / panelTrim).
  const shape = THEME ? THEME.shape : 'chamfer', r = Math.min(THEME ? THEME.radius : 0, h / 2, w / 2);
  const rect = `M.5 .5H${w - .5}V${h - .5}H.5Z`;
  const rr = `M${r + .5} .5H${w - r - .5}A${r} ${r} 0 0 1 ${w - .5} ${r + .5}V${h - r - .5}A${r} ${r} 0 0 1 ${w - r - .5} ${h - .5}H${r + .5}A${r} ${r} 0 0 1 .5 ${h - r - .5}V${r + .5}A${r} ${r} 0 0 1 ${r + .5} .5Z`;
  const d = shape === 'chamfer' ? `M${c} .5H${w - .5}V${h - c}L${w - c} ${h - .5}H.5V${c}Z` : ['round', 'outline', 'riveted'].includes(shape) ? rr : rect;
  let trim = '';
  if (shape === 'chamfer') trim = `<path class="br" d="M${w - l} 1H${w - 1}V${l}M1 ${h - l}V${h - 1}H${l}M1 ${c}L${c} 1M${w - c} ${h - 1}L${w - 1} ${h - c}"/>`;
  else if (shape === 'square') { const k = 10; trim = `<path class="br" d="M1 ${k}V1H${k}M${w - k} 1H${w - 1}V${k}M1 ${h - k}V${h - 1}H${k}M${w - k} ${h - 1}H${w - 1}V${h - k}"/>`; }
  else if (shape === 'ornate') { const i = 4, q = 4, dia = (x, y) => `M${x} ${y - q}L${x + q} ${y}L${x} ${y + q}L${x - q} ${y}Z`;
    trim = `<rect class="br thin" x="${i}" y="${i}" width="${w - 2 * i}" height="${h - 2 * i}"/><path class="brf" d="${dia(i, i)}${dia(w - i, i)}${dia(i, h - i)}${dia(w - i, h - i)}"/>`; }
  else if (shape === 'bar') trim = `<rect class="brf" x="0" y="0" width="${w}" height="3"/>`;
  else if (shape === 'riveted') { const i = 7; trim = [[i, i], [w - i, i], [i, h - i], [w - i, h - i]].map(([x, y]) => `<circle class="brf" cx="${x}" cy="${y}" r="2.5"/>`).join(''); }
  const shadow = shape === 'outline' ? `<path class="shadow" transform="translate(3 3)" d="${d}"/><path class="solid" d="${d}"/>` : '';
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('overflow', 'visible');
  svg.innerHTML = `${shadow}<path class="fill" d="${d}"/><path class="tint" d="${d}"/><path class="edge" pathLength="1" d="${d}"/>${trim}`;
}
function mountPanels(root) {
  root.querySelectorAll('.panel').forEach(p => {
    drawFrame(p); frameRO.observe(p);
    if (!p.classList.contains('seen')) setTimeout(() => seen.add(p.dataset.k), 1600);
  });
  root.querySelectorAll('[data-decode]').forEach(el => { const p = el.closest('.panel'); if (p && p.classList.contains('seen')) el.textContent = el.dataset.decode; else decodeText(el, el.dataset.decode, 700); });
  root.querySelectorAll('[data-sweep]').forEach(el => {
    const p = el.closest('.panel'); if (reduce || (p && p.classList.contains('seen'))) return;
    const to = el.style.transform; el.style.transition = 'none'; el.style.transform = `rotate(${el.dataset.from}deg)`; void el.getBoundingClientRect();
    setTimeout(() => { el.style.transition = ''; el.style.transform = to; }, 600);
  });
}
function decodeText(el, text, ms) {
  if (reduce || el.dataset.done === text) { el.textContent = text; return; }
  el.dataset.done = text;
  const G = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&', frames = Math.max(1, Math.round(ms / 35)); let f = 0;
  const step = () => { const res = Math.floor(text.length * f / frames); el.textContent = [...text].map((c, i) => (i < res || c === ' ' || c === '°' || c === '.' ? c : G[Math.random() * G.length | 0])).join(''); if (f++ < frames) setTimeout(step, 35); else el.textContent = text; };
  step();
}
const decodedOnce = new Map();
function decodeOnce(el, key, text, ms = 700) { if (decodedOnce.get(key) === text) { el.textContent = text; return; } decodedOnce.set(key, text); el.dataset.done = ''; decodeText(el, text, ms); }

/* Neon line glyphs (glow + stroke), animated like HoloIcon. */
function icon(code, day = true, size = 18, tint) {
  const sky = Codes.sky(code), ac = tint || 'var(--ac)';
  const g = (d, col, extra = '') => `<path class="glow" d="${d}" stroke="${col}" stroke-width="4.6" fill="none" ${extra}/><path d="${d}" stroke="${col}" stroke-width="1.6" fill="none" ${extra}/>`;
  const sunD = 'M12 7.4a4.6 4.6 0 1 0 .01 0z', rays = [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r1 = 6.8, r2 = 9.2, t = a * Math.PI / 180; return `M${12 + r1 * Math.cos(t)} ${12 + r1 * Math.sin(t)}L${12 + r2 * Math.cos(t)} ${12 + r2 * Math.sin(t)}`; }).join('');
  const sun = (s = 1, dx = 0, dy = 0) => `<g transform="translate(${dx} ${dy}) scale(${s})">${g(sunD, AMBER)}<g class="rays">${g(rays, AMBER)}</g></g>`;
  const moon = (s = 1, dx = 0, dy = 0) => `<g transform="translate(${dx} ${dy}) scale(${s})">${g('M15 4.6a7.6 7.6 0 1 0 4.6 12.6A6.2 6.2 0 0 1 15 4.6z', M('#cfe3ff'))}</g>`;
  const cloudD = (y = 0) => `M6.6 ${17.6 + y}h10.6a3.6 3.6 0 0 0 .3-7.2 5.4 5.4 0 0 0-10.3-1.2 4.2 4.2 0 0 0-.6 8.4z`;
  let b;
  switch (sky) {
    case 'CLEAR': b = day ? sun() : moon(); break;
    case 'PARTLY': b = (day ? sun(.62, -1, -1) : moon(.62, -1, -1)) + `<g class="drift">${g(cloudD(1.5), ac)}</g>`; break;
    case 'CLOUDY': b = `<g class="drift">${g(cloudD(), ac)}</g>`; break;
    case 'FOG': b = `<g class="drift">${g(cloudD(-3), ac)}</g>${g('M5 19h14M7 22h10', ac)}`; break;
    case 'DRIZZLE': case 'RAIN': b = `<g class="drift">${g(cloudD(-3.5), ac)}</g>${[8.5, 12, 15.5].map((x, i) => `<g class="drop" style="animation-delay:${i * .33}s">${g(`M${x} 17.5l-1 ${sky === 'RAIN' ? 4 : 2.4}`, M('#7fd4ff'))}</g>`).join('')}`; break;
    case 'SNOW': b = `<g class="drift">${g(cloudD(-3.5), ac)}</g>${[8.5, 12, 15.5].map((x, i) => `<g class="drop" style="animation-delay:${i * .4}s"><circle cx="${x}" cy="19.5" r="1.1" fill="${INK}"/></g>`).join('')}`; break;
    case 'STORM': b = `<g class="drift">${g(cloudD(-3.5), ac)}</g><g class="bolt">${g('M12.6 15.2l-2.6 4.2h3l-1.4 3.6', M('#ffd23d'))}</g>`; break;
  }
  return `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
}
const windArrow = (from, col = INK, size = 12) => `<span class="wa" style="width:${size}px;height:${size}px;transform:rotate(${from + 180}deg)"><svg viewBox="-6 -6 12 12" style="animation-delay:-${(from % 7) * .3}s"><path d="M0 6V-6M0-6l-3.6 1.8M0-6l3.6 1.8" style="stroke:${col}" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg></span>`;

/* ---------- gear glyphs (Android GearIcon paths, 24-unit box) ---------- */
const GEAR = {
  SHELL: 'M9.1 3.6 4.8 6 2.9 14.4l2.9.5 1-4.8v11h10.6v-11l1 4.8 2.9-.5L19.2 6l-4.3-2.4L12 7.2zM12 7.2v13.9M9.1 3.6q2.9-3.1 5.8 0',
  COAT: 'M9.1 3.6 4.8 6 2.9 14.4l2.9.5 1-4.8v11h10.6v-11l1 4.8 2.9-.5L19.2 6l-4.3-2.4L12 7.2zM12 7.2v13.9M7.2 16.8h2.9M13.9 16.8h2.9',
  LAYERS: 'M9.1 3.6 4.8 6 2.9 14.4l2.9.5 1-4.8v11h10.6v-11l1 4.8 2.9-.5L19.2 6l-4.3-2.4L12 7.2zM12 7.2v13.9',
  TSHIRT: 'M8.6 3.8 3.4 7l1.9 3.8 2.2-1v10.8h9V9.8l2.2 1L20.6 7l-5.2-3.2q-3.4 3-6.8 0z',
  BOOTS: 'M8 3h5.2v9.6l5.8 2.6c1 .5 1.6 1.4 1.6 2.6V20H6.4V3.6zM6.4 17.4h14.2',
  SANDALS: 'M3.6 18.2c0-3 3.4-4.2 8.4-4.2s8.4 1.2 8.4 4.2M8 14.4l2-5.2 2 4.4 2-4.4 2 5.2M3.6 19.4h16.8',
  SNEAKERS: 'M3 17.4c0-3.4 1-6.6 4-6.6l3.6 3 6.2 1.2c2.8.4 4.2 1.4 4.2 3.2v1H3zM8.8 13.2l1 2M11.8 14.2l1 2',
  SUNSCREEN: 'M8.4 7.6h7.2v12.6a1.4 1.4 0 0 1-1.4 1.4H9.8a1.4 1.4 0 0 1-1.4-1.4zM10 7.6V4.4h4v3.2M10.2 13h3.6',
  SUNGLASSES: 'M3.4 11.4h6.6l-.6 3.6a2.4 2.4 0 0 1-2.4 2H6a2.4 2.4 0 0 1-2.4-2zM14 11.4h6.6l-.2 3.6a2.4 2.4 0 0 1-2.4 2h-.4a2.4 2.4 0 0 1-2.4-2zM10 12.2q2-1.2 4 0M3.4 11.4 2.2 9M20.6 11.4 21.8 9',
  HAT: 'M2.4 16.2c3.6 2.2 15.6 2.2 19.2 0M6.2 15.6c0-5.4 2.4-8.4 5.8-8.4s5.8 3 5.8 8.4',
  GLOVES: 'M7.2 21v-7.8L5 9.4l1.2-1L9 11V4.2h1.8V10V3.2h1.8V10V4h1.8v6.8l1.8-3 1.2.8-1.8 5.8V21z',
  MASK: 'M3.6 9.2c4.4-2 12.4-2 16.8 0v3.8c-2.4 5.6-14.4 5.6-16.8 0zM3.6 10.2 1.8 8.4M20.4 10.2l1.8-1.8M8 11.6h8M8 14.4h8',
};

/* ---------- CORE ---------- */
function dayChips(w, selected) {
  const t0 = dkey(w.current.time);
  return `<div class="hs" data-chips="core">${w.daily.slice(0, 7).map(d => `<button class="chip" data-day="${d.date}" aria-pressed="${d.date === selected}">
    <span class="l">${d.date === t0 ? 'TODAY' : DOW[dow(d.ms)]}</span>${icon(d.code, true, 18)}<span class="v" style="color:${tempColor(d.max)}">${deg(d.max)}</span></button>`).join('')}</div>`;
}
function quickGrid(w, isToday) {
  const c = w.current;
  const rainMax = Math.max(0, ...w.hourly.slice(0, 25).map(h => h.pop || 0));
  const uv = (w.daily[0] && w.daily[0].uvMax) || 0;
  const act = TABS.some(t => t[1] === 'GOLF') ? primaryAct() : null;
  const gdate = act ? Activities.defaultDay(S.w, act) : dkey(S.w.current.time), gd = act ? Activities.day(act.id === 'golf' ? golfSource() : w, gdate, act) : null;
  const pollen = S.pollenKey && S.pollen ? S.pollen : Air.estimate(S.w), pl = pollenFor(w, pollen);
  const cells = [
    [`WIND ${compass16(c.windDirection)}`, `${R(c.windSpeed)} KM/H`, INK],
    [isToday ? 'RAIN 24H' : 'RAIN 06–06', `${rainMax}%`, rainMax >= 50 ? M('#00e5ff') : INK],
    ['UV PEAK', `${R(uv)}`, uv >= 8 ? ALERT : INK, uv >= 8],
    ['HUMIDITY', `${c.humidity ?? '--'}%`, INK],
    act ? [`${act.tag} ${gdate === dkey(c.time) ? 'TODAY' : DOW[dow(T(gdate + 'T00:00'))]} ›`, gd.best ? `${gd.best.score} · ${hm(gd.best.tee)}` : 'N/A', gd.best ? scoreColor(gd.best.score) : 'var(--dim)', false, 'GOLF']
      : ['FEELS', deg(c.feelsLike), tempColor(c.feelsLike)],
    ['POLLEN ›', pl ? Air.upi(Air.peak(pl)) : '--', pl ? pollenColor(Air.peak(pl)) : 'var(--dim)', pl && Air.peak(pl) >= 3.5, 'AIR'],
  ];
  return panel(null, null, `<div class="qg">${cells.map(([l, v, col, hz, go]) => `<${go ? `button data-go="${go}"` : 'div'}><div class="rl">${esc(l)}</div><div class="qv ${hz ? 'pulse' : ''}" style="color:${col}">${esc(v)}</div></${go ? 'button' : 'div'}>`).join('')}</div>`, { key: 'quick', i: 0 });
}
const quipCache = {};
function loadout(w, isToday) {
  const lo = Advisor.loadout(w, S.air), items = Object.fromEntries(lo.items.map(i => [i.gear, i])), ac = AC();
  const title = !isToday ? `Loadout // ${DOW[dow(T(dkey(w.current.time) + 'T00:00'))].charAt(0) + DOW[dow(T(dkey(w.current.time) + 'T00:00'))].slice(1).toLowerCase()} daylight` : lo.next ? 'Loadout // tomorrow, daylight' : 'Loadout // daylight hours';
  const cells = Gear.map(([g, name]) => {
    const a = items[g];
    if (!a) return `<div class="gc" style="border-color:rgba(var(--inkrgb),.06)"><svg viewBox="0 0 24 24" width="24" height="24" style="stroke:rgba(var(--inkrgb),.2)" stroke-width="1.4"><path d="${GEAR[g]}"/></svg><div class="n" style="color:rgba(var(--inkrgb),.3)">${esc(name.toUpperCase())}</div><div class="x">NOT NEEDED</div></div>`;
    const hot = a.pri >= 8, col = hot ? AMBER : ac;
    // One quip per item per day, written from that day's numbers (same pick as Android).
    const ord = { SHELL: 1, COAT: 2, LAYERS: 3, TSHIRT: 4, BOOTS: 5, SANDALS: 6, SNEAKERS: 7, SUNGLASSES: 8, SUNSCREEN: 9, HAT: 10, MASK: 11, GLOVES: 14 }[g] || 0;
    const k = `${lo.date}:${g}`; quipCache[k] = (LoFresh.get(lo, Prefs.persona) || {})[g] || a.quips[fmod(Math.floor(T(lo.date + 'T00:00') / DAY) + ord * 3, a.quips.length)];
    return `<div class="gc on" style="border-color:${rgba(col, hot ? .7 : .35)};background:${rgba(col, .06)}">
      <svg viewBox="0 0 24 24" width="32" height="32" stroke="${col}" style="animation-delay:-${Gear.findIndex(x => x[0] === g) * .4}s"><path d="${GEAR[g]}" stroke-width="4.6" opacity=".25"/><path d="${GEAR[g]}" stroke-width="1.5"/></svg>
      <div class="n ink">${esc(a.title.toUpperCase())}</div><div class="r">${esc(a.reason)}</div><div class="q" style="color:${rgba(col, .9)}">${esc(quipCache[k])}</div></div>`;
  }).join('');
  return panel(title, `${lo.items.length}/${Gear.length} ON`, `<div class="lo">${cells}</div>`, { key: 'loadout', i: 1 });
}
function comms(w) {
  const tx = Advisor.bulletin(w, S.air, S.pollenKey && S.pollen ? S.pollen : Air.estimate(S.w), S.place ? S.place.name : 'Sector', golfSource(), TABS.some(t => t[1] === 'GOLF') ? primaryAct() : null);
  return { html: panel('Comms // atmos bulletin', `TX-${String(tx.length).padStart(2, '0')}`, `<div id="comms" data-stamp="${hm(w.current.time)}"></div>`, { key: 'comms', i: 2 }), tx };
}
function renderCore() {
  const w = sel(); if (!w) return;
  pIndex = 0;
  const c = w.current, isToday = dkey(c.time) === dkey(S.w.current.time);
  const d = dayOf(w, dkey(c.time)) || w.daily[0];
  const lo = Math.min(d.min, c.temperature), hi = Math.max(d.max, c.temperature);
  const tag = isToday ? '' : `${DOW[dow(d.ms)]} ${ddmm(d.date)} · MIDDAY`;
  const cm = comms(w);
  $('#p-core').innerHTML = `<div class="col">
    ${isToday ? briefCard() : ''}
    ${isToday ? adventCard() : ''}
    ${dayChips(S.w, dkey(c.time))}
    <div class="core" id="core" role="img" aria-label="${R(c.temperature)} degrees, ${esc(Codes.label(c.code))}">
      <canvas></canvas>
      <div class="core-read"><div class="cl" data-text="${esc('// ' + Codes.label(c.code).toUpperCase())}"></div>
        <div class="ct"><span class="tv" data-text="${isNaN(c.temperature) ? '--' : R(c.temperature)}"></span><span class="tu">°C</span></div>
        <div class="cf">FEELS ${deg(c.feelsLike)}</div>${tag ? `<div class="cday">${esc(tag)}</div>` : ''}</div>
      <div class="core-lh"><span style="color:${tempColor(lo)}">L ${deg(lo)}</span><span style="color:${tempColor(hi)}">H ${deg(hi)}</span></div>
    </div>
    ${isToday && S.w.obs && !Prefs.hiddenCore.includes('bom') ? bomLine(S.w.obs) : ''}
    ${Prefs.hiddenCore.includes('quick') ? '' : quickGrid(w, isToday)}
    ${Prefs.hiddenCore.includes('loadout') ? '' : loadout(w, isToday)}
    ${Prefs.hiddenCore.includes('comms') ? '' : cm.html}
    ${isToday && !Prefs.hiddenCore.includes('analysis') ? analysisPanel(S.w) : ''}
    ${isToday && !Prefs.hiddenCore.includes('ask') ? askPanel() : ''}
  </div>`;
  mountPanels($('#p-core'));
  Core.mount($('#core'), w);
  if ($('#comms')) typeComms($('#comms'), cm.tx);
  if ($('#anCons')) { fillAnalysis(); if (S.place) loadCons(); }
}
/* ---------- Analysis + Ask Skyfall (mirrors Android SmartUi) ---------- */
let consFor = '', consList = [], askQ = '', askA = '', askBusy = false, workW = null;
async function loadCons() {
  const k = placeKey(S.place.lat, S.place.lon) + ':' + Math.floor(Date.now() / (3 * HOUR));
  if (consFor !== k) { consFor = k; try { consList = await Smart.consensus(S.place.lat, S.place.lon); } catch { consList = []; } if (Smart.Commutes.get()) workW = await Smart.Commutes.work(); fillAnalysis(); }
}
function fillAnalysis() {
  const el = $('#anCons'); if (el) el.innerHTML = consList.length ? consList.slice(0, 4).map(c => `<div class="an-row"><span class="faint">${DOW[dow(T(c.date + 'T00:00'))]}</span><span style="color:${[M('#ff7a3d'), M('#ffd23d'), GOOD][c.level]}">${esc(c.text)}</span></div>`).join('') : '<div class="an-line dim">Comparing forecast models…</div>';
  const cm = $('#anCommute'), c = Smart.Commutes.get();
  if (cm && c && S.w) { const adv = Smart.Commutes.advice(S.w, workW, c, 16 * 60); cm.innerHTML = adv ? `<div class="an-lbl">COMMUTE</div><div class="an-line">${esc(adv)}</div>` : ''; }
}
function analysisPanel(w) {
  const bias = Smart.Bias.summary(), p = Smart.Plans.get(w), st = p && Smart.Plans.status(w, p), voted = Smart.Comfort.votedToday();
  const body = `<div class="an-lbl">FORECAST CONFIDENCE</div><div id="anCons"></div>
    <div class="an-sub">BoM, European, US and German models compared. Split = the forecast could go either way.</div>
    ${bias ? `<div class="an-line dim" style="margin-top:8px">${esc(bias)}</div>` : ''}
    <div class="an-lbl" style="margin-top:12px">HOW DID IT FEEL OUT THERE?</div>
    <div class="an-btns">${[['Colder', 1], ['About right', 0], ['Warmer', -1]].map(([t, v]) => `<button data-feel="${v}" ${voted ? 'disabled' : ''}>${t}</button>`).join('')}</div>
    <div class="an-sub">${esc(Smart.Comfort.label() || (voted ? 'Logged. Loadout tips adapt to you over a few days.' : 'One tap a day; loadout tips learn whether you run hot or cold.'))}</div>
    ${st ? `<div class="an-lbl" style="margin-top:12px">WATCHED PLAN</div><div class="an-line" style="color:${st.worse ? M('#ff7a3d') : 'var(--ink)'}">${st.worse ? '⚠ ' : '✓ '}${esc(st.text)}</div><button class="an-link" data-unplan>STOP WATCHING</button>` : ''}
    <div id="anCommute" style="margin-top:12px"></div>`;
  return panel('Analysis // in your browser', 'AI-04', body, { key: 'analysis', i: 3 });
}
function askPanel() {
  return panel('Ask Skyfall', 'Q-01', `<form class="ask" id="askForm"><input id="askQ" autocomplete="off" placeholder="Can I sail Sunday afternoon?" value="${esc(askQ)}">${askQ || askA ? '<button type="button" class="ask-x" data-askclear aria-label="Clear">✕</button>' : ''}<button ${askBusy ? 'disabled' : ''}>${askBusy ? '…' : 'ASK ›'}</button></form>${askA ? `<div class="ask-a">${esc(askA)}</div>` : ''}`, { key: 'ask', i: 4 });
}
async function runAsk(q) {
  if (!q.trim() || askBusy || !S.w) return; askQ = q; askBusy = true; askA = ''; renderCore();
  const alerts = Prefs.alertsOn ? Alerts.model(S.w, S.pollenKey && S.pollen ? S.pollen : Air.estimate(S.w)) : [];
  const data = Smart.askContext(S.w, S.place ? S.place.name : 'your area', alerts, Prefs.activities, q), p = Voice.persona();
  const sys = `You are Skyfall, a weather console. ${p ? `Persona: ${p.name} - ${p.tagline}.` : ''} Answer the user's question in 2-5 sentences of natural British English, in the persona's voice and humour, using ONLY the forecast data provided. Give a clear verdict first (yes/no/best time), then the numbers that matter. If the data doesn't cover it, say so. No markdown. Answer about the day and time under THE QUESTION IS ABOUT, using that day's hours and activity scores; don't mix in other days unless asked. Refer to days only as written in the data (today, tomorrow, Saturday 28 November); never write ISO dates and never invent times or numbers. Aim the humour at the weather and the situation, never insult the user.`;
  try { askA = await Smart.ask(sys, `Forecast data:\n${data}\n\nQuestion: ${q.trim()}`); } catch (e) { askA = String(e.message || e).slice(0, 220); }
  askBusy = false; renderCore();
}
document.addEventListener('submit', e => { if (e.target.id === 'askForm') { e.preventDefault(); $('#askQ').blur(); runAsk($('#askQ').value); } });
document.addEventListener('input', e => { if (e.target.id === 'askQ') askQ = e.target.value; });
document.addEventListener('focusin', e => { if (e.target.id === 'askQ') setTimeout(() => e.target.closest('section').scrollIntoView({ block: 'start', behavior: 'smooth' }), 300); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-askclear]')) { askQ = ''; askA = ''; renderCore(); return; }
  const f = e.target.closest('[data-feel]'); if (f) { Smart.Comfort.vote(+f.dataset.feel); renderCore(); return; }
  if (e.target.closest('[data-unplan]')) { Smart.Plans.clear(); renderCore(); renderGolf(); return; }
  const pl = e.target.closest('[data-pin]'); if (pl) { const a = curAct(), g = a && Activities.day(golfSource() && a.id === 'golf' ? golfSource() : S.w, S.golfDay, a), t = g && ([customWindow(golfSource() && a.id === 'golf' ? golfSource() : S.w, a, a.id === 'golf')].find(x => x && x.tee === +pl.dataset.pin) || g.windows.find(x => x.tee === +pl.dataset.pin));
    if (t) { Smart.Plans.is(a.id, t) ? Smart.Plans.clear() : Smart.Plans.pin(a.id, t); askNotify(); renderGolf(); renderCore(); } }
});
const smartNote = (title, body, tag) => { toast(title); pushNote(title, body, 'smart-' + tag); };
async function smartTick() { if (S.w && S.place) try { await Smart.proactive(S.w, S.place, Prefs.activities, smartNote); } catch (e) { console.warn('smart', e.message); } }
const typedSig = {};
function typeComms(el, tx) {
  const stamp = el.dataset.stamp, sig = JSON.stringify(tx), done = typedSig.comms === sig; typedSig.comms = sig;
  const line = (t, text, caret) => `<div class="tx ${t.serious ? 'serious' : ''}"><div class="st">${esc(stamp)}<span class="tg">${esc(t.tag)}</span></div><div class="b">${esc(text)}${caret ? '<span class="caret">█</span>' : ''}</div></div>`;
  if (done || reduce) { el.innerHTML = tx.map((t, i) => line(t, t.text, i === tx.length - 1)).join(''); return; }
  const id = String(Math.random()); el.dataset.tid = id;
  let li = 0, ci = 0;
  const step = () => {
    if (el.dataset.tid !== id || !el.isConnected) return;
    el.innerHTML = tx.slice(0, li).map(t => line(t, t.text, false)).join('') + (li < tx.length ? line(tx[li], tx[li].text.slice(0, ci), true) : '');
    if (li >= tx.length) { el.innerHTML = tx.map((t, i) => line(t, t.text, i === tx.length - 1)).join(''); return; }
    if (ci < tx[li].text.length) { ci = Math.min(tx[li].text.length, ci + 2); setTimeout(step, 28); } else { li++; ci = 0; setTimeout(step, 220); }
  };
  setTimeout(step, 900);
}

/** BoM station reading as metadata beside the Open-Meteo forecast: never used for the numbers. */
function bomLine(o) {
  const st = o.station.toUpperCase().replace(/[()]/g, '').replace(' AIRPORT', ' AP').slice(0, 22);
  return `<div class="m" style="text-align:center;font-size:9px;letter-spacing:1.5px;margin-top:-6px"><span class="ac">BOM // </span><span class="dim">${esc(st)} ${o.temperature.toFixed(1)}°${o.apparent != null ? ` · FEELS ${R(o.apparent)}°` : ''} · T-${R((Date.now() - o.at) / MIN)}M</span></div>`;
}

/* ---------- 24H ---------- */
function summary(w) {
  const now = w.hourly[0], ahead = w.hourly.slice(1, 25);
  const wet = now && (now.pop || 0) >= 50, rainAt = ahead.find(h => (h.pop || 0) >= 50);
  if (wet) { const clr = ahead.find(h => (h.pop || 0) < 30); return clr ? `PRECIP ACTIVE · CLEARING ≈ ${hm(clr.time)}` : 'PRECIP ACTIVE · NO CLEARANCE WITHIN 24H'; }
  if (rainAt) return `PRECIP INBOUND ≈ ${hm(rainAt.time)} · P=${rainAt.pop}%`;
  const peak = w.hourly.slice(0, 13).filter(h => !isNaN(h.temperature)).reduce((a, h) => (!a || h.temperature > a.temperature ? h : a), null);
  let s = 'NO PRECIP 24H';
  if (peak && peak !== now) s += ` · PEAK ${deg(peak.temperature)} @ ${hm(peak.time)}`;
  if (w.current.windGusts >= 40) s += ` · GUSTS ${R(w.current.windGusts)} KM/H`;
  return s;
}
function renderScan() {
  const w = S.w; if (!w) return;
  pIndex = 0;
  const hours = w.hourly.slice(0, 25), colW = 56;
  const sunEv = w.daily.flatMap(d => [d.sunrise, d.sunset]);
  const head = hours.map((h, i) => `<div class="m" style="width:${colW}px;flex:none;padding-left:2px;font-size:10px;color:${i ? 'var(--faint)' : 'var(--ac)'}">${i ? hm(h.time) : 'NOW'}</div>`).join('');
  const foot = hours.map(h => { const sun = sunEv.find(t => t >= h.time && t < h.time + HOUR), pop = h.pop || 0;
    return `<div style="width:${colW}px;flex:none;display:flex;flex-direction:column;align-items:center">${icon(h.code, h.isDay, 22)}<span class="m" style="font-size:9px;color:${sun ? AMBER : pop >= 40 ? 'var(--ac)' : 'var(--faint)'}">${sun ? '☼ ' + hm(sun) : pop > 0 ? pop + '%' : '·'}</span></div>`; }).join('');
  const rows = hours.slice(0, 12).map((h, i) => { const pop = h.pop || 0;
    return `<div class="trow reveal ${seen.has('ledger') ? 'seen' : ''}" style="--r:${i}"><span class="mono11" style="flex:.9;color:${i ? 'var(--dim)' : 'var(--ac)'}">${i ? hm(h.time) : 'NOW'}</span><span style="flex:.6">${icon(h.code, h.isDay, 18)}</span>
      <span class="d" style="flex:.8;font-weight:600;font-size:16px;color:${tempColor(h.temperature)}">${deg(h.temperature)}</span><span style="flex:1.3;display:flex;align-items:center;gap:4px">${windArrow(h.dir)}<span class="mono11 ink">${R(h.wind)}</span></span>
      <span class="mono11" style="flex:.8;color:${h.gust >= 40 ? AMBER : 'var(--dim)'}">${R(h.gust)}</span><span class="mono11" style="flex:1.1;color:${pop >= 50 ? 'var(--ac)' : 'var(--dim)'}">${h.precip >= 0.1 ? `${pop}% ${f1(h.precip)}` : pop + '%'}</span></div>`; }).join('');
  $('#p-scan').innerHTML = `<div class="col">
    ${panel('Temporal scan // 24h', 'CH-01', `<div class="m ink" style="font-size:11px;letter-spacing:1px;margin-bottom:12px">${esc(summary(w))}</div>
      <div class="scope-wrap"><div style="width:${colW * hours.length}px"><div style="display:flex">${head}</div><canvas id="scope" style="width:${colW * hours.length}px;height:132px;display:block"></canvas><div style="display:flex">${foot}</div></div></div>`, { key: 'scan', i: 0 })}
    ${panel('Hour ledger // 12h', 'CH-03', `<div class="th"><span style="flex:.9">TIME</span><span style="flex:.6"></span><span style="flex:.8">TEMP</span><span style="flex:1.3">WIND</span><span style="flex:.8">GUST</span><span style="flex:1.1">RAIN</span></div>${rows}<div class="tiny" style="margin-top:6px">WIND/GUST KM/H · RAIN P% + MM</div>`, { key: 'ledger', i: 1 })}
  </div>`;
  mountPanels($('#p-scan'));
  setTimeout(() => seen.add('ledger'), 1500);
  Scope.mount($('#scope'), hours);
}
/* Oscilloscope: dotted grid, precip bars, neon temperature trace drawn in, sweeping cursor. */
const Scope = (() => {
  let cv, hours, start = 0, raf = 0, lastKey = '';
  function draw(now) {
    raf = 0; if (!cv || !cv.isConnected || document.hidden) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const ac = AC(), trace = reduce ? 1 : Math.min(1, 1 - Math.pow(1 - (now - start) / 1600, 3) || 0), tr = Math.max(0, Math.min(1, trace));
    const temps = hours.map(h => h.temperature).filter(v => !isNaN(v)), lo = Math.min(...temps), hi = Math.max(...temps), span = hi - lo > 0.5 ? hi - lo : 1;
    const step = W / hours.length, top = 26, bottom = H - 8;
    x.setLineDash([2, 6]); x.strokeStyle = rgba(ac, .12); x.lineWidth = 1;
    for (let k = 0; k <= 3; k++) { const y = top + (bottom - top) * k / 3; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    x.setLineDash([]);
    hours.forEach((h, i) => { const p = (h.pop || 0) / 100; if (!p) return; const bh = (bottom - top) * p * tr; const g = x.createLinearGradient(0, bottom - bh, 0, bottom); g.addColorStop(0, rgba(ac, .05)); g.addColorStop(1, rgba(ac, .35)); x.fillStyle = g; x.fillRect(step * i + step * .3, bottom - bh, step * .4, bh); });
    const pts = hours.map((h, i) => [step * (i + .5), bottom - (bottom - top) * (((isNaN(h.temperature) ? lo : h.temperature) - lo) / span)]);
    const path = new Path2D(); path.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], mx = (ax + bx) / 2; path.bezierCurveTo(mx, ay, mx, by, bx, by); }
    const grad = x.createLinearGradient(0, 0, W, 0); hours.forEach((h, i) => grad.addColorStop(i / (hours.length - 1), tempColor(isNaN(h.temperature) ? lo : h.temperature)));
    x.save(); x.beginPath(); x.rect(0, 0, W * tr, H); x.clip();
    x.lineCap = 'round'; x.strokeStyle = grad;
    x.globalAlpha = .18; x.lineWidth = 10; x.stroke(path); x.globalAlpha = .4; x.lineWidth = 4; x.stroke(path); x.globalAlpha = 1; x.strokeStyle = INK; x.lineWidth = 1.4; x.stroke(path);
    x.font = `600 ${R(15 * CATALOG.fonts[THEME.display][1])}px '${THEME.display}', sans-serif`; x.textAlign = 'center';
    pts.forEach(([px, py], i) => { x.fillStyle = VOID; x.fillRect(px - 2.5, py - 2.5, 5, 5); x.strokeStyle = tempColor(hours[i].temperature); x.lineWidth = 1.5; x.strokeRect(px - 2.5, py - 2.5, 5, 5); x.fillStyle = INK; x.fillText(deg(hours[i].temperature), px, py - 8); });
    x.restore();
    x.fillStyle = rgba(ac, .08); x.fillRect(0, 0, step, H);
    const sx = reduce ? -100 : (((now / 1000) * .12) % 1) * W;
    const sg = x.createLinearGradient(sx - 60, 0, sx, 0); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, rgba(ac, .14)); x.fillStyle = sg; x.fillRect(sx - 60, 0, 60, H);
    x.strokeStyle = rgba(ac, .6); x.lineWidth = 1; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx, H); x.stroke();
    if (!reduce) raf = requestAnimationFrame(draw);
  }
  return {
    mount(c, h) { cv = c; hours = h; const k = String(h[0].time); if (k !== lastKey) { start = performance.now(); lastKey = k; } if (!raf) raf = requestAnimationFrame(draw); },
    replay() { start = performance.now(); if (!raf) raf = requestAnimationFrame(draw); },
  };
})();

/* ---------- 10D ---------- */
function ledBar(min, max, lo, hi, now, i) {
  const n = 22, span = hi - lo > 0 ? hi - lo : 1, ac = AC();
  const nowIdx = now != null && !isNaN(now) ? Math.round((now - lo) / span * (n - 1)) : null;
  return `<div style="flex:1;display:flex;gap:2px;height:10px;margin:0 6px">${Array.from({ length: n }, (_, k) => {
    const t = lo + span * (k + .5) / n, inR = !isNaN(min) && !isNaN(max) && t >= min - span / (2 * n) && t <= max + span / (2 * n);
    if (k === nowIdx) return `<i style="flex:1;background:${INK}" class="pulse"></i>`;
    return inR ? `<i style="flex:1;background:${tempColor(t)};box-shadow:0 0 0 1px ${rgba(tempColor(t), .25)};animation:pbody .25s ${(i * 80 + k * 30)}ms both;opacity:${seen.has('traj') ? 1 : 0}"></i>` : `<i style="flex:1;background:${rgba(ac, .08)}"></i>`;
  }).join('')}</div>`;
}
function renderTraj() {
  const w = S.w; if (!w) return;
  pIndex = 0;
  const lo = Math.min(...w.daily.map(d => d.min).filter(v => !isNaN(v))), hi = Math.max(...w.daily.map(d => d.max).filter(v => !isNaN(v)));
  const rows = w.daily.map((d, i) => `<div class="reveal ${seen.has('traj') ? 'seen' : ''}" style="--r:${i};display:flex;align-items:center;min-height:46px">
    <div style="width:54px;flex:none"><div class="m" style="font-size:12px;color:${i ? INK : 'var(--ac)'}">${i ? DOW[dow(d.ms)] : 'TODAY'}</div><div class="m faint" style="font-size:9px">${ddmm(d.date)}</div></div>
    ${icon(d.code, true, 24)}
    <span class="m ac" style="width:38px;padding-left:6px;font-size:10px">${(d.popMax ?? 0) >= 10 ? d.popMax + '%' : ''}</span>
    <span class="d dim" style="width:34px;font-size:16px">${deg(d.min)}</span>
    ${ledBar(d.min, d.max, lo, hi, i === 0 ? w.current.temperature : null, i)}
    <span class="d" style="width:34px;padding-left:4px;font-size:16px;font-weight:600">${deg(d.max)}</span></div>`).join('');
  $('#p-traj').innerHTML = `<div class="col">${panel(`${w.daily.length}-day trajectory`, 'CH-02', rows, { key: 'traj', i: 0 })}</div>`;
  mountPanels($('#p-traj'));
  setTimeout(() => seen.add('traj'), 2400);
}

/* ---------- DATA: telemetry tiles (UV, wind, humidity, feels, precip, visibility, pressure, cloud) + solar orbit ---------- */
const sweepAttr = (from, to) => `data-sweep="${to}" data-from="${from}"`;
function renderData() {
  const w = S.w; if (!w) return;
  pIndex = 0;
  const c = w.current, now = w.hourly[0] || {}, today = w.daily[0], ac = AC();
  const tile = (title, code, body, i) => panel(title, code, body, { key: 'tile-' + code, i });
  // UV
  const uv = now.uv || 0, uvLevel = uv < 3 ? 'LOW' : uv < 6 ? 'MODERATE' : uv < 8 ? 'HIGH' : uv < 11 ? 'V.HIGH' : 'EXTREME';
  const uvCol = uv < 3 ? GOOD : uv < 6 ? M('#ffe14d') : uv < 8 ? M('#ff9a3d') : uv < 11 ? ALERT : MAGENTA, uvF = Math.max(0, Math.min(1, uv / 11));
  const uvSegs = Array.from({ length: 22 }, (_, k) => { const a0 = 180 + 180 * k / 22 + 1, a1 = a0 + 180 / 22 - 2, r = 54, cx = 60, cy = 62, p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1), on = k < Math.round(22 * uvF);
    return `<path d="M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}" stroke="${on ? lerpHex(GOOD, MAGENTA, k / 22) : rgba(ac, .1)}" stroke-width="5" fill="none" ${on ? `style="opacity:0;animation:pbody .15s ${k * 45}ms forwards"` : ''}/>`; }).join('');
  const uvT = tile('UV index', 'T-01', `<div style="position:relative;height:62px"><svg viewBox="0 0 120 64" style="width:100%;height:62px" preserveAspectRatio="xMidYMax meet">${uvSegs}</svg>
      <div class="d" style="position:absolute;left:0;right:0;bottom:-2px;text-align:center;font-weight:300;font-size:30px;color:${uvCol}">${R(uv)}</div></div>
    <div class="m" style="font-size:12px;letter-spacing:2px;color:${uvCol}">${uvLevel}</div>${note(today.uvMax != null ? `Peak ${R(today.uvMax)}${today.uvMax >= 3 ? ' · shield advised' : ''}` : '')}`, 0);
  // Wind vector
  const windT = tile('Wind vector', 'T-02', `<div style="display:flex;align-items:center"><div style="flex:1">${big(String(R(c.windSpeed)), 'KM/H')}<div class="m ac" style="font-size:10px">FROM ${compass16(c.windDirection)}</div>${note(`Gust ${R(c.windGusts)}`)}</div>
    <svg class="radar" viewBox="0 0 64 64" width="64" height="64"><g stroke="${rgba(ac, .18)}" fill="none"><circle cx="32" cy="32" r="10.7"/><circle cx="32" cy="32" r="21.3"/><circle cx="32" cy="32" r="31.5"/><path d="M32 0V64M0 32H64"/></g>
      <defs><linearGradient id="rsw" x1="0" x2="1"><stop offset="0" stop-color="${ac}" stop-opacity="0"/><stop offset="1" stop-color="${ac}" stop-opacity=".35"/></linearGradient></defs>
      <path class="sw" d="M32 32L32 0A32 32 0 0 1 59.7 16z" fill="url(#rsw)"/>
      <g style="transform-origin:32px 32px;transform:rotate(${c.windDirection + 180}deg);transition:transform 1.6s cubic-bezier(.4,0,.2,1)" ${sweepAttr(0, c.windDirection + 180)}><path d="M32 48V6.4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M32 4.4l-5 9h10z" fill="${INK}"/></g></svg></div>`, 1);
  // Humidity ring
  const hum = c.humidity || 0, lit = Math.round(32 * hum / 100);
  const ticks = Array.from({ length: 32 }, (_, k) => { const a = -Math.PI / 2 + 2 * Math.PI * k / 32, r = 27, ri = r * .72; return `<line x1="${30 + ri * Math.cos(a)}" y1="${30 + ri * Math.sin(a)}" x2="${30 + r * Math.cos(a)}" y2="${30 + r * Math.sin(a)}" stroke="${k < lit ? ac : rgba(ac, .12)}" stroke-width="3" stroke-linecap="round" ${k < lit ? `style="opacity:0;animation:pbody .1s ${k * 35}ms forwards"` : ''}/>`; }).join('');
  const humT = tile('Humidity', 'T-03', `<div style="display:flex;align-items:center"><div style="flex:1">${big(String(hum), '%')}${note(now.dew != null ? `Dew pt ${deg(now.dew)}` : '')}</div><svg viewBox="0 0 60 60" width="60" height="60">${ticks}</svg></div>`, 2);
  // Apparent temp
  const delta = isNaN(c.feelsLike) ? 0 : c.feelsLike - c.temperature, fpos = (Math.max(-8, Math.min(8, delta)) + 8) / 16;
  const feelsT = tile('Apparent temp', 'T-04', `${big(String(R(c.feelsLike)), '°C', tempColor(c.feelsLike))}
    <svg viewBox="0 0 160 14" preserveAspectRatio="none" style="width:100%;height:14px;margin-top:6px;overflow:visible"><line x1="0" y1="7" x2="160" y2="7" stroke="${rgba(ac, .2)}" stroke-width="2"/>${Array.from({ length: 9 }, (_, k) => `<line x1="${k * 20}" x2="${k * 20}" y1="4" y2="10" stroke="${rgba(ac, .3)}"/>`).join('')}<line x1="80" x2="80" y1="0" y2="14" stroke="${INK}"/></svg>
    <div style="position:relative;height:0"><i style="position:absolute;top:-11px;left:calc(${(fpos * 100).toFixed(1)}% - 4px);width:8px;height:8px;border-radius:50%;background:${tempColor(c.feelsLike)}"></i></div>
    ${note(delta <= -2 ? `Δ ${R(delta)}° · wind chill` : delta >= 2 ? `Δ +${R(delta)}° · humidity load` : 'Δ ≈ 0 · nominal')}`, 3);
  // Precipitation
  const next = w.hourly.slice(0, 12).map(h => (h.pop || 0) / 100);
  const precipT = tile('Precipitation', 'T-05', `${big(f1(today.precipSum || 0), 'MM')}
    <div style="display:flex;align-items:flex-end;height:30px;margin-top:8px">${next.map((p, k) => `<i style="flex:1;margin:0 4%;height:${Math.max(2, p * 30)}px;background:${p >= .5 ? ac : rgba(ac, .35)};transform-origin:bottom;animation:grow 1s ${k * 40}ms both"></i>`).join('')}</div>
    ${note(`Next 12h · P(max) ${today.popMax || 0}%`)}`, 4);
  // Visibility
  const vis = now.visibility, km = (vis || 0) / 1000, vLabel = vis == null ? '--' : km >= 10 ? String(R(km)) : f1(km);
  const vF = vis == null ? 0 : Math.max(0, Math.min(1, (Math.log10(Math.max(.1, km)) + 1) / (Math.log10(50) + 1)));
  const visT = tile('Visibility', 'T-06', `${big(vLabel, 'KM')}
    <svg viewBox="0 0 200 16" preserveAspectRatio="none" style="width:100%;height:16px;margin-top:10px"><line x1="0" y1="14" x2="200" y2="14" stroke="${rgba(ac, .3)}"/>${Array.from({ length: 21 }, (_, k) => `<line x1="${k * 10}" x2="${k * 10}" y1="14" y2="${k % 5 ? 10 : 6}" stroke="${rgba(ac, .35)}"/>`).join('')}
      <rect x="0" y="11" height="3" width="${200 * vF}" fill="${rgba(ac, .25)}"/><line x1="${200 * vF}" x2="${200 * vF}" y1="0" y2="14" stroke="${INK}" stroke-width="2"/></svg>
    ${note(vis == null ? '' : km < 1 ? 'Fog · severely limited' : km < 5 ? 'Haze · reduced' : 'Optical range clear')}`, 5);
  // Pressure dial
  const p = c.pressure, pF = isNaN(p) || p == null ? .5 : Math.max(0, Math.min(1, (p - 970) / 80));
  const pt = (a, r) => [29 + r * Math.cos(a * Math.PI / 180), 29 + r * Math.sin(a * Math.PI / 180)];
  const [ax0, ay0] = pt(135, 24.6), [ax1, ay1] = pt(45, 24.6);
  const dialTicks = Array.from({ length: 9 }, (_, k) => { const a = 135 + 270 * k / 8, [x0, y0] = pt(a, 18), [x1, y1] = pt(a, 21.5); return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${rgba(ac, .5)}" stroke-width="1.5"/>`; }).join('');
  const presT = tile('Pressure', 'T-07', `<div style="display:flex;align-items:center"><div style="flex:1">${big(p == null || isNaN(p) ? '--' : String(R(p)), 'HPA')}${note(p == null || isNaN(p) ? '' : p < 1000 ? 'Low · unsettled' : p > 1022 ? 'High · stable' : 'Normal band')}</div>
    <svg viewBox="0 0 58 58" width="58" height="58"><path d="M${ax0} ${ay0}A24.6 24.6 0 1 1 ${ax1} ${ay1}" stroke="${rgba(ac, .18)}" stroke-width="2" fill="none"/>${dialTicks}
      <g style="transform-origin:29px 29px;transform:rotate(${135 + 270 * pF}deg);transition:transform 1.5s cubic-bezier(.4,0,.2,1)" ${sweepAttr(135, 135 + 270 * pF)}><line x1="29" y1="29" x2="52.2" y2="29" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g><circle cx="29" cy="29" r="3" fill="${ac}"/></svg></div>`, 6);
  // Cloud cover grid
  const cover = c.cloudCover || 0, litC = Math.round(64 * cover / 100);
  const cloudT = tile('Cloud cover', 'T-08', `${big(String(cover), '%')}
    <div style="display:grid;grid-template-columns:repeat(16,1fr);gap:2px;margin-top:8px;max-width:180px">${Array.from({ length: 64 }, (_, k) => `<i style="aspect-ratio:1;border-radius:1.5px;background:${k < litC ? rgba(ac, .85) : rgba(ac, .1)};${k < litC ? `animation:pbody .1s ${k * 20}ms both;opacity:0` : ''}"></i>`).join('')}</div>`, 7);
  // Solar orbit
  const nowL = localNow(w.off), total = Math.max(1, today.sunset - today.sunrise), f = Math.max(0, Math.min(1, (nowL - today.sunrise) / total));
  const up = nowL > today.sunrise && nowL < today.sunset;
  const dur = ms => `${Math.floor(ms / HOUR)}H ${String(Math.floor(ms % HOUR / MIN)).padStart(2, '0')}M`;
  const countdown = nowL < today.sunrise ? `SUNRISE T-${dur(today.sunrise - nowL)}` : up ? `SUNSET T-${dur(today.sunset - nowL)}` : 'SOLAR CYCLE COMPLETE';
  const OW = 320, OH = 100, base = OH - 4, rx = OW / 2 - 10, ry = base - 8, cx = OW / 2;
  const at = q => { const a = Math.PI * (1 - q); return [cx + rx * Math.cos(a), base - ry * Math.sin(a)]; };
  const orbit = Array.from({ length: 81 }, (_, k) => at(k / 80).map(v => v.toFixed(1)).join(' ')).join(' L');
  const doneN = Math.max(1, Math.round(80 * f)), donePath = Array.from({ length: doneN + 1 }, (_, k) => at(f * k / doneN).map(v => v.toFixed(1)).join(' ')).join(' L');
  const [sx, sy] = at(f);
  const solar = panel('Solar orbit', 'T-09', `<div style="display:flex;justify-content:space-between">${readout('Rise', hm(today.sunrise), AMBER)}${readout('Daylight', dur(total))}${readout('Set', hm(today.sunset), M('#ff7a3d'), 'text-align:right')}</div>
    <svg class="orbit" viewBox="0 0 ${OW} ${OH}" style="width:100%;margin-top:10px;overflow:visible"><defs><linearGradient id="og"><stop offset="0" stop-color="#ff7a3d"/><stop offset="1" stop-color="${AMBER}"/></linearGradient></defs>
      <path class="dash" d="M${orbit}" fill="none" stroke="${rgba(ac, .25)}" stroke-dasharray="4 6"/>
      <path d="M${donePath}" fill="none" stroke="url(#og)" stroke-width="2" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" style="animation:trace 2s cubic-bezier(.4,0,.2,1) forwards"/>
      <line x1="0" y1="${base}" x2="${OW}" y2="${base}" stroke="${rgba(ac, .4)}"/>
      ${up ? `<circle cx="${sx}" cy="${sy}" r="14" fill="${rgba(AMBER, .25)}" class="sunpulse"/><circle cx="${sx}" cy="${sy}" r="5" fill="${AMBER}"/><circle cx="${sx}" cy="${sy}" r="9" fill="none" stroke="${AMBER}" class="sunpulse"/>` : `<circle cx="${sx}" cy="${sy}" r="4" fill="none" stroke="var(--faint)"/>`}</svg>
    <div class="m ac" style="font-size:11px;letter-spacing:2px;margin-top:8px">${countdown}</div>`, { key: 'solar', i: 8 });
  const o = w.obs;
  $('#p-data').innerHTML = `<div class="col"><div class="tiles">${uvT}${windT}${humT}${feelsT}${precipT}${visT}${presT}${cloudT}</div>${solar}
    <div class="footer">DATA // OPEN-METEO.COM (CC BY 4.0) · NATIONAL MODEL BLEND${o ? `\nBOM // ${esc(o.station.toUpperCase())} ${o.temperature.toFixed(1)}° · ${R((Date.now() - o.at) / MIN)} MIN OLD · REFERENCE ONLY` : ''}\nSKYFALL ATMOS WEB</div></div>`;
  mountPanels($('#p-data'));
}

/* ---------- GOLF ---------- */
function scoreRing(score, size = 104) {
  const n = 40, r = size / 2 - 4 - 3.5, c = size / 2, lit = Math.round(n * score / 100), ac = AC();
  const segs = Array.from({ length: n }, (_, k) => { const a0 = -90 + 360 * k / n + 1.5, a1 = a0 + 360 / n - 3, p = a => [c + r * Math.cos(a * Math.PI / 180), c + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1), on = k < lit;
    return `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" stroke="${on ? scoreColor(k * 100 / n) : rgba(ac, .1)}" stroke-width="7" fill="none" ${on ? `style="opacity:0;animation:pbody .08s ${k * 25}ms forwards"` : ''}/>`; }).join('');
  return `<div style="position:relative;width:${size}px;height:${size}px;flex:none"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${segs}</svg>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center"><span class="d" style="font-weight:300;font-size:34px;line-height:1;color:${scoreColor(score)}" data-decode="${score}">${score}</span><span class="m dim" style="font-size:8px;letter-spacing:1.2px">SCORE · GRADE ${Golf.grade(score)}</span></div></div>`;
}
const actWords = () => { const a = curAct(), golf = !a || a.id === 'golf'; return { golf, sw: golf ? 'TEE' : 'START', name: golf ? 'Golf' : a.name, hrs: golf ? Golf.ROUND : a.hours }; };
function scoreSummary(date, slot, g, i) {
  const ac = AC(), isBest = slot && slot === g.best, W = actWords();
  const title = `${W.name} score // ${DOW[dow(T(date + 'T00:00'))]} ${ddmm(date)}`;
  if (!slot) return panel(title, 'G-01', `<div class="m dim" style="font-size:11px">NO PLAYABLE DAYLIGHT WINDOW</div>`, { key: 'gscore', i });
  return panel(title, 'G-01', `<div style="display:flex;align-items:center;gap:14px">${scoreRing(slot.score)}
      <div style="flex:1"><div class="m" style="font-size:10px;letter-spacing:2px;color:${isBest ? ac : 'var(--faint)'}">${isBest ? `OPTIMAL ${W.sw} ◆` : `SELECTED ${W.sw}`}</div>
        <div class="d" style="font-weight:300;font-size:38px;line-height:1.05" data-decode="${hm(slot.tee)}">${hm(slot.tee)}</div>
        <div class="m ac" style="font-size:10px;letter-spacing:1px">${W.golf ? 'ROUND' : 'WINDOW'} ${hm(slot.tee)}–${hm(slot.tee + W.hrs * HOUR)}</div>
        ${!isBest && g.best ? `<div class="m faint" style="font-size:9px;letter-spacing:1px">BEST: ${hm(g.best.tee)} · ${g.best.score}</div>` : ''}</div></div>
    <div style="display:flex;justify-content:space-between;margin-top:12px">${readout('Temp', `${deg(slot.tMin)}–${deg(slot.tMax)}`, tempColor(slot.tMax))}${readout('Wind', `${R(slot.wind)} ${compass16(slot.dir)}`)}${readout('Gust', R(slot.gust), slot.gust >= 40 ? AMBER : INK)}${readout('Rain', slot.pop + '%', slot.pop >= 40 ? ac : INK)}${readout('UV', R(slot.uv), slot.uv >= 8 ? ALERT : INK)}</div>
    <div class="m" style="font-size:10px;letter-spacing:1px;margin-top:10px;color:${slot.limiter === 'NONE' ? ac : AMBER}">GRADE ${Golf.grade(slot.score)} · MAIN LIMITER: ${slot.limiter}</div>
    <div class="tiny" style="margin-top:6px">${W.golf ? 'THE SCORE IS PLAYABILITY FOR A 4-HOUR ROUND FROM THIS TEE TIME: 100 MINUS PENALTIES FOR LIGHTNING, RAIN, WIND, HEAT OR COLD AND UV. NOT A CHANCE OF RAIN.' : `THE SCORE IS HOW GOOD A ${W.hrs}-HOUR WINDOW FROM THIS START IS FOR ${W.name.toUpperCase()}: 100 MINUS PENALTIES FOR WHAT MATTERS TO IT. NOT A CHANCE OF RAIN.`}</div>`, { key: 'gscore', i });
}
const pinBtn = (id, t) => `<button class="an-link" data-pin="${t.tee}">${Smart.Plans.is(id, t) ? '◉ WATCHING THIS PLAN · TAP TO STOP' : '○ WATCH THIS PLAN · ALERT ME IF IT GETS WORSE'}</button>`;
function uplink(date, slot, g) {
  const a0 = curAct(), a = a0 && a0.id === 'golf' && Voice.line('ACT', 'NONE') ? a0 : a0;
  if (a && (a.id !== 'golf' || Voice.line('ACT', 'NONE'))) {
    const base = Activities.brief(a, slot, date), fr = slot && ActFresh.get(a, slot, date);
    const text = fr ? base.split(' · ')[0] + ' · ' + fr : base;
    return { html: panel(`${a.name} // briefing`, a.tag, `<div class="uplink" id="uplink"></div>${slot ? `<div class="tiny" style="margin-top:8px">RE: ${hm(slot.tee)} START · SCORE ${slot.score} · GRADE ${Golf.grade(slot.score)}</div>${pinBtn(a.id, slot)}` : ''}`, { key: 'uplink', i: 0 }), text };
  }
  const lines = Caddie.dayLines(g), gd = Activities.find('golf'), base0 = slot ? lines[slot.tee] || lines[slot.tee - slot.tee % HOUR] || Caddie.banter(g) : Caddie.banter(g);
  // Saturdays keep the house opener, but the rest is written fresh like any other day.
  const fr = slot && gd ? ActFresh.get(gd, slot, date) : null, text = fr ? (base0.startsWith(Caddie.SAT) && !fr.startsWith(Caddie.SAT) ? Caddie.SAT + ' ' + fr : fr) : base0;
  const freq = (121.5 + (Math.floor(T(date + 'T00:00') / DAY) % 37) * .25).toFixed(2);
  return { html: panel('Fairway uplink // transmission', `FQ ${freq}`, `<div class="uplink" id="uplink"></div>${slot ? `<div class="tiny" style="margin-top:8px">RE: ${hm(slot.tee)} SLOT · SCORE ${slot.score} · GRADE ${Golf.grade(slot.score)}</div>${pinBtn('golf', slot)}` : ''}`, { key: 'uplink', i: 0 }), text };
}
function typeUplink(el, text) {
  const op = Caddie.SAT, render = n => { const t = text.slice(0, n); const k = text.startsWith(op) ? Math.min(t.length, op.length) : 0;
    el.innerHTML = `<span class="ac">${esc(t.slice(0, k))}</span>${esc(t.slice(k))}<span class="caret">█</span>`; };
  if (reduce || typedSig.uplink === text) { typedSig.uplink = text; render(text.length); return; }
  typedSig.uplink = text;
  const id = String(Math.random()); el.dataset.tid = id; let n = 0; render(0);
  const step = () => { if (el.dataset.tid !== id || !el.isConnected) return; n = Math.min(text.length, n + 1); render(n); if (n < text.length) setTimeout(step, 14); };
  setTimeout(step, 250);
}
/* Animated calculation: counter starts at 100, each deduction (biggest first) lands in turn with its bar filling
   while the counter and meter tick down, finishing on the score and grade. */
function breakdown(t) {
  const ac = AC(), ds = t.deductions.slice().sort((a, b) => b.points - a.points);
  const rows = ds.map((d, i) => { const hot = d.points >= 15;
    return `<div class="ded calc-row" data-step="${i}" data-pts="${d.points}" style="opacity:0;transform:translateY(8px);transition:opacity .35s,transform .35s"><span class="k" style="color:${hot ? AMBER : INK}">${d.label}</span><div class="mid"><div class="m dim" style="font-size:9px">${esc(d.detail)}</div><div class="dbar"><i style="width:0;transition:width .75s cubic-bezier(.4,0,.2,1);background:${hot ? AMBER : ac}" data-w="${Math.max(2, Math.min(100, d.points / 80 * 100))}"></i></div></div><span class="dv" style="color:${hot ? AMBER : INK}">−${d.points}</span></div>`; }).join('');
  return panel(`How ${t.score} is calculated // ${hm(t.tee)} ${actWords().sw.toLowerCase()}`, 'G-02', `<div id="calc" data-score="${t.score}" data-grade="${Golf.grade(t.score)}">
    <div style="display:flex;align-items:flex-end"><span class="d calc-n" style="font-weight:300;font-size:56px;line-height:1">100</span><span class="m dim" style="font-size:12px;margin:0 0 10px 4px">/100</span><span style="flex:1"></span><span class="m calc-g faint" style="font-size:12px;letter-spacing:2px;margin-bottom:10px">CALCULATING…</span></div>
    <div style="position:relative;height:10px;background:color-mix(in srgb,var(--ac) 8%,transparent);margin:6px 0 12px"><i class="calc-m" style="position:absolute;left:0;top:0;bottom:0;width:100%"></i><span style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),rgba(0,0,0,.5) 0 10%)"></span></div>
    <div class="ded" style="height:26px"><span class="k ink">START</span><span class="mid m faint" style="font-size:9px">perfect conditions</span><span class="dv good">100</span></div>
    ${rows || '<div class="m dim" style="font-size:10px">NO DEDUCTIONS. SUSPICIOUS.</div>'}
    <div class="calc-end" style="opacity:0;transition:opacity .4s"><div style="height:1px;background:${rgba(ac, .3)};margin:6px 0"></div>
      <div class="ded"><span class="k ac">SCORE</span><span class="mid m dim" style="font-size:9px">main limiter: ${t.limiter.toLowerCase()}</span><span class="dv" style="font-size:20px;color:${scoreColor(t.score)}">${t.score}</span></div></div>
    <div style="display:flex;align-items:center;margin-top:8px"><span class="tiny" style="flex:1">GRADES · A 85+ · B 70+ · C 55+ · D 40+ · F BELOW</span><button class="m ac calc-replay" style="font-size:10px;padding:8px 6px">[REPLAY]</button></div></div>`, { key: 'gbreak', i: 0 });
}
function runCalc(root) {
  if (!root) return;
  const id = String(Math.random()); root.dataset.run = id;
  const n = root.querySelector('.calc-n'), m = root.querySelector('.calc-m'), g = root.querySelector('.calc-g'), end = root.querySelector('.calc-end');
  const rows = [...root.querySelectorAll('.calc-row')], score = +root.dataset.score;
  const show = v => { const r = Math.round(v); n.textContent = r; n.style.color = scoreColor(r); m.style.width = v + '%'; m.style.background = scoreColor(r); };
  rows.forEach(r => { r.style.opacity = 0; r.style.transform = 'translateY(8px)'; r.querySelector('i').style.width = 0; });
  end.style.opacity = 0; g.textContent = 'CALCULATING…'; g.style.color = 'var(--faint)'; show(100);
  const finish = () => { show(score); end.style.opacity = 1; g.textContent = 'GRADE ' + root.dataset.grade; g.style.color = scoreColor(score); };
  if (reduce) { rows.forEach(r => { r.style.opacity = 1; r.style.transform = 'none'; r.querySelector('i').style.width = r.querySelector('i').dataset.w + '%'; }); finish(); return; }
  let acc = 100, k = 0;
  const tween = (from, to, ms, done) => { const t0 = performance.now(); const f = now => { if (root.dataset.run !== id) return; const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3); show(from + (to - from) * e); p < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); };
  const next = () => {
    if (root.dataset.run !== id || !root.isConnected) return;
    if (k >= rows.length) { finish(); return; }
    const r = rows[k++], pts = +r.dataset.pts, from = acc; acc = Math.max(0, acc - pts);
    r.style.opacity = 1; r.style.transform = 'none'; const bar = r.querySelector('i'); requestAnimationFrame(() => (bar.style.width = bar.dataset.w + '%'));
    tween(from, acc, 750, () => setTimeout(next, 300));
  };
  setTimeout(next, 500);
}
function golfBag() { const b = Store.get('golfBag2', null); return b && b.clubs && b.clubs.length === BallFlight.CLUBS.length ? b : BallFlight.defaultBag('female'); }
function terrainPanel(w, t, act) {
  const a = Terrain.advise(w, t.tee, Math.max(1, act.hours), act.id === 'trailrunning'), ac = AC(), vc = v => v === 'GOOD' ? GOOD : v === 'OK' ? AMBER : '#FF5A4E';
  return panel(`Terrain // ${hm(t.tee)}`, 'R-01', `<div class="tiny">BEST SURFACE</div><div style="font:600 22px var(--fd),system-ui,sans-serif;color:${ac};margin-top:2px">${a.best.name}</div>
    <div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.9);margin:4px 0 10px">${esc(a.best.why)}</div>
    ${a.surfaces.slice(1).map((s, i) => `<div class="reveal seen" style="--r:${i};display:flex;gap:8px;padding:5px 0;align-items:flex-start"><div style="flex:1"><div class="m ink" style="font-size:10px;letter-spacing:1px">${s.name}</div><div style="font-size:12px;line-height:17px;color:var(--dim)">${esc(s.why)}</div></div><span class="m" style="font-size:9px;letter-spacing:1px;color:${vc(s.verdict)};border:1px solid ${vc(s.verdict)};padding:3px 6px">${s.verdict}</span></div>`).join('')}
    <div class="tiny" style="margin-top:10px">SHOES</div><div style="font-size:13px;line-height:19px">${esc(a.shoes)}</div>
    <div class="tiny" style="margin-top:10px">ROUTE</div>${a.tips.map(x => `<div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.9)">· ${esc(x)}</div>`).join('')}`, { key: 'terrain', i: 1 });
}
function howPanel(t) {
  const ac = AC(), temp = isNaN(t.tMin) ? NaN : (t.tMin + t.tMax) / 2, src = golfSource() || S.w, elev = (src && src.elev) || 0, bag = golfBag(), hg = Store.get('golfHeading', -1), hd = hg >= 0 ? hg : null;
  const rs = BallFlight.explain(bag, { t: temp, rh: isNaN(t.rh) ? undefined : t.rh, pMsl: isNaN(t.pres) ? undefined : t.pres, elev, wind: t.wind, from: t.dir, heading: hd });
  if (!rs.length) return panel('No clubs', 'H-00', '<div class="tiny">TICK SOME CLUBS IN THE BAG TAB.</div>', { key: 'hnone', i: 0 });
  const sg = x => (x > 0.05 ? '+' : x < -0.05 ? '−' : '') + Math.abs(x).toFixed(1), cl = x => x > 0.05 ? GOOD : x < -0.05 ? AMBER : 'var(--dim)';
  const cell = (v, c) => `<span style="color:${c}">${v}</span>`, lc = n => ({ 'P WEDGE': 'pitching wedge', 'G WEDGE': 'gap wedge', 'S WEDGE': 'sand wedge', 'L WEDGE': 'lob wedge' })[n] || n.toLowerCase();
  const amt = x => Math.abs(x) < 0.5 ? 'less than half a metre' : `${sg(x)} m`;
  const tbl = (head, rows, cls) => `<div class="htab ${cls}"><div class="r th">${head.map(h => `<span>${h}</span>`).join('')}</div>${rows.map((r, i) => `<div class="r reveal seen" style="--r:${i}">${r.join('')}</div>`).join('')}</div>`;
  const d = rs[0], mid = rs.find(r => r.club === '7 IRON') || rs[rs.length >> 1], we = rs[rs.length - 1];
  const para = (h, b) => `<div class="m" style="font-size:9px;letter-spacing:1.5px;color:${ac};margin:12px 0 4px">${h}</div><div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.88)">${b}</div>`;
  return panel(`Today, by cause // ${hm(t.tee)}`, 'H-01', tbl(['CLUB', 'TEMP', 'HUMID', 'PRESS', ...(hd != null ? ['WIND'] : []), 'TOTAL'], rs.map(r => [`<span class="mono11 ink">${r.club}</span>`, cell(sg(r.today.temp), cl(r.today.temp)), cell(sg(r.today.humid), cl(r.today.humid)), cell(sg(r.today.press), cl(r.today.press)), ...(hd != null ? [cell(sg(r.today.wind), cl(r.today.wind))] : []), cell(sg(r.today.total), cl(r.today.total))]), hd != null ? 'c6' : 'c5')
      + `<div class="tiny" style="margin-top:6px">METRES OF CARRY VS YOUR BAG NUMBER (STANDARD AIR). ${hd == null ? 'PICK YOUR SHOT HEADING IN FLIGHT TO ADD THE WIND COLUMN.' : 'WIND = THE REAL WIND ANGLE FOR YOUR HEADING.'}</div>`, { key: 'h1', i: 0 })
    + panel('Sensitivity // per club', 'H-02', tbl(['CLUB', '+10°C', '+30%RH', '+500M', '10 INTO', '10 DOWN', '10 X'], rs.map(r => [`<span class="mono11 ink">${r.club}</span>`, cell(sg(r.warm), cl(r.warm)), cell(sg(r.humid), cl(r.humid)), cell(sg(r.high), cl(r.high)), cell(sg(r.into), cl(r.into)), cell(sg(r.down), cl(r.down)), cell('±' + r.drift.toFixed(1), ac)]), 'c7')
      + '<div class="tiny" style="margin-top:6px">METRES OF CARRY FROM ONE CHANGE AT A TIME, STARTING FROM STANDARD AIR. WIND IN KM/H; X = SIDEWAYS DRIFT IN A CROSSWIND.</div>', { key: 'h2', i: 1 })
    + panel('Your launch // modelled', 'H-03', tbl(['CLUB', 'MPH', 'LAUNCH', 'SPIN', 'APEX', 'LAND', 'HANG'], rs.map(r => [`<span class="mono11 ink">${r.club}</span>`, cell(r.speed, INK), cell(r.launch + '°', INK), cell(r.spin, INK), cell(r.apex + 'm', 'var(--dim)'), cell(r.land + '°', 'var(--dim)'), cell(r.hang + 's', 'var(--dim)')]), 'c7')
      + `<div class="tiny" style="margin-top:6px">BALL SPEED SOLVED SO EACH CLUB CARRIES YOUR BAG DISTANCE; LAUNCH AND SPIN FROM ${bag.profile.toUpperCase()} LAUNCH-MONITOR AVERAGES, ADJUSTED FOR YOUR SPEED.</div>`, { key: 'h3', i: 2 })
    + panel('What each factor does', 'H-04',
      para('TEMPERATURE', `Warm air is thinner, so the ball meets less drag (and slightly less lift). It's worth about ${amt(d.warm)} per 10°C on your ${lc(d.club)} and ${amt(mid.warm)} on your ${lc(mid.club)}. A cold ball also comes off the face a touch slower, which the model includes.`)
      + para('HUMIDITY', `Humid air is lighter, not heavier: water vapour weighs less than the nitrogen and oxygen it replaces. So muggy days help, but barely: ${amt(d.humid)} on your ${lc(d.club)} for +30% humidity. Rain, a wet ball or wet grass cost far more, and aren't modelled.`)
      + para('PRESSURE AND ALTITUDE', `Air pressure sets how many molecules the ball has to push through. High pressure means heavier air and shorter shots; higher ground means thinner air. 500 m of elevation changes your ${lc(d.club)} by ${amt(d.high)} and your ${lc(mid.club)} by ${amt(mid.high)}. Today's course sits at ${R(elev)} m.`)
      + para('WIND', `A headwind hurts more than a tailwind helps. Into the wind, airspeed over the ball rises, so drag and lift both grow; the ball climbs, stalls and drops short. Downwind, lift falls away and the ball comes down sooner. On your ${lc(mid.club)}, 10 km/h changes carry by ${amt(mid.into)} into it and ${amt(mid.down)} behind it. Wind is forecast at 10 m up and is slower near the ground, so the model strengthens it with height: high shots feel more wind than low ones.`)
      + para('CROSSWIND', `A crosswind pushes the ball sideways for its whole hang time, so longer flights drift more: about ±${d.drift.toFixed(1)} m on your ${lc(d.club)} and ±${we.drift.toFixed(1)} m on your ${lc(we.club)} per 10 km/h.`)
      + para('SPIN AND LAUNCH', `Backspin makes lift (the Magnus effect), which holds the ball up. Wedges spin hardest (about ${we.spin} rpm for your ${lc(we.club)}), so they balloon into the wind and land steepest (${we.land}°). Your ${lc(d.club)} spins least (about ${d.spin} rpm), flies flattest and lands at ${d.land}°. Spin fades about 4% each second in the air.`)
      + para("WHAT ISN'T MODELLED", 'Roll after landing (ground firmness), wet balls or grass, your lie, the tee or green being higher or lower than you, and side spin from a draw or fade. All numbers are carry.'), { key: 'h4', i: 3 })
    + avgHow(4);
}
function avgHow(i) { return panel('How AVG works', 'G-07', `<div class="m" style="font-size:9px;letter-spacing:1.5px;color:${AC()};margin:12px 0 4px">AVG</div><div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.88)">No distance entered. The club uses the average carry for your profile (Arccos on-course averages, converted to carry). Switch profile and every AVG club changes to that profile's averages.</div><div class="m" style="font-size:9px;letter-spacing:1.5px;color:${AC()};margin:12px 0 4px">YOURS</div><div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.88)">Press −5, −, + or +5 and the club becomes yours. The first press starts from the average shown. FLIGHT and HOW then use your number, and changing profile keeps it (the profile still sets the club's typical launch and spin).</div><div class="m" style="font-size:9px;letter-spacing:1.5px;color:${AC()};margin:12px 0 4px">AVG BUTTON</div><div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.88)">Clears your number for that club so it goes back to the average. CLEAR ALL MY DISTANCES does it for every club.</div><div class="m" style="font-size:9px;letter-spacing:1.5px;color:${AC()};margin:12px 0 4px">IN FLIGHT</div><div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.88)">A small ᵃ next to a carry means that club is still on the average. The note under the table says how many of your clubs you've entered.</div><div class="m" style="font-size:9px;letter-spacing:1.5px;color:${AC()};margin:12px 0 4px">SAVED</div><div style="font-size:13px;line-height:19px;color:rgba(var(--inkrgb),.88)">On this device only. The app and the web version each keep their own bag.</div>`, { key: 'gbaghow', i }); }
function bagPanel() {
  const bag = golfBag();
  return panel('Your bag', 'G-04', `<div class="hand"><span class="rl" style="flex:1">PLAYER</span><button data-bagprof="female" aria-pressed="${bag.profile === 'female'}">FEMALE</button><button data-bagprof="male" aria-pressed="${bag.profile === 'male'}">MALE</button></div>
      <div class="tiny" style="margin-bottom:8px">PROFILE SETS TYPICAL LAUNCH AND SPIN PER CLUB AND THE AVERAGE CARRY USED FOR ANY CLUB YOU HAVEN'T ENTERED (ARCCOS ON-COURSE AVERAGES, CONVERTED TO CARRY). ENTER YOUR OWN CALM-DAY CARRY AND IT'S USED INSTEAD.</div>
      <div class="bag">${bag.clubs.map((c, i) => { const v = BallFlight.carryOf(bag, i), mine = c.carry != null;
        return `<div class="br ${c.on ? '' : 'off'}"><button class="bchk" data-bagon="${i}" aria-pressed="${c.on}" aria-label="Use ${c.name}">${c.on ? '✓' : ''}</button><span class="bn">${c.name}</span><button data-bagstep="${i}:-5">−5</button><button data-bagstep="${i}:-1">−</button><span class="bv ${mine ? 'mine' : ''}">${v} m<small>${mine ? 'YOURS' : 'AVG'}</small></span><button data-bagstep="${i}:1">+</button><button data-bagstep="${i}:5">+5</button><button class="bavg" data-bagavg="${i}" ${mine ? '' : 'disabled'}>AVG</button></div>`; }).join('')}</div>
      <button class="bagreset" data-bagreset>CLEAR ALL MY DISTANCES</button>`, { key: 'gbag', i: 0 })
    + avgHow(1);
}
function flight(t) {
  const ac = AC(), temp = isNaN(t.tMin) ? NaN : (t.tMin + t.tMax) / 2, src = golfSource() || S.w, elev = (src && src.elev) || 0;
  const bag = golfBag(), heading = Store.get('golfHeading', -1), hd = heading >= 0 ? heading : null;
  const env = { t: temp, rh: isNaN(t.rh) ? undefined : t.rh, pMsl: isNaN(t.pres) ? undefined : t.pres, elev, from: t.dir };
  const tb = BallFlight.table(bag, { ...env, wind: t.wind, heading: hd });
  const first = bag.clubs.findIndex(c => c.on), gb = BallFlight.table({ ...bag, clubs: bag.clubs.map((c, i) => ({ ...c, on: i === first })) }, { ...env, wind: t.gust });
  const d = tb.rows[0] || { calm: 1, into: 1, down: 1, apex: 0, club: '' }, maxC = Math.max(d.down, d.calm, d.into, 1);
  const W = 320, H = 110, base = H - 4, DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], cmp = x => DIRS[Math.round(((x % 360) + 360) % 360 / 45) % 8];
  const arc = (c, apex, col, delay) => { const len = W * c / maxC * .96, p = `M0 ${base}Q${(len * .55).toFixed(1)} ${(base - apex * 2).toFixed(1)} ${len.toFixed(1)} ${base}`;
    return `<path d="${p}" stroke="${col}" stroke-opacity=".8" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle r="3" fill="${col}"><animateMotion dur="2.86s" begin="-${delay}s" repeatCount="indefinite" path="${p}"/></circle><line x1="${len}" x2="${len}" y1="${base - 6}" y2="${base}" stroke="${col}" stroke-opacity=".5"/>`; };
  const lefty = S.hand === 'L', from = compass16(t.dir);
  const notes = `WIND FROM ${from}. FOR A ${lefty ? 'LEFT-HANDER' : 'RIGHT-HANDER'}, A LEFT-TO-RIGHT WIND (FROM YOUR LEFT AT ADDRESS) FEEDS ${lefty ? 'A DRAW' : 'THE SLICE'}; RIGHT-TO-LEFT (FROM YOUR RIGHT) FEEDS ${lefty ? 'THE SLICE' : 'A DRAW'}. INTO A SLICE WIND, AIM INTO IT AND LET IT RIDE BACK. ON A HOLE PLAYING TOWARD THE ${from}, YOU'RE INTO IT: TEE IT LOWER, CLUB UP, SWING SMOOTHER.`;
  const dp = tb.air.densityPct, th = l => `<span class="m" style="font-size:calc(8px * var(--ls))">${l}</span>`;
  return panel(`Air & wind // ${hm(t.tee)}`, 'G-03', `<div style="display:flex">${readout('Air temp', isNaN(temp) ? '--' : R(temp) + '°', INK, 'flex:1')}${readout('Humidity', isNaN(t.rh) ? '--' : R(t.rh) + '%', INK, 'flex:1')}${readout('Pressure', R(tb.air.p) + ' hPa', INK, 'flex:1')}</div>
      <div style="display:flex;margin-top:8px">${readout('Air density', (dp > 0 ? '+' : '') + dp + '%', dp > 0 ? AMBER : GOOD, 'flex:1')}${readout('Wind', `${R(t.wind)} km/h ${cmp(t.dir)}`, INK, 'flex:1')}${readout('Gusts', `${R(t.gust)} km/h`, t.gust >= 40 ? AMBER : INK, 'flex:1')}</div>
      <div class="tiny" style="margin-top:8px">DENSER AIR = MORE DRAG = SHORTER. VS STANDARD 21°C · 50% RH · 1013 hPa · ${R(elev)} M ELEVATION.</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:110px;margin-top:12px" preserveAspectRatio="none"><line x1="0" y1="${base}" x2="${W}" y2="${base}" stroke="${rgba(ac, .3)}"/>${arc(d.calm, H * .36, INK, 0)}${arc(d.into, H * .44, AMBER, .94)}${arc(d.down, H * .30, GOOD, 1.9)}</svg>
      <div class="m" style="display:flex;font-size:8px;margin-top:4px"><span style="flex:1" class="ink">● CALM</span><span style="flex:1" class="amber">● INTO</span><span style="flex:1" class="good">● DOWN</span><span class="faint">${esc(d.club)} · APEX ${d.apex} M</span></div>`, { key: 'gflight', i: 0 })
    + panel('Carry table // metres', 'G-05', `<div class="tiny">YOUR SHOT HEADS</div><div class="headpick">${[[-1, '—'], ...DIRS.map((x, i) => [i * 45, x])].map(([deg, l]) => `<button data-head="${deg}" aria-pressed="${heading === deg}">${l}</button>`).join('')}</div>
      <div class="ctab bf ${hd != null ? 'plays' : ''}"><div class="r th" style="height:auto;padding-bottom:4px">${th('CLUB')}${th('BAG')}${th('TODAY')}${th('INTO')}${th('DOWN')}${th('X-DRIFT')}${hd != null ? th('PLAYS') : ''}</div>
      ${tb.rows.map((r, i) => `<div class="r reveal ${seen.has('gcarry') ? 'seen' : ''}" style="--r:${i}"><span class="mono11 ink" style="font-weight:400">${r.club}</span><span class="${r.custom ? 'ink' : 'faint'}" style="font-weight:500">${r.stock}${r.custom ? '' : 'ᵃ'}</span><span class="ink">${r.calm}</span><span class="amber">${r.into}</span><span class="good">${r.down}</span><span style="font-weight:500;color:${ac}">±${r.drift}</span>${hd != null ? `<span style="color:${ac}">${r.plays}${Math.abs(r.playsDrift) >= 1 ? (r.playsDrift > 0 ? ' R' + r.playsDrift : ' L' + -r.playsDrift) : ''}</span>` : ''}</div>`).join('')}</div>
      ${gb.rows[0] ? `<div class="m" style="font-size:9px;letter-spacing:1px;margin-top:8px;color:${t.gust >= 40 ? AMBER : 'var(--dim)'}">GUSTS ${R(t.gust)} KM/H: ${gb.rows[0].club} INTO ${gb.rows[0].into} M · DOWN ${gb.rows[0].down} M · DRIFT ±${gb.rows[0].drift} M</div>` : ''}
      <div class="tiny" style="margin-top:6px;color:${rgba(ac, .8)}">${bag.profile.toUpperCase()} PROFILE · ${bag.clubs.filter(c => c.on && c.carry != null).length} OF ${bag.clubs.filter(c => c.on).length} CLUBS ENTERED, ᵃ = AVERAGE FOR CLUBS YOU HAVEN'T SET (EDIT IN THE BAG TAB).</div>
      <div class="tiny" style="margin-top:6px">BAG = YOUR CARRY IN STANDARD AIR. TODAY = SAME SWING IN TODAY'S AIR, NO WIND. INTO/DOWN/X-DRIFT = FULL WIND HEAD-ON, BEHIND, ACROSS. PLAYS = THE ACTUAL WIND ANGLE FOR YOUR HEADING. CARRY ONLY; ROLL DEPENDS ON THE GROUND.</div>`, { key: 'gcarry', i: 1 })
    + panel(lefty ? 'Lefty notes' : 'Righty notes', 'G-06', `<div class="hand"><span class="rl" style="flex:1">PLAYER</span><button data-hand="L" aria-pressed="${lefty}">LEFT-HANDED</button><button data-hand="R" aria-pressed="${!lefty}">RIGHT-HANDED</button></div>
      <div class="m" style="font-size:9px;line-height:14px;letter-spacing:.5px;color:rgba(var(--inkrgb),.85)">${esc(notes)}</div>`, { key: 'gnotes', i: 2 });
}
function teeSheet(g, slot) {
  const ac = AC();
  if (!g.windows.length) return panel('No window', null, '<div class="m dim" style="font-size:11px">NO PLAYABLE DAYLIGHT WINDOW IN FORECAST RANGE</div>', { key: 'nowin', i: 0 });
  const rows = g.windows.map((t, i) => { const best = t === g.best, on = t === slot;
    return `<button class="teerow reveal ${seen.has('gsheet') ? 'seen' : ''}" style="--r:${i}" data-tee="${t.tee}" aria-pressed="${on}">
      <span class="m" style="width:44px;font-size:12px;color:${on || best ? ac : INK}">${hm(t.tee)}</span>
      <span style="flex:1;position:relative;display:flex;align-items:center"><span class="sbar" style="flex:1"><i style="width:${t.score}%;background:${scoreColor(t.score)}"></i></span><span class="d" style="position:absolute;right:0;font-weight:600;font-size:15px;color:${scoreColor(t.score)}">${t.score}${best ? '◆' : ''}</span></span>
      <span class="mono11" style="width:42px;padding-left:6px;color:${t.pop >= 40 ? ac : 'var(--dim)'}">${t.pop}%</span>
      <span style="width:50px;display:flex;align-items:center;gap:3px">${windArrow(t.dir, 'rgba(var(--inkrgb),.58)', 10)}<span class="mono11" style="color:${t.gust >= 40 ? AMBER : 'var(--dim)'}">${R(t.wind)}</span></span>
      <span class="m faint" style="width:42px;font-size:9px">${t.limiter === 'NONE' ? '—' : t.limiter.slice(0, 4)}</span></button>`; }).join('');
  const W = actWords();
  return panel(W.golf ? 'Tee sheet // golf score' : `Window sheet // ${W.name} score`, 'G-04', `<div class="tiny" style="margin-bottom:8px">${W.golf ? 'TAP A TEE TIME TO INSPECT IT · SCORE = 100 MINUS WEATHER DEDUCTIONS FOR A 4H ROUND' : `TAP A START TIME TO INSPECT IT · SCORE = 100 MINUS WEATHER DEDUCTIONS FOR A ${W.hrs}H WINDOW`}</div>
    <div class="th" style="padding-bottom:4px"><span style="width:48px;font-size:8px">${W.sw}</span><span style="flex:1;font-size:8px">SCORE /100</span><span style="width:42px;font-size:8px">RAIN</span><span style="width:50px;font-size:8px">WIND</span><span style="width:42px;font-size:8px">LIMIT</span></div>${rows}`, { key: 'gsheet', i: 0 });
}
/** Your own tee/start time: scored from the forecast hours that cover the round (same as Android). */
function customWindow(w, a, isGolf) {
  // Saturday golf defaults to a 06:00 tee until you pick something else.
  const own = S.customTee != null && S.customFor === a.id + S.golfDay;
  const m = own ? S.customTee : isGolf && S.golfSlot == null && dow(T(S.golfDay + 'T00:00')) === 6 ? 360 : null; if (m == null) return null;
  const start = T(S.golfDay + 'T00:00') + Math.floor(m / 60) * HOUR, i = w.hourly.findIndex(h => h.time === start); if (i < 0) return null;
  const n = (isGolf ? Golf.ROUND : a.hours) + (m % 60 ? 1 : 0), hrs = w.hourly.slice(i, i + n);
  const win = isGolf ? Golf.window(hrs) : Activities.window(hrs, a);
  return win ? { ...win, tee: start + (m % 60) * MIN, custom: true } : null;
}
let cpHits = [];
function renderCoursePicker() {
  const row = (c, i, kind) => `<button data-cp="${kind}:${i}"><b>${esc(c.name)}${courseChosen() && c.name === COURSE.name || !courseChosen() && kind === 'l' && i === 0 ? '  ✓' : ''}</b><span>${esc(c.region.toUpperCase())}</span></button>`;
  const list = (CATALOG.courses || []).map(c => ({ name: c[1], region: c[2], lat: c[3], lon: c[4] }));
  $('#cpRes').innerHTML = (cpHits.length ? '<div class="cp-h">USE A PLACE AS YOUR COURSE</div>' + cpHits.map((p, i) => row({ name: 'Golf near ' + p.name, region: p.region }, i, 'h')).join('') : '')
    + '<div class="cp-h">COURSES</div>' + list.map((c, i) => row(c, i, 'l')).join('') + '<button data-cp="reset"><b style="color:var(--ac);font-size:13px">RESET TO ALBERT PARK (DEFAULT)</b></button>';
  renderCoursePicker.list = list;
}
function pickCourse(c) {
  setCourse(c); S.golfW = null; S.golfSlot = null; S.customTee = null; $('#coursePick').hidden = true;
  loadFromCache(); renderAll(); Repo.refreshForecast(COURSE.lat, COURSE.lon, 20 * MIN).then(ch => { if (ch) { loadFromCache(); renderAll(); } }).catch(e => toast(e.message));
}
$('#cpClose').addEventListener('click', () => { $('#coursePick').hidden = true; });
let cpTimer;
$('#cpq').addEventListener('input', e => { clearTimeout(cpTimer); const q = e.target.value; cpTimer = setTimeout(async () => { try { cpHits = q.trim().length > 1 ? (await OM.search(q)).slice(0, 6) : []; } catch { cpHits = []; } renderCoursePicker(); }, 350); });
$('#cpRes').addEventListener('click', e => {
  const b = e.target.closest('[data-cp]'); if (!b) return;
  if (b.dataset.cp === 'reset') return pickCourse(null);
  const [k, i] = b.dataset.cp.split(':');
  if (k === 'l') { const c = renderCoursePicker.list[+i]; return pickCourse(+i === 0 ? null : c); }
  const p = cpHits[+i]; pickCourse({ name: 'Golf near ' + p.name, region: p.region, lat: p.lat, lon: p.lon });
});
document.addEventListener('change', e => {
  if (e.target.id !== 'customTee' || !e.target.value) return;
  const [h, m] = e.target.value.split(':').map(Number), a = curAct(); S.customTee = h * 60 + m; S.customFor = a.id + S.golfDay; renderGolf();
});
function renderGolf() {
  const el = $('#p-golf'); pIndex = 0;
  const act = curAct(); if (!act) { el.innerHTML = ''; return; }
  const isGolf = act.id === 'golf';
  const sw = Prefs.activities.length > 1 ? `<div class="hs" style="gap:6px">${Prefs.activities.map(id => { const a = Activities.find(id); return a ? `<button class="actsw" data-act="${id}" aria-pressed="${id === act.id}">${esc(a.name.toUpperCase())}</button>` : ''; }).join('')}</div>` : '';
  const course = isGolf && nearCourse(), gw = course ? S.golfW : S.w;
  if (S.golfFor !== act.id) { S.golfFor = act.id; S.golfDay = null; S.golfSlot = null; }
  if (!isGolf && ['FLIGHT', 'BAG', 'HOW'].includes(S.golfTab)) S.golfTab = 'BRIEF';
  const banner = ready => `<div class="banner"><i class="${ready ? '' : 'wait'}"></i><div><div class="m ac" style="font-size:10px;letter-spacing:1.5px">COURSE LOCK · ${esc(COURSE.name.toUpperCase())}</div>
    <div class="m faint" style="font-size:8px;letter-spacing:1px">${ready ? `${esc(COURSE.region.toUpperCase())} · ${Math.abs(COURSE.lat).toFixed(3)}°${COURSE.lat < 0 ? 'S' : 'N'} ${Math.abs(COURSE.lon).toFixed(3)}°${COURSE.lon < 0 ? 'W' : 'E'} · SYNC T+${R((Date.now() - S.golfW.fetchedAt) / MIN)}M` : 'ACQUIRING COURSE FORECAST…'}</div></div><button class="bchg" data-course>CHANGE ›</button></div>`;
  const actBanner = () => `<div class="banner"><i style="background:var(--ac)"></i><div><div class="m ac" style="font-size:10px;letter-spacing:1.5px">${esc(act.name.toUpperCase())} // ${esc((S.place ? S.place.name : 'Your location').toUpperCase())}</div>
    <div class="m faint" style="font-size:8px;letter-spacing:1px">${act.hours}H WINDOWS · IDEAL ${Math.trunc(act.tLo)}–${Math.trunc(act.tHi)}° · ${act.windMin > 0 ? `WIND ${Math.trunc(act.windMin)}–${Math.trunc(act.windMax)} KM/H` : `WIND ≤${Math.trunc(act.windMax)} KM/H`}</div></div></div>`;
  const generic = () => !isGolf ? actBanner() : `<div class="banner"><i style="background:var(--ac)"></i><div><div class="m ac" style="font-size:10px;letter-spacing:1.5px">GOLF // ${esc((S.place ? S.place.name : 'Your location').toUpperCase())}</div>
    <div class="m faint" style="font-size:8px;letter-spacing:1px">GENERIC CONDITIONS FOR YOUR LOCATION · NO COURSE LOCK</div></div><button class="bchg" data-course>PICK COURSE ›</button></div>`;
  if (!gw) { el.innerHTML = `<div class="col">${sw}${course ? banner(false) : generic()}</div>`; return; }
  const t0 = dkey(gw.current.time), days = gw.daily.slice(0, 7);
  if (!S.golfDay || !dayOf(gw, S.golfDay)) { const def = Activities.defaultDay(gw, act); S.golfDay = days.some(d => d.date === def) ? def : t0; }
  const g = Activities.day(gw, S.golfDay, act), custom = customWindow(gw, act, isGolf), slot = custom || g.windows.find(x => x.tee === S.golfSlot) || g.best, ac = AC();
  const chips = days.map(d => { const b = Activities.day(gw, d.date, act).best;
    return `<button class="chip gchip" data-day="${d.date}" aria-pressed="${d.date === g.date}"><span class="l">${d.date === t0 ? 'TODAY' : dayShort(d.date)}</span><span class="v" style="color:${b ? scoreColor(b.score) : 'var(--faint)'}">${b ? b.score : '--'}</span></button>`; }).join('');
  const cvs = custom ? hm(custom.tee) : '';
  const setTee = `<label class="tee ${custom ? 'set' : ''}" aria-pressed="${!!custom}" style="border-color:${rgba(ac, .5)}"><span class="l ac">${custom ? cvs : isGolf ? 'SET TEE' : 'SET START'}</span><span class="v" style="color:${custom ? scoreColor(custom.score) : ac}">${custom ? custom.score : '⌚'}</span><input type="time" id="customTee" value="${cvs || (slot ? hm(slot.tee) : '08:00')}" aria-label="Set your own ${isGolf ? 'tee' : 'start'} time"></label>`;
  const tees = setTee + g.windows.map(t => `<button class="tee" data-tee="${t.tee}" aria-pressed="${t === slot}" style="border-color:${rgba(scoreColor(t.score), .35)}"><span class="l">${hm(t.tee)}${t === g.best ? '◆' : ''}</span><span class="v" style="color:${scoreColor(t.score)}">${t.score}</span></button>`).join('');
  const tabs = ['BRIEF', 'SCORE', 'FLIGHT', 'HOW', 'BAG', 'SHEET'].filter(t => isGolf || !['FLIGHT', 'BAG', 'HOW'].includes(t)).map(t => `<button data-gtab="${t}" aria-pressed="${S.golfTab === t}">${t}</button>`).join('');
  const none = panel('No window', null, '<div class="m dim" style="font-size:11px">NO PLAYABLE DAYLIGHT WINDOW IN FORECAST RANGE</div>', { key: 'nowin', i: 0 });
  let body = '', up = null;
  if (S.golfTab === 'BRIEF') { up = uplink(g.date, slot, g); body = up.html + (slot && ['running', 'trailrunning'].includes(act.id) ? terrainPanel(gw, slot, act) : '') + scoreSummary(g.date, slot, g, 1); }
  else if (S.golfTab === 'SCORE') body = slot ? breakdown(slot) : none;
  else if (S.golfTab === 'FLIGHT') body = slot ? flight(slot) : none;
  else if (S.golfTab === 'BAG') body = bagPanel();
  else if (S.golfTab === 'HOW') body = slot ? howPanel(slot) : none;
  else body = teeSheet(g, slot);
  el.innerHTML = `<div class="col" style="gap:10px">${sw}${course ? banner(true) : generic()}<div class="hs" data-chips="golf" style="gap:8px">${chips}</div><div class="hs">${tees}</div><div class="seg">${tabs}</div>${body}</div>`;
  mountPanels(el);
  if (up) typeUplink($('#uplink'), up.text);
  if (S.golfTab === 'SCORE') runCalc($('#calc'));
}

/* ---------- AIR ---------- */
function pollenBar(label, v) {
  return `<div class="pb"><span class="lb">${label}</span><span class="segs">${Array.from({ length: 5 }, (_, k) => `<i style="background:${v != null && v >= k + .5 ? pollenColor(k + 1) : 'color-mix(in srgb,var(--ac) 10%,transparent)'}"></i>`).join('')}</span><span class="pv">${v != null ? R(v) : '-'}</span></div>`;
}
function renderAir() {
  const w = S.w; if (!w) return;
  pIndex = 0;
  const pollen = S.pollenKey && S.pollen ? S.pollen : Air.estimate(w), t = pollen.days[0], t0 = dkey(w.current.time);
  const asthma = pollen.days.find(d => d.asthma);
  const pol = panel('Pollen index', pollen.source === 'GOOGLE' ? 'GOOGLE UPI' : 'MODELLED', !t ? '<div class="m dim" style="font-size:11px">ACQUIRING…</div>' : `
    <div style="display:flex;align-items:flex-end"><span class="d" style="font-weight:300;font-size:48px;line-height:1;color:${pollenColor(Air.peak(t))}" data-decode="${Air.peak(t).toFixed(1)}">${Air.peak(t).toFixed(1)}</span><span class="m dim" style="font-size:12px;margin:0 12px 8px 0"> / 5</span><span class="m" style="font-size:14px;letter-spacing:2px;margin-bottom:8px;color:${pollenColor(Air.peak(t))}">${Air.upi(Air.peak(t))}</span></div>
    ${asthma ? `<div class="m alert" style="font-size:10px;letter-spacing:1px;margin:6px 0">⚠ THUNDERSTORM ASTHMA CONDITIONS ${dayShort(asthma.date)} · HAVE RELIEVER READY</div>` : ''}
    <div style="margin-top:8px">${pollen.days.map(d => `<div style="display:flex;align-items:center;height:28px"><span class="m dim" style="width:64px;font-size:10px">${d.date === t0 ? 'TODAY' : dayShort(d.date)}</span>${pollenBar('GRS', d.grass)}${pollen.source === 'GOOGLE' ? '<span style="width:10px"></span>' + pollenBar('TRE', d.tree) : ''}</div>`).join('')}</div>
    ${pollen.note ? `<div class="tiny" style="margin-top:6px">${esc(pollen.note.toUpperCase())}</div>` : ''}`, { key: 'pollen', i: 0 });
  const q = S.air, aqi = q ? q.usAqi : null, col = aqi == null ? INK : aqi <= 50 ? GOOD : aqi <= 100 ? M('#ffd23d') : aqi <= 150 ? M('#ff7a3d') : ALERT;
  const aq = panel('Air quality', 'US AQI', aqi == null ? '<div class="m dim" style="font-size:11px">ACQUIRING…</div>' : `
    <div style="display:flex;align-items:flex-end"><span class="d" style="font-weight:300;font-size:48px;line-height:1;color:${col}" data-decode="${aqi}">${aqi}</span><span class="m" style="font-size:12px;letter-spacing:2px;margin:0 0 8px 12px;color:${col}">${Air.aqi(aqi)}</span></div>
    <div style="display:flex;margin-top:8px">${readout('PM2.5', q.pm25 != null ? f1(q.pm25) : '--', INK, 'flex:1')}${readout('PM10', q.pm10 != null ? f1(q.pm10) : '--', INK, 'flex:1')}${readout('Ozone', q.ozone != null ? R(q.ozone) : '--', INK, 'flex:1')}</div>
    <div class="tiny" style="margin-top:6px">µG/M³ · CAMS ATMOSPHERIC MODEL</div>`, { key: 'aq', i: 1 });
  const key = panel('Pollen uplink', 'CFG', (S.pollenKey
    ? `<div class="keyrow"><span class="m ink" style="flex:1;font-size:12px">KEY ••••${esc(S.pollenKey.slice(-4))}</span><button class="alert" id="keyClear">[CLEAR]</button></div>`
    : `<div class="m dim" style="font-size:9px;letter-spacing:1px;line-height:1.5">OPEN-METEO HAS NO POLLEN DATA OUTSIDE EUROPE. FOR A MEASURED GRASS + TREE INDEX, PASTE A GOOGLE MAPS PLATFORM KEY WITH THE POLLEN API ENABLED (FREE MONTHLY ALLOWANCE). RESTRICT IT TO THIS SITE'S ADDRESS.</div>
       <div class="keyrow" style="margin-top:10px"><input id="keyIn" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="AIza…" maxlength="64"><button class="ac" id="keySave">[SAVE]</button></div>`)
    + (S.pollenError ? `<div class="m alert" style="font-size:9px;letter-spacing:1px;margin-top:6px">⚠ ${esc(S.pollenError.toUpperCase())} — SHOWING MODELLED ESTIMATE</div>` : ''), { key: 'pkey', i: 2 });
  $('#p-air').innerHTML = `<div class="col">${pol}${aq}${key}</div>`;
  mountPanels($('#p-air'));
}

/* ---------- golf location: Albert Park only when you're in Melbourne ---------- */
const nearCourse = () => courseChosen() || !S.place || Obs.distanceKm(S.place.lat, S.place.lon, COURSE.lat, COURSE.lon) <= 50;
const golfSource = () => (nearCourse() ? S.golfW || S.w : S.w);

/* ---------- chrome ---------- */
const sel = () => S.w ? forDay(S.w, S.coreDay || dkey(S.w.current.time)) : null;
function toast(msg) { const t = $('#toast'); if (!msg) { t.hidden = true; return; } t.textContent = '⚠ ' + msg.toUpperCase(); t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 6000); }
function renderTop() {
  const a0 = curAct(), atCourse = tabKey(S.tab) === 'GOLF' && a0 && a0.id === 'golf' && nearCourse() && S.golfW;
  const w = atCourse ? S.golfW : S.w, name = atCourse ? COURSE.name.replace(/ Golf (Course|Club|Links)$/, '') : S.place ? S.place.name : 'SKYFALL';
  if ($('#placeName').dataset.v !== name) { $('#placeName').dataset.v = name; $('#placeName').dataset.done = ''; decodeText($('#placeName'), name.toUpperCase(), 700); }
  if (!w) return;
  const lat = atCourse ? COURSE.lat : S.place ? S.place.lat : w.lat, lon = atCourse ? COURSE.lon : S.place ? S.place.lon : w.lon;
  $('#coords').textContent = `${Math.abs(lat).toFixed(3)}°${lat >= 0 ? 'N' : 'S'}  ${Math.abs(lon).toFixed(3)}°${lon >= 0 ? 'E' : 'W'}${atCourse ? ' · COURSE' : S.place && S.place.gps ? ' · GPS' : ''}`;
  const clock = new Date(localNow(w.off)).toISOString().slice(11, 19), mins = R((Date.now() - w.fetchedAt) / MIN);
  $('#dot').classList.toggle('model', w.fetchedAt < slotStart());
  $('#liveLabel').textContent = `OPEN-METEO · ${clock} · ${mins < 1 ? 'SYNC  T+00M' : mins < 60 ? `SYNC  T+${mins}M` : `SYNC  T+${Math.floor(mins / 60)}H`}`;
}
function visiblePages() { const pw = $('#pager').querySelector('.page').offsetWidth || 1; return Math.max(1, Math.round($('#pager').clientWidth / pw)); }
function renderDock() {
  const vis = visiblePages();
  const a = curAct();
  $('#dock').innerHTML = TABS.map(([l, k], i) => [k === 'GOLF' ? 'ACTIVITIES' : l, i]).map(([l, i]) => `<button data-tab="${i}" aria-current="${i >= S.tab && i < S.tab + vis}"${l.length > 5 ? ' class="long"' : ''}>${l}<small>0${i + 1}</small></button>`).join('');
}
function applyTheme() {
  const w = S.w; if (!w) return;
  const n = new Date(localNow(w.off)), minute = n.getUTCHours() * 60 + n.getUTCMinutes();
  const d = w.daily[0], rise = hourOf(d.sunrise) * 60 + new Date(d.sunrise).getUTCMinutes(), set = hourOf(d.sunset) * 60 + new Date(d.sunset).getUTCMinutes();
  const sky = Codes.sky(w.current.code);
  document.documentElement.style.setProperty('--ac', themeAccent(minute, rise, set, w.current.temperature, sky));
  // Same input as Android's SceneInput.fromLocal: the current hour's code drives the scene.
  const hourStart = localNow(w.off) - localNow(w.off) % HOUR, hr = w.hourly.find(h => h.time >= hourStart) || w.hourly[0];
  const code = w.current.code >= 50 ? w.current.code : hr ? hr.code : w.current.code;   // live rain beats the hourly code
  const intensity = ({ 51: .25, 56: .25, 53: .35, 55: .45, 57: .45, 61: .5, 66: .5, 63: .8, 65: 1, 67: 1, 80: .6, 81: .85, 82: 1, 71: .5, 73: .75, 75: 1, 77: .4, 85: .6, 86: 1, 95: 1, 96: 1, 99: 1 })[code] || 0;
  Scene.set({ tempC: w.current.temperature, label: Codes.label(code).toUpperCase(), sky: Codes.sky(code), intensity, minute: minute + n.getUTCSeconds() / 60, rise, set, wind: hr ? hr.wind : w.current.windSpeed, windFrom: hr ? hr.dir : w.current.windDirection,
    cloudCover: w.current.cloudCover || 0, moon: moonPhase(Date.now()), southern: w.lat < 0 });
  if (S.place) Occasions.state = Occasions.stateOf(S.place.lat, S.place.lon);
  const occ = Occasions.today(dkey(w.current.time)); Scene.set({ fx: occ.flatMap(o => o.fx || []).filter(f => f !== 'santa'), fxDay: occ.length ? occ[0].day : 0 });
  $('#ambTemp').textContent = deg(w.current.temperature);
  $('#ambSky').textContent = Codes.label(w.current.code).toUpperCase() + '';
  $('#ambClock').textContent = n.toISOString().slice(11, 16) + ' · ' + (S.place ? S.place.name.toUpperCase() : '');
}
/* The sky scene only lives behind CORE, fading as you swipe away (Android "coreness"). */
/* The live scene runs behind every page: the city, or the chosen activity's landscape on Activities.
   Off CORE the scrim thickens slightly so dense panels stay readable (Android SceneCanvas scrimBoost). */
let sceneKind = 'city';
function updateSceneKind() {
  const a = curAct(), k = tabKey(S.tab) === 'GOLF' && a ? a.id : 'city';
  if (k === sceneKind) return; sceneKind = k; Scene.set({ kind: k });
  const sky = $('#sky'); sky.style.transition = 'none'; sky.style.opacity = 0.25; requestAnimationFrame(() => { sky.style.transition = 'opacity .7s'; sky.style.opacity = 1; });
}
function coreness() { const pw = $('#pager').querySelector('.page').offsetWidth || 1; if (!Prefs.liveSky) { $('#scrim').style.opacity = 0; return; } const f = Math.max(0, Math.min(1, 1 - $('#pager').scrollLeft / pw)); $('#scrim').style.opacity = 1; document.documentElement.style.setProperty('--sb', '0.22'); }
function renderAll() { renderAlerts(); renderTop(); renderDock(); applyTheme(); renderCore(); renderScan(); renderTraj(); renderData(); renderGolf(); renderAir(); renderIntel(); }

/* ---------- data flow ---------- */
function loadFromCache() {
  if (S.place) {
    const p = S.place;
    S.w = Obs.merge(Repo.forecast(p.lat, p.lon), Repo.obs(p.lat, p.lon));
    try { Smart.Bias.record(S.w); } catch { }
    S.air = Repo.air(p.lat, p.lon);
    S.pollen = S.pollenKey ? Repo.pollen(p.lat, p.lon) : null;
  }
  S.golfW = Obs.merge(Repo.forecast(COURSE.lat, COURSE.lon), Repo.obs(COURSE.lat, COURSE.lon));
  if (S.w && (!S.coreDay || !dayOf(S.w, S.coreDay))) S.coreDay = dkey(S.w.current.time);
}
let busy = false;
async function refresh(force = false) {
  if (!S.place || busy) return; busy = true;
  const p = S.place; let changed = force;
  const quiet = async f => { try { if (await f()) changed = true; } catch (e) { console.warn('refresh skipped:', e.message); } };
  try {
    try { if (await Repo.refreshForecast(p.lat, p.lon, force ? 0 : 30 * MIN)) changed = true; S.error = null; }
    catch (e) { S.error = (S.w ? 'Offline. Showing the last good forecast. ' : "Couldn't load the forecast. ") + e.message; toast(S.error); }
    if (OBS_ENABLED) await quiet(() => Repo.refreshObs(p.lat, p.lon, force ? 2 * MIN : 10 * MIN));
    if (changed) { loadFromCache(); renderAll(); }
    await quiet(() => Repo.refreshAir(p.lat, p.lon, force ? 10 * MIN : 60 * MIN));
    if (S.pollenKey) { try { if (await Repo.refreshPollen(p.lat, p.lon, S.pollenKey, force ? HOUR : 6 * HOUR)) changed = true; S.pollenError = null; } catch (e) { S.pollenError = e.message; changed = true; } }
    await quiet(() => Repo.refreshForecast(COURSE.lat, COURSE.lon, 20 * MIN));
    if (OBS_ENABLED) await quiet(() => Repo.refreshObs(COURSE.lat, COURSE.lon, 10 * MIN));
    if (changed) { loadFromCache(); renderAll(); }
    if (Date.now() - (smartTick.at || 0) > 15 * MIN) { smartTick.at = Date.now(); smartTick(); }
  } finally { busy = false; }
}
function setPlace(p) {
  S.place = p; Store.set('place', p); S.coreDay = null; closeSearch();
  loadFromCache(); renderAll(); refresh(false);
}

/* ---------- search + location ---------- */
function openSearch() { $('#search').hidden = false; setTimeout(() => $('#q').focus(), 50); }
function closeSearch() { $('#search').hidden = true; $('#q').value = ''; $('#results').innerHTML = ''; }
let qTimer, lastResults = [];
$('#q').addEventListener('input', e => {
  clearTimeout(qTimer); const q = e.target.value;
  if (q.trim().length < 2) { $('#results').innerHTML = ''; return; }
  qTimer = setTimeout(async () => {
    try { lastResults = await OM.search(q); $('#results').innerHTML = lastResults.map((r, i) => `<button data-res="${i}"><b>${esc(r.name)}</b><span>${esc(r.region)} · ${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}</span></button>`).join('') || '<p class="small">No match.</p>'; }
    catch (err) { $('#results').innerHTML = `<p class="small alert">${esc(err.message)}</p>`; }
  }, 300);
});
$('#results').addEventListener('click', e => { const b = e.target.closest('[data-res]'); if (b) { const r = lastResults[+b.dataset.res]; setPlace({ name: r.name, region: r.region, lat: r.lat, lon: r.lon, gps: false }); } });
$('#useGps').addEventListener('click', () => locate(true));
function locate(fromSearch) {
  if (!navigator.geolocation) { toast('Location is not available in this browser. Search for a place instead.'); return; }
  $('#useGps').textContent = '◎ LOCATING…';
  navigator.geolocation.getCurrentPosition(async pos => {
    $('#useGps').textContent = '◎ USE CURRENT LOCATION';
    const lat = pos.coords.latitude, lon = pos.coords.longitude;
    let name = 'Current location', region = '';
    try {
      const g = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&localityLanguage=en`);
      name = g.locality || g.city || name; region = [g.principalSubdivision, g.countryName].filter(Boolean).join(', ');
    } catch { }
    setPlace({ name, region, lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000, gps: true });
  }, err => {
    $('#useGps').textContent = '◎ USE CURRENT LOCATION';
    toast(err.code === 1 ? 'Location permission denied. Search for a place instead.' : "Couldn't get your location. Search for a place instead.");
    if (!fromSearch && !S.place) openSearch();
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * MIN });
}

/* ---------- events ---------- */
$('#btnSearch').addEventListener('click', openSearch);
// Chrome / Edge / Android: offer a one-tap install when the browser says the app is installable.
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#btnInstall').hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; $('#btnInstall').hidden = true; });
$('#btnInstall').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch { } installEvt = null; $('#btnInstall').hidden = true; });
$('#searchClose').addEventListener('click', () => { if (S.place) closeSearch(); });


/* ---------- alerts + daily briefing (Android ui/AlertBanner.kt, notify/*) ---------- */
const ALC = ['#FFB547', '#FF7A3D', '#FF3B30'];
const played = new Set(), notified = new Set(Store.get('alertsSeen', []));
let alOpen = false;
function playTone(level) { try { const a = new Audio(`sounds/alert_${['advisory', 'warning', 'emergency'][level]}.wav`); a.play().catch(() => { }); } catch { } }
async function pushNote(title, body, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'icon-192.png' }); else new Notification(title, { body, tag });
  } catch { }
}
function askNotify() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { } }
function renderAlerts() {
  const el = $('#alerts'), w = S.w;
  const list = Prefs.alertsOn && w ? Alerts.model(w, S.pollenKey && S.pollen ? S.pollen : Air.estimate(w)) : [];
  if (!list.length) { el.hidden = true; document.documentElement.style.setProperty('--alerth', '0px'); return; }
  const top = list[0];
  el.innerHTML = `<div class="al l${top.level}" style="--alc:${ALC[top.level]}"><div class="h"><i>⚠</i><span style="flex:1">${Alerts.name(top.level)} // ${esc(top.title)}</span><span>${alOpen ? '▾' : list.length > 1 ? `+${list.length - 1} ›` : '›'}</span></div>
    ${alOpen ? `<div class="b">${esc(top.body)}</div><div class="src">${esc(top.source)}</div>` + list.slice(1).map(a => `<div class="row"><div class="h" style="--alc:${ALC[a.level]};color:${ALC[a.level]}">${Alerts.name(a.level)} · ${esc(a.title)}</div><div class="b">${esc(a.body)}</div><div class="src">${esc(a.source)}</div></div>`).join('') + '<div class="src" style="margin-top:6px">TAP TO COLLAPSE · ALWAYS FOLLOW OFFICIAL EMERGENCY ADVICE</div>' : `<div class="b">${esc(top.body)}</div>`}</div>`;
  el.hidden = false;
  requestAnimationFrame(() => document.documentElement.style.setProperty('--alerth', (el.offsetHeight + 6) + 'px'));
  if (!played.has(top.id)) { played.add(top.id); playTone(top.level); }
  list.filter(a => !notified.has(a.id)).forEach(a => { notified.add(a.id); pushNote(`${Alerts.name(a.level)} · ${a.title}`, a.body, a.id); });
  Store.set('alertsSeen', [...notified].slice(-60));
}
$('#alerts').addEventListener('click', () => { alOpen = !alOpen; renderAlerts(); });
const todayKey = () => S.w ? dkey(S.w.current.time) : '';
const briefDue = () => { if (!Prefs.briefingOn || !S.w) return false; const n = new Date(localNow(S.w.off)), [h, m] = Prefs.briefingAt.split(':').map(Number); return n.getUTCHours() * 60 + n.getUTCMinutes() >= h * 60 + m; };
/** Long text as short paragraphs (two sentences each), like Android's Paras. */
function paras(t, per = 2) {
  const out = [];
  String(t).split(/\n\s*\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).forEach(blk => {
    const s = blk.split(/(?<=[.!?…])\s+(?=[A-Z0-9"'‘“(])/).filter(Boolean);
    if (s.length <= per + 1) out.push(blk); else for (let i = 0; i < s.length; i += per) out.push(s.slice(i, i + per).join(' '));
  });
  return out.map(x => `<p>${esc(x)}</p>`).join('');
}
/* Advent calendar, 1–25 December: a door per day, each with its own animation (advent.js, shared with Android). */
function adventDay() { const d = new Date(); return d.getMonth() === 11 && d.getDate() <= 25 ? d.getDate() : 0; }
function adventOpened() { try { return new Set(JSON.parse(localStorage.getItem('advent_' + new Date().getFullYear()) || '[]')); } catch { return new Set(); } }
function adventCard() {
  const day = adventDay(); if (!day || typeof Advent === 'undefined') return '';
  const opened = adventOpened();
  const doors = Array.from({ length: 25 }, (_, i) => { const n = i + 1, st = n > day ? 'locked' : opened.has(n) ? 'open' : n === day ? 'today' : 'ready';
    return `<button class="adv-door ${st}" data-advent="${n}" ${n > day ? 'disabled aria-disabled="true"' : ''} aria-label="Day ${n}${n > day ? ', locked' : ''}"><b>${n}</b>${st === 'open' ? '<i>✓</i>' : n > day ? '<i>·</i>' : ''}</button>`; }).join('');
  return `<div class="brief advent"><div class="t"><span>ADVENT // DAY ${day} OF 25</span><span>${opened.has(day) ? 'TODAY OPENED' : 'OPEN TODAY’S DOOR'}</span></div><div class="adv-grid">${doors}</div></div>`;
}
function adventPlay(n) {
  const day = adventDay(); if (!day || n > day) return;
  const o = adventOpened(); o.add(n); try { localStorage.setItem('advent_' + new Date().getFullYear(), JSON.stringify([...o])); } catch { }
  const box = document.createElement('div'); box.className = 'adv-modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Advent day ' + n);
  const pers = SkyPrefs.persona || 'deadpan', pName = (CATALOG.personalities.find(p => p.id === pers) || {}).name || '';
  box.innerHTML = `<div class="adv-card"><div class="t"><span>DAY ${n} // ${esc(Advent.title(n).toUpperCase())}</span><button class="adv-x" aria-label="Close">✕</button></div><div class="adv-who">${esc(pName.toUpperCase())}</div><blockquote class="adv-quote">${esc(Advent.voiced(n, pers))}</blockquote></div>`;
  document.body.appendChild(box);
  // The same message in the chosen voice (same request as the app, so both match); cached per voice and day.
  const qEl = box.querySelector('.adv-quote'), qk = 'advq2_' + pers + '_' + n, cached = Store.get(qk, null);
  if (cached) qEl.textContent = cached;
  else {
    const sys = `You rewrite a short Christmas advent-calendar message in a persona's voice.\n${Voicebox.style()}\nRules: keep the original idea and its kindness, but make it unmistakably this persona: their setting, vocabulary and way of talking, as if they wrote it; 25 to 50 words; Christmas-themed; a little unhinged and funny in the persona's voice, but respectful: never mock faith, Christmas traditions or the reader, no insults. ${n === 25 ? 'This is Christmas Day and the nativity: keep it warm and reverent, with only gentle humour. ' : ''}Plain text, no emojis, no quotation marks, no markdown.`;
    const prompt = `Day ${n} of 25 (${Advent.title(n)}). Original: ${Advent.quote(n)}`, seed = n * 100 + [...pers].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    (VoiceKeys.gemini ? BriefFresh.steady(sys, prompt, seed) : self.LanguageModel ? Smart.ask(sys, prompt) : Promise.reject())
      .then(x => { const v = String(x).replace(/[*#_`"]/g, '').replace(/\s+/g, ' ').trim(); if (v.length > 20) { Store.set(qk, v); qEl.textContent = v; } }).catch(() => { });
  }
  const close = () => { box.remove(); renderCore(); };
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('.adv-x')) close(); });
  document.addEventListener('keydown', function esc1(e) { if (e.key === 'Escape') { document.removeEventListener('keydown', esc1); close(); } });
}
document.addEventListener('click', e => { const d = e.target.closest('[data-advent]'); if (d && !d.disabled) adventPlay(+d.dataset.advent); });
function briefCard() {
  if (!S.w || !Prefs.briefingOn) return '';
  const city = S.place ? S.place.name : 'your sector', b = Briefing.text(S.w, city);
  let ai = null; try { ai = BriefFresh.get(S.w, city); } catch { }
  return `<div class="brief" id="briefCard"><div class="t"><span>${esc(b.title.toUpperCase())}</span></div><div class="b">${paras(ai || b.body)}</div></div>`;
}
setInterval(() => {
  if (document.hidden || !S.w || !briefDue() || Store.get('briefPushed', '') === todayKey()) return;
  Store.set('briefPushed', todayKey());
  const b = Briefing.text(S.w, S.place ? S.place.name : 'your sector'); pushNote(b.title, b.body, 'briefing'); renderCore();
}, 30000);
/* ---------- settings (mirror of Android ui/Settings.kt) ---------- */
const TAB_LABELS = [['SCAN', '24H forecast'], ['TRAJ', '10-day outlook'], ['DATA', 'Telemetry'], ['ACT', 'Activities'], ['AIR', 'Air & pollen']];
const CORE_LABELS = [['quick', 'Quick stats'], ['loadout', 'Loadout'], ['comms', 'Comms bulletin'], ['bom', 'BoM station line'], ['analysis', 'Analysis (confidence, comfort, plan, commute)'], ['ask', 'Ask Skyfall']];
/* ---------- studio, credits, legal (same content as Android ui/Studio.kt) ---------- */
const STUDIO = { name: 'Intruder Creation Studios', author: 'Osheen Walawedura', copyright: '© 2026 Intruder Creation Studios. All rights reserved.' };
const BUILD = (document.querySelector('meta[name="skyfall-build"]') || {}).content || '';
const CREDITS = [
  ['Weather forecasts', 'Open-Meteo.com, under CC BY 4.0, from national weather services including ECMWF, DWD, NOAA and the Bureau of Meteorology.'],
  ['Air quality', 'Open-Meteo air-quality API, using Copernicus Atmosphere Monitoring Service (CAMS) data.'],
  ['Place search', 'Open-Meteo geocoding, using GeoNames data under CC BY 4.0.'],
  ['Place names', 'BigDataCloud reverse geocoding.'],
  ['Station observations', 'Bureau of Meteorology. © Commonwealth of Australia.'],
  ['Aviation weather', 'aviationweather.gov (NOAA / National Weather Service).'],
  ['Pollen', 'Google Pollen API, with your own key.'],
  ['News', 'ABC News (Australia) and BBC News feeds. Headlines and stories remain © their publishers; Skyfall links to the source.'],
  ['AI writing', 'Google Gemini API (your own key) and your browser\'s built-in AI where available.'],
  ['Voices', 'Google Cloud Text-to-Speech (your own key).'],
  ['Golf club averages', 'Arccos Golf published averages; tour launch data from PGA and LPGA TrackMan averages.'],
  ['Activity photos', 'Unsplash and its photographers, under the Unsplash License (named below).'],
  ['3D scenes', 'three.js, MIT License.'],
  ['Fonts', 'Share Tech Mono, Rajdhani, Orbitron, Cinzel, IM Fell, Bebas Neue, Playfair Display, Space Grotesk, Fredoka, Comic Neue, Bangers, Marcellus, Oswald, Righteous and Rye under the SIL Open Font License; Special Elite under the Apache License 2.0.'],
  ['Hosting', 'GitHub Pages.'],
];
const LEGAL = 'Skyfall is provided as is, without warranty of any kind. Forecasts, alerts and scores are guidance only: always check official warnings from the Bureau of Meteorology and local authorities before acting on the weather. Third-party names and trademarks belong to their owners and are used only to identify their services; their use does not imply endorsement.';
const LOCK_HTML = (document.querySelector('#studio .lock') || {}).outerHTML || '';
function studioLock() { return LOCK_HTML; }

let stQuery = '', stTab = 0;
function themeCard(t) {
  const p = LIGHT ? t.light : t.dark, on = t.id === Prefs.theme, W = 140, H = 34, r = Math.min(t.radius * .6, 16), c = 9;
  const d = t.shape === 'chamfer' ? `M${c} .5H${W - .5}V${H - c}L${W - c} ${H - .5}H.5V${c}Z` : ['round', 'outline', 'riveted'].includes(t.shape)
    ? `M${r + .5} .5H${W - r - .5}A${r} ${r} 0 0 1 ${W - .5} ${r + .5}V${H - r - .5}A${r} ${r} 0 0 1 ${W - r - .5} ${H - .5}H${r + .5}A${r} ${r} 0 0 1 .5 ${H - r - .5}V${r + .5}A${r} ${r} 0 0 1 ${r + .5} .5Z` : `M.5 .5H${W - .5}V${H - .5}H.5Z`;
  const sw = [p.accent, p.accent2, p.good, p.alert].map((col, i) => `<circle cx="${12 + i * 14}" cy="${H / 2}" r="5" fill="${col}"/>`).join('');
  return `<button class="st-theme" data-skin="${t.id}" aria-pressed="${on}" style="background:${p.bg};color:${p.ink};border-color:${rgba(p.ink, .15)}">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="${rgba(p.ink, .06)}" stroke="${t.shape === 'outline' ? p.ink : rgba(p.accent, .7)}" stroke-width="${t.shape === 'outline' ? 2 : 1}" vector-effect="non-scaling-stroke"/>${t.shape === 'bar' ? `<rect width="${W}" height="3" fill="${p.accent}"/>` : ''}</svg>
    <svg viewBox="0 0 ${W} ${H}" style="margin-top:-34px">${sw}</svg>
    <b style="font-family:'${t.display}';font-size:${R(20 * CATALOG.fonts[t.display][1])}px">${esc(t.name)}</b><small>${esc(t.tagline)}</small>
    ${on ? `<em style="font-family:'${t.label}';color:${p.accent}">✓ IN USE</em>` : ''}</button>`;
}
function stResults() {
  if (!stQuery.trim()) return '';
  const res = Activities.search(stQuery).slice(0, 10);
  if (!res.length) return `<div class="sub" style="margin:10px 4px">Nothing matches “${esc(stQuery)}”.</div>`;
  return res.map(a => { const on = Prefs.activities.includes(a.id);
    return `<button class="st-res" data-toggle="${a.id}"><div><b>${esc(a.name)}</b><span>${a.hours}h window · ideal ${Math.trunc(a.tLo)}–${Math.trunc(a.tHi)}°${a.windMin > 0 ? ' · needs wind' : ''}</span></div><em class="${on ? 'on' : ''}">${on ? 'Added' : 'Add'}</em></button>`; }).join('');
}
function row(kind, id, label, sub, on) {
  return `<button class="st-row" role="switch" data-${kind}="${id}" aria-checked="${on}"><div><b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div><i class="st-sw"></i></button>`;
}
let sceneCredits = null;
function creditsHtml() {
  if (!sceneCredits) { sceneCredits = []; fetch('scenes/credits.json').then(r => r.json()).then(j => { sceneCredits = j; const el = $('#stCredits'); if (el) el.innerHTML = creditsHtml(); }).catch(() => { }); return ''; }
  return sceneCredits.map(c => `${esc((Activities.find(c.id) || { name: c.id }).name)} · <a href="${esc(c.link)}" target="_blank" rel="noopener" style="color:var(--ac)">${esc(c.by)}</a> on Unsplash`).join('<br>');
}
function renderSettings() {
  const el = $('#settings'), scroll = el.querySelector('.st-body')?.scrollTop || 0;
  const mine = Prefs.activities.map((id, i) => { const a = Activities.find(id); return a ? `<span class="st-mine ${i === 0 ? 'first' : ''}" data-first="${id}">${i === 0 ? '★ ' : ''}${esc(a.name)}<i data-toggle="${id}" aria-label="Remove ${esc(a.name)}">×</i></span>` : ''; }).join('');
  el.innerHTML = `<div class="st-head"><div style="flex:1"><div class="k">CUSTOMISE</div><h2>Settings</h2></div><button class="st-x" id="stClose" aria-label="Close settings">✕</button></div>
  <nav class="st-tabs" role="tablist">${['Look', 'Activities', 'Voice', 'Alerts', 'Layout', 'Privacy', 'About'].map((l, i) => `<button role="tab" data-sttab="${i}" aria-selected="${i === stTab}">${l}</button>`).join('')}</nav>
  <div class="st-body">
    <section class="st-card" data-st="0"><h3>Appearance</h3><div class="sub">Dark or light, then pick a look.</div>
      <div class="st-seg"><button data-mode="dark" aria-pressed="${!LIGHT}">Dark</button><button data-mode="light" aria-pressed="${LIGHT}">Light</button></div>
      <div class="st-themes">${CATALOG.themes.map(themeCard).join('')}</div></section>
    <section class="st-card" data-st="0"><h3>Text size</h3><div class="sub">Scales every label and reading in the app.</div>
      <div style="display:flex;align-items:center;gap:10px"><span style="font-size:12px;color:var(--dim)">A</span><input type="range" id="stText" min="1" max="1.7" step="0.05" value="${Prefs.textScale || 1}" style="flex:1;accent-color:var(--ac)"><span style="font-size:20px">A</span></div>
      <div class="st-lbl" style="color:var(--ac)" id="stTextV">${Math.round((Prefs.textScale || 1) * 100)}%</div></section>
    <section class="st-card" data-st="0"><h3>Holidays &amp; occasions</h3><div class="sub">Australian public holidays for your state, plus commemorative and cultural days, change the background and the briefing.</div>
      <div class="st-lbl" style="color:var(--ac)">TODAY: ${esc((S.w ? Occasions.on(dkey(S.w.current.time), Occasions.state) : []).map(o => o.name.toUpperCase()).join(' · ') || 'NOTHING ON THE CALENDAR')}${Occasions.state ? '  //  ' + Occasions.state.toUpperCase() : ''}</div>
      <div class="st-lbl" style="margin-top:12px">PREVIEW A DAY</div>
      <div class="st-chips st-occ">${[['', 'Today'], ...Occasions.all()].map(([id, n]) => `<button class="st-chip" data-occ="${id}" aria-pressed="${Occasions.preview === id}">${esc(n)}</button>`).join('')}</div>
      <div class="sub" style="font-size:11px;margin-top:6px">Previews last until you reload.</div></section>
    <section class="st-card" data-st="1"><h3>Activities</h3><div class="sub">Scored windows for what you actually do. The first one is shown first.</div>
      <div class="st-lbl">YOURS</div>${Prefs.activities.length ? `<div class="st-chips">${mine}</div>` : '<div class="sub">None yet. The activities page is hidden until you add one.</div>'}
      ${Prefs.activities.length > 1 ? '<div class="sub" style="font-size:11px;margin-top:6px">Tap one to make it first.</div>' : ''}
      <div class="st-lbl" style="margin-top:14px">POPULAR</div><div class="st-chips">${CATALOG.activities.filter(a => a.popular).map(a => `<button class="st-chip" data-toggle="${a.id}" aria-pressed="${Prefs.activities.includes(a.id)}">${Prefs.activities.includes(a.id) ? '✓ ' : ''}${esc(a.name)}</button>`).join('')}</div>
      <input class="st-search" id="stSearch" type="search" autocomplete="off" placeholder="Search ${CATALOG.activities.length} activities: sailing, skiing, stargazing…" value="${esc(stQuery)}">
      <div id="stRes">${stResults()}</div></section>
    <section class="st-card" data-st="2"><h3>Personality</h3><div class="sub">Who narrates your weather: comms bulletin, activity briefings and the daily briefing.</div>
      ${CATALOG.personalities.map(p => { const h = (p.lines.BRIEF && p.lines.BRIEF.HELLO_MORNING && p.lines.BRIEF.HELLO_MORNING[0] || '').replaceAll('{city}', 'Melbourne').replaceAll('{date}', '1');
        return `<button class="st-persona" data-persona="${p.id}" aria-pressed="${p.id === Prefs.persona}"><b>${p.id === Prefs.persona ? '✓ ' : ''}${esc(p.name)}</b><span>${esc(p.tagline)}</span>${h ? `<em>“${esc(h)}”</em>` : ''}</button>`; }).join('')}</section>
    <section class="st-card" data-st="3"><h3>Alerts &amp; daily briefing</h3><div class="sub">Severe weather alerts pop up and bleep as soon as they appear; the briefing shows at your chosen time. On the web these need the page open (or installed) and notification permission.</div>
      ${row('fx', 'alertsOn', 'Severe weather alerts', 'Thunderstorms, damaging winds, extreme heat, flooding rain, frost, extreme UV, thunderstorm asthma', Prefs.alertsOn)}
      <div class="st-lbl">TEST THE TONES</div>
      <div class="st-tones">${['Advisory', 'Warning', 'Emergency'].map((n, i) => `<button data-tone="${i}" style="border-color:${ALC[i]};color:${ALC[i]}">${n}</button>`).join('')}</div>
      ${row('fx', 'briefingOn', 'Daily briefing', "A morning briefing in your personality's voice", Prefs.briefingOn)}
      <label class="st-time"><span>Briefing time</span><input type="time" id="stBriefAt" value="${Prefs.briefingAt}" ${Prefs.briefingOn ? '' : 'disabled'}></label>
      <button class="st-go" id="stBriefNow">Show today's briefing now</button></section>
    <section class="st-card" data-st="3"><h3>Smart tips</h3><div class="sub">Best window this week for your activities, rain arriving in 15–30 minutes, your watched plan getting worse, and commute advice. On the web these need the page open (or installed) and notification permission.</div>
      ${row('smart', 'smartOn', 'Smart tips', 'Worked out in your browser from the forecast', Store.get('smartOn', true))}</section>
    <section class="st-card" data-st="3"><h3>Commute</h3><div class="sub">Where you work and when you travel. You get a heads-up before each leg, and the Analysis panel shows the next one.</div>
      ${(() => { const c = Smart.Commutes.get(); return `<input class="st-key" id="cmWork" autocomplete="off" placeholder="Work suburb, e.g. Docklands" value="${esc(c ? c.name : '')}">
      <div style="display:flex;gap:10px;margin-top:8px"><label class="st-time" style="flex:1"><span>Leave for work</span><input type="time" id="cmAm" value="${c ? String(Math.floor(c.am / 60)).padStart(2, '0') + ':' + String(c.am % 60).padStart(2, '0') : '08:00'}"></label>
      <label class="st-time" style="flex:1"><span>Leave for home</span><input type="time" id="cmPm" value="${c ? String(Math.floor(c.pm / 60)).padStart(2, '0') + ':' + String(c.pm % 60).padStart(2, '0') : '17:30'}"></label></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="st-go" id="cmSave" style="flex:1">${c ? 'Update commute' : 'Save commute'}</button>${c ? '<button class="st-go" id="cmClear" style="flex:0 0 30%">Clear</button>' : ''}</div>
      <div class="sub" id="cmMsg" style="font-size:11px;margin-top:6px">${c ? `Work: ${esc(c.name)}${c.region ? ', ' + esc(c.region) : ''}` : ''}</div>`; })()}</section>
    <section class="st-card" data-st="2"><h3>Gemini key (optional)</h3><div class="sub">Your own free key from aistudio.google.com/app/apikey. It powers fresh daily loadout and activity lines in your personality's voice, and Ask Skyfall (Chrome with built-in AI can answer without a key). Skyfall has no shared key: each person adds their own, and it stays only in their browser.</div>
      <input class="st-key" id="kGemini" type="password" autocomplete="off" value="${esc(Store.get('kGemini', ''))}" placeholder="Paste your key"></section>
    <section class="st-card" data-st="4"><h3>Screens</h3><div class="sub">Choose which pages appear in the dock.</div>
      ${TAB_LABELS.map(([id, l]) => row('tabpref', id, l, id === 'ACT' && !Prefs.activities.length ? 'Add an activity first' : '', !Prefs.hiddenTabs.includes(id) && (id !== 'ACT' || Prefs.activities.length > 0))).join('')}</section>
    <section class="st-card" data-st="4"><h3>Core screen</h3><div class="sub">What sits under the main gauge.</div>
      ${CORE_LABELS.map(([id, l]) => row('corepref', id, l, '', !Prefs.hiddenCore.includes(id))).join('')}</section>
    <section class="st-card" data-st="4"><h3>Effects</h3>
      ${row('fx', 'liveSky', 'Live sky behind CORE', 'The animated weather scene', Prefs.liveSky)}${row('fx', 'boot', 'Boot sequence', 'Terminal intro when the app opens', Prefs.boot)}</section>
    <section class="st-card" data-st="5"><h3>No accounts, no tracking</h3><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink)">Skyfall has no sign-in, no ads, no analytics, no cookies and no tracking of any kind. There is no Skyfall server: nothing about you is sent to us, because there is no “us” to send it to.</div></section>
    <section class="st-card" data-st="5"><h3>What stays in your browser</h3><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink)">Your settings, activities, personality, last location, cached forecast and any keys you add live only in this browser's local storage. Clearing site data removes all of it.</div></section>
    <section class="st-card" data-st="5"><h3>Who this page talks to</h3><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink)">Your browser contacts these public services directly: Open-Meteo (forecast, air quality, place search; receives rounded coordinates or your search), BigDataCloud (names your location from rounded coordinates), Google Pollen only if you add a key (receives coordinates), and Google Gemini only if you add your own key (it receives your personality, the day's weather numbers and any question you ask Skyfall). If your browser has built-in AI (Chrome's on-device Gemini Nano), Ask Skyfall uses that first and nothing leaves your device. Your comfort votes, habits, watched plan and commute stay in this browser. A strict security policy blocks this page from contacting anything else. Like any web request, each can see your IP address. Nothing else about you is sent.</div></section>
    <section class="st-card" data-st="5"><h3>Hosting</h3><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink)">The site is static files on GitHub Pages. GitHub, like any web host, may log visitors' IP addresses; Skyfall itself collects nothing.</div></section>
    <section class="st-card" data-st="5"><h3>Location</h3><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink)">Location is only used in your browser to pick your forecast, and only if you allow it. You can always search for a place instead.</div></section>
    <section class="st-card" data-st="5"><h3>The Android app</h3><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink)">The app works the same way: everything is stored on the phone, alerts and briefings are worked out on the device, and it only contacts the public weather and news services, plus Google Gemini if you add your own key for fresh daily lines.</div></section>
    
    <section class="st-card" data-st="6"><h3>Skyfall</h3><div class="about-lock">${studioLock()}</div><div class="m ac" style="font-size:11px;letter-spacing:2px;margin-top:14px">SKYFALL · WEB BUILD ${BUILD}</div><div class="sub" style="font-size:14px;line-height:1.5;color:var(--ink);margin-top:6px">Created by ${STUDIO.author} at ${STUDIO.name}.</div><div class="sub">${STUDIO.copyright}</div></section>
    <section class="st-card" data-st="6"><h3>Credits</h3><div class="sub">Skyfall is built on the work of these services and projects.</div><dl class="credit">${CREDITS.map(([t, b]) => `<dt>${esc(t)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section>
    <section class="st-card" data-st="6"><h3>Activity photos</h3><div class="sub">From Unsplash, under the Unsplash License. Served with this site; your browser loads only the one for the activity you're viewing.</div><div id="stCredits" class="sub" style="font-size:12px;line-height:1.6;color:var(--ink)">${creditsHtml()}</div></section>
    <section class="st-card" data-st="6"><h3>Legal</h3><div class="sub" style="font-size:13px;line-height:1.5;color:var(--ink)">${esc(LEGAL)}</div><div class="m dim" style="font-size:10px;margin-top:10px">${STUDIO.copyright}</div></section>
    <button class="st-reset" id="stReset">Reset to defaults</button>
    <div class="st-foot">SAVED ON THIS DEVICE. WEATHER DATA IS ALWAYS OPEN-METEO.</div><div class="st-foot" data-sttab="6" style="cursor:pointer">SKYFALL WEB BUILD ${BUILD} · ${STUDIO.copyright.toUpperCase()}</div>
  </div>`;
  el.querySelectorAll('.st-card').forEach(sec => { sec.hidden = +sec.dataset.st !== stTab; });
  el.querySelector('.st-body').scrollTop = scroll;
}
function openSettings() { $('#settings').hidden = false; renderSettings(); }
function closeSettings() { $('#settings').hidden = true; }
function prefsChanged() {
  savePrefs(); setPalette(); computeTabs(); S.tab = Math.min(S.tab, TABS.length - 1);
  renderAll(); goTab(S.tab, false); renderSettings();
}
$('#settings').addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#stClose')) return closeSettings();
  const tb = t.closest('[data-sttab]'); if (tb) { stTab = +tb.dataset.sttab; renderSettings(); $('#settings .st-body').scrollTop = 0; return; }
  if (t.closest('#stReset')) { Object.assign(Prefs, JSON.parse(JSON.stringify(PDEF))); LIGHT = false; Store.set('theme', 'dark'); stQuery = ''; return prefsChanged(); }
  const md = t.closest('[data-mode]'); if (md) { LIGHT = md.dataset.mode === 'light'; Store.set('theme', LIGHT ? 'light' : 'dark'); return prefsChanged(); }
  const th = t.closest(".st-theme[data-skin]"); if (th) { Prefs.theme = th.dataset.skin; return prefsChanged(); }
  const tg = t.closest('[data-toggle]'); if (tg) { const id = tg.dataset.toggle; Prefs.activities = Prefs.activities.includes(id) ? Prefs.activities.filter(x => x !== id) : [...Prefs.activities, id]; return prefsChanged(); }
  const fi = t.closest('[data-first]'); if (fi) { const id = fi.dataset.first; Prefs.activities = [id, ...Prefs.activities.filter(x => x !== id)]; S.actId = id; return prefsChanged(); }
  const tp = t.closest('[data-tabpref]'); if (tp) { const id = tp.dataset.tabpref; if (id === 'ACT' && !Prefs.activities.length) return; Prefs.hiddenTabs = Prefs.hiddenTabs.includes(id) ? Prefs.hiddenTabs.filter(x => x !== id) : [...Prefs.hiddenTabs, id]; return prefsChanged(); }
  const cp = t.closest('[data-corepref]'); if (cp) { const id = cp.dataset.corepref; Prefs.hiddenCore = Prefs.hiddenCore.includes(id) ? Prefs.hiddenCore.filter(x => x !== id) : [...Prefs.hiddenCore, id]; return prefsChanged(); }
  const fx = t.closest('[data-fx]'); if (fx) { Prefs[fx.dataset.fx] = !Prefs[fx.dataset.fx]; if ((fx.dataset.fx === 'alertsOn' || fx.dataset.fx === 'briefingOn') && Prefs[fx.dataset.fx]) askNotify(); return prefsChanged(); }
  const oc = t.closest('[data-occ]'); if (oc) { Occasions.preview = oc.dataset.occ; window.SkySanta && SkySanta.check(); return prefsChanged(); }
  const sm = t.closest('[data-smart]'); if (sm) { Store.set('smartOn', !Store.get('smartOn', true)); if (Store.get('smartOn', true)) askNotify(); return renderSettings(); }
  if (t.closest('#cmClear')) { Smart.Commutes.set(null); workW = null; consFor = ''; renderSettings(); return renderCore(); }
  if (t.closest('#cmSave')) { const q = $('#cmWork').value.trim(), msg = $('#cmMsg'); if (!q) { msg.textContent = 'Type a suburb or place first.'; return; }
    const tm = id => { const [h, m] = ($(id).value || '00:00').split(':').map(Number); return h * 60 + m; };
    msg.textContent = 'Finding it…';
    OM.search(q).then(r => { const p = r[0]; if (!p) { msg.textContent = 'No place found by that name.'; return; }
      Smart.Commutes.set({ name: p.name, region: p.region, lat: p.lat, lon: p.lon, am: tm('#cmAm'), pm: tm('#cmPm') }); consFor = ''; askNotify(); renderSettings(); renderCore(); })
      .catch(e => { msg.textContent = "Couldn't search: " + e.message; });
    return; }
  const ps = t.closest('[data-persona]'); if (ps) { Prefs.persona = ps.dataset.persona; typedSig.comms = ''; return prefsChanged(); }
  const tn = t.closest('[data-tone]'); if (tn) { const l = +tn.dataset.tone; playTone(l); askNotify(); pushNote(`${Alerts.name(l)} · TEST`, `This is a test of the Skyfall ${Alerts.name(l).toLowerCase()} alert.`, 'test' + l); return; }
  if (t.closest('#stBriefNow')) { Store.set('briefFolded', ''); closeSettings(); goTab(0); renderCore(); const b = S.w && Briefing.text(S.w, S.place ? S.place.name : 'your sector'); if (b) pushNote(b.title, b.body, 'briefing'); return; }
});
$('#settings').addEventListener('change', e => { if (e.target.id === 'stBriefAt' && e.target.value) { Prefs.briefingAt = e.target.value; Store.set('briefPushed', ''); savePrefs(); renderCore(); } });
$('#settings').addEventListener('input', e => { if (e.target.id === 'stSearch') { stQuery = e.target.value; $('#stRes').innerHTML = stResults(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#settings').hidden) closeSettings(); });
$('#btnSettings').addEventListener('click', openSettings);
$('#btnAmbient').addEventListener('click', () => { document.body.classList.add('amb'); $('#ambient').hidden = false; });
$('#ambClose').addEventListener('click', () => { document.body.classList.remove('amb'); $('#ambient').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#search').hidden && S.place) closeSearch(); if (!$('#ambient').hidden) $('#ambClose').click(); } });

const pager = $('#pager');
const pageW = () => pager.querySelector('.page').offsetWidth || pager.clientWidth;
function goTab(i, smooth = true) { i = Math.max(0, Math.min(TABS.length - visiblePages(), i)); S.tab = i; renderTop(); pager.scrollTo({ left: i * pageW(), behavior: smooth && !reduce ? 'smooth' : 'auto' }); renderDock(); updateSceneKind(); if (tabKey(i) === 'SCAN') Scope.replay(); try { history.replaceState(null, '', '#' + TABS[i][0].toLowerCase()); } catch { } }
$('#dock').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) goTab(+b.dataset.tab); });
let scrollT; pager.addEventListener('scroll', () => { coreness(); clearTimeout(scrollT); scrollT = setTimeout(() => { const i = Math.round(pager.scrollLeft / pageW()); if (i !== S.tab) { S.tab = i; renderTop(); renderDock(); updateSceneKind(); if (i === 0) Core.replay(); if (tabKey(i) === 'SCAN') Scope.replay(); } }, 80); }, { passive: true });
addEventListener('resize', () => { goTab(S.tab, false); coreness(); });
document.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight') goTab(Math.min(TABS.length - 1, S.tab + 1)); if (e.key === 'ArrowLeft') goTab(Math.max(0, S.tab - 1)); });

document.body.addEventListener('click', e => {
  const t = e.target;
  const day = t.closest('[data-day]');
  if (day) { const which = day.closest('[data-chips]').dataset.chips; if (which === 'core') { S.coreDay = day.dataset.day; renderCore(); } else { S.golfDay = day.dataset.day; S.golfSlot = null; renderGolf(); } return; }
  const go = t.closest('[data-go]'); if (go) { const k = go.dataset.go; if (k === 'GOLF') S.actId = Prefs.activities[0]; const gi = TABS.findIndex(x => x[1] === k); if (gi >= 0) { if (k === 'GOLF') { renderGolf(); renderDock(); } goTab(gi); } return; }
  const as = t.closest('[data-act]'); if (as) { S.actId = as.dataset.act; Smart.Habits.record(S.actId); renderGolf(); renderDock(); renderTop(); updateSceneKind(); return; }
  const tee = t.closest('[data-tee]'); if (tee) { S.golfSlot = +tee.dataset.tee; S.customTee = null; renderGolf(); return; }
  if (t.closest('[data-course]')) { cpHits = []; $('#cpq').value = ''; renderCoursePicker(); $('#coursePick').hidden = false; return; }
  const gt = t.closest('[data-gtab]'); if (gt) { S.golfTab = gt.dataset.gtab; renderGolf(); return; }
  const hd = t.closest('[data-hand]'); if (hd) { S.hand = hd.dataset.hand; Store.set('hand', S.hand); renderGolf(); return; }
  const hdg = t.closest('[data-head]'); if (hdg) { Store.set('golfHeading', +hdg.dataset.head); renderGolf(); return; }
  const bp = t.closest('[data-bagprof]'); if (bp) { const b = golfBag(); b.profile = bp.dataset.bagprof; Store.set('golfBag2', b); renderGolf(); return; }
  const ba = t.closest('[data-bagavg]'); if (ba) { const b = golfBag(); b.clubs[+ba.dataset.bagavg].carry = null; Store.set('golfBag2', b); renderGolf(); return; }
  const bo = t.closest('[data-bagon]'); if (bo) { const b = golfBag(), c = b.clubs[+bo.dataset.bagon]; c.on = !c.on; Store.set('golfBag2', b); renderGolf(); return; }
  const bs = t.closest('[data-bagstep]'); if (bs) { const [i, d] = bs.dataset.bagstep.split(':').map(Number), b = golfBag(); b.clubs[i].carry = Math.max(10, Math.min(350, BallFlight.carryOf(b, i) + d)); Store.set('golfBag2', b); renderGolf(); return; }
  if (t.closest('[data-bagreset]')) { const b = golfBag(); b.clubs.forEach(c => { c.carry = null; }); Store.set('golfBag2', b); renderGolf(); return; }
  if (t.id === 'keySave') {
    const k = ($('#keyIn').value || '').trim();
    if (!GOOGLE_KEY.test(k)) { S.pollenError = "That isn't a Google API key (they start with AIza)."; renderAir(); return; }
    S.pollenKey = k; S.pollenError = null; Store.set('pollenKey', k); Store.del(`snap:pollen:${placeKey(S.place.lat, S.place.lon)}`); renderAir(); refresh(false); return;
  }
  if (t.closest('.calc-replay')) { runCalc($('#calc')); return; }
  if (t.id === 'keyClear') { S.pollenKey = ''; S.pollen = null; Store.del('pollenKey'); renderAll(); }
});

/* ---------- boot ---------- */
async function boot() {
  LIGHT = Store.get('theme', 'dark') === 'light'; setPalette(); computeTabs();
  Scene.mount($('#sky'));
  // Studio ident (Intruder Creation Studios), once per page load; tap to skip. Then the boot sequence.
  await new Promise(res => { const st = $('#studio'); let done = false; const fin = () => { if (done) return; done = true; st.classList.add('gone'); setTimeout(() => st.remove(), 450); res(); };
    st.addEventListener('click', fin); setTimeout(fin, reduce ? 900 : 2350); });
  if (!Prefs.boot) $('#boot').classList.add('gone');
  const lines = ['SKYFALL // ATMOS-7', '> HANDSHAKE ........ OK', '> OPEN-METEO ....... LINKED', '> FAIRWAY UPLINK ... ARMED', '> HUD .............. ONLINE'];
  const bl = $('.boot-lines'); let i = 0;
  await new Promise(res => { const step = () => { if (i >= lines.length || reduce || !Prefs.boot) { bl.textContent = lines.join('\n'); return res(); } bl.textContent = lines.slice(0, ++i).join('\n'); setTimeout(step, 160); }; step(); });
  setTimeout(() => { $('#boot').classList.add('gone'); Core.replay(); }, reduce || !Prefs.boot ? 0 : 300);
  const h = location.hash.slice(1).toUpperCase(), ti = TABS.findIndex(t => t[0] === h);
  loadFromCache(); renderAll();
  if (ti > 0) requestAnimationFrame(() => goTab(ti, false));
  if (!S.place) { locate(false); openSearch(); } else refresh(false);
  setInterval(() => { if (!document.hidden) { renderTop(); applyTheme(); refresh(false); } }, 60000);
  setInterval(() => { if (!document.hidden) renderTop(); }, 1000);
  // Re-run the core gauge load every half hour (on the :00 and :30), like a fresh reading coming in.
  const half = 30 * MIN, nextHalf = () => half - Date.now() % half + 200;
  const halfHour = () => { if (!document.hidden && S.tab === 0) Core.replay(); setTimeout(halfHour, nextHalf()); };
  setTimeout(halfHour, nextHalf());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(false); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
  setTimeout(() => Updater.start(), 0);   // after the whole script has loaded
}

/* Force-refresh on deploy: every push bumps version.json; open tabs notice within a couple of minutes
   (or as soon as you come back to the tab), drop the old cache and reload themselves. */
const Updater = {
  mine: +(document.querySelector('meta[name="skyfall-build"]') || {}).content || 0,
  pending: false,
  async check() {
    if (!this.mine || location.protocol === 'file:') return;
    try {
      const r = await fetch('version.json?ts=' + Date.now(), { cache: 'no-store' });
      const v = (await r.json()).build;
      if (v && v > this.mine) {
        // One reload per new build: if the page still comes back old (a stale cache upstream), don't loop.
        if (sessionStorage.getItem('sf:reloadedFor') === String(v)) return;
        sessionStorage.setItem('sf:reloadedFor', String(v));
        this.pending = true; this.apply();
      }
    } catch { }
  },
  async apply() {
    // Don't yank the page out from under someone typing; wait until they leave the field.
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !document.hidden) { a.addEventListener('blur', () => this.apply(), { once: true }); return; }
    if (this.reloading) return; this.reloading = true;
    try { toast('Updating Skyfall…'); } catch { }
    try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch { }
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch { }
    setTimeout(() => location.reload(), 400);
  },
  start() {
    this.check();
    setInterval(() => { if (!document.hidden) this.check(); }, 2 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.check(); });
    window.addEventListener('focus', () => this.check());
    // A new service worker taking over also means new files: reload once onto them.
    let swapped = false;
    navigator.serviceWorker?.addEventListener('controllerchange', () => { if (swapped) return; swapped = true; if (this.pending) return; this.check(); });
  },
};
window.SkyUpdater = Updater;
document.addEventListener('input', e => {
  if (e.target.id !== 'stText') return;
  Prefs.textScale = +e.target.value; savePrefs(); setPalette();
  const v = document.getElementById('stTextV'); if (v) v.textContent = Math.round(Prefs.textScale * 100) + '%';
});

/* ---------- INTEL + broadcast consoles ---------- */
function consoleHtml(kind, label) {
  const B = Broadcast, mine = B.kind === kind, line = B.script[B.seg];
  return `<div class="bc"><canvas class="wave${mine ? ' live' : ''}" height="34"></canvas><button class="bcb" data-bc="${kind}">${mine ? '■ END' : label}</button></div>` +
    (mine ? `<div class="bcs">${esc(B.preparing || !B.playing ? B.status : '◉ ON AIR' + (B.adaptive ? '' : ' · BUILT-IN VOICE') + (/FAILED/.test(B.status) ? ' · ' + B.status : ''))}</div>${line ? `<div class="bcl">${esc(line)}</div>` : ''}` : '');
}
function refreshConsoles() { document.querySelectorAll('[data-console]').forEach(el => { el.innerHTML = consoleHtml(el.dataset.console, '▶ NEWS BROADCAST'); }); }
Broadcast.onChange = refreshConsoles;
(function waves() { const t = performance.now() / 1000;
  document.querySelectorAll('canvas.wave').forEach(cv => { const w = cv.clientWidth; if (!w) return; if (cv.width !== w) cv.width = w; const g = cv.getContext('2d'), h = cv.height, mid = h / 2, live = cv.classList.contains('live'), amp = live ? h * 0.42 : h * 0.06;
    g.clearRect(0, 0, w, h); g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--ac') || '#4c9bff'; g.globalAlpha = .85; g.lineWidth = 1.5; g.beginPath();
    for (let i = 0; i <= 64; i++) { const k = i / 64, y = mid + amp * (Math.sin(k * 22 + t * 9) * .5 + Math.sin(k * 57 - t * 23) * .3 * (live ? 1 : .3) + Math.sin(k * 7 + t * 3) * .2) * Math.sin(k * Math.PI); i ? g.lineTo(k * w, y) : g.moveTo(0, y); }
    g.stroke(); });
  requestAnimationFrame(waves); })();
let intelTab = 0, intelOpen = -1, intelBusy = false, intelErr = '';
const auState = () => S.place ? Occasions.stateOf(S.place.lat, S.place.lon) : null;
const stName = s => ({ vic: 'Victoria', nsw: 'New South Wales', qld: 'Queensland', sa: 'South Australia', wa: 'Western Australia', tas: 'Tasmania', act: 'the ACT', nt: 'the Northern Territory' }[s] || 'Australia');
async function loadIntel(force) {
  if (!VoiceKeys.gemini || intelBusy) return;
  intelBusy = true; intelErr = ''; renderIntel();
  try { await Intel.get(S.place ? S.place.name : 'Melbourne', stName(auState()), force); } catch (e) { intelErr = String(e.message || e).slice(0, 90); }
  intelBusy = false; renderIntel();
}
function renderIntel() {
  const el = $('#p-intel'); if (!el) return;
  pIndex = 0;
  const f = Store.get('intel', null), key = !!VoiceKeys.gemini;
  const head = panel('Intel // headlines', 'TX-' + (f ? String(f.local.length + f.national.length + f.world.length).padStart(2, '0') : '--'),
    `
     <div class="m" style="display:flex;gap:8px;margin-top:8px;font-size:9px;letter-spacing:1.5px;color:var(--faint)"><span style="flex:1">${!key ? 'ADD A FREE GEMINI KEY IN SETTINGS › VOICE TO RECEIVE HEADLINES' : intelBusy ? 'ACQUIRING SIGNAL…' : intelErr ? 'NO SIGNAL: ' + esc(intelErr) : f ? 'SYNC ' + Math.round((Date.now() - f.at) / 60000) + 'M AGO · VIA GOOGLE SEARCH' : ''}</span>${key ? '<a href="#" id="intelSync" style="color:var(--ac)">↻ RESYNC</a>' : ''}</div>`);
  let body = '';
  if (f) {
    const tabs = [['LOCAL', stName(auState()).toUpperCase(), f.local], ['NATIONAL', 'AUSTRALIA', f.national], ['WORLD', 'LONG RANGE', f.world]].filter(t => t[2].length || t[0] !== 'LOCAL');
    intelTab = Math.min(intelTab, tabs.length - 1); const [n, sub, items] = tabs[intelTab];
    body = panel(`${n} // ${sub}`, String(items.length).padStart(2, '0') + ' RX',
      `<div class="itabs">${tabs.map((t, i) => `<button data-itab="${i}" aria-pressed="${i === intelTab}">${t[0]} ${t[2].length}</button>`).join('')}</div>` +
      (items.length ? items.slice(0, 8).map((x, i) => `<div class="irow" data-irow="${i}"><span class="ix">${String(i + 1).padStart(2, '0')}</span><div><div class="it${intelOpen === i ? ' open' : ''}">${esc(x.title)}</div><div class="im">${esc(x.source)} · T-${Math.max(0, Math.round((Date.now() - x.at) / HOUR))}H</div>${intelOpen === i ? `${x.summary ? `<div class="is">${esc(x.summary)}</div>` : ''}${x.url ? `<a class="io" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">OPEN FULL REPORT ›</a>` : ''}` : ''}</div></div>`).join('') : '<div class="im" style="padding:10px 0">NO TRAFFIC ON THIS CHANNEL</div>'));
  }
  el.innerHTML = `<div class="col">${head}${body}</div>`;
  mountPanels(el);
  const f2 = Store.get('intel', null);
  if (key && !intelBusy && !intelErr && !document.hidden && (!f2 || Date.now() - f2.at > 30 * 60000)) loadIntel(false);
}
document.addEventListener('click', e => {
  const t = e.target;
  const it = t.closest('[data-itab]'); if (it) { intelTab = +it.dataset.itab; intelOpen = -1; renderIntel(); return; }
  const ir = t.closest('[data-irow]'); if (ir && !t.closest('a')) { const i = +ir.dataset.irow; intelOpen = intelOpen === i ? -1 : i; renderIntel(); return; }
  if (t.closest('#intelSync')) { e.preventDefault(); loadIntel(true); return; }
  const bc = t.closest('[data-bc]');
  if (bc) {
    const k = bc.dataset.bc;
    if (Broadcast.kind === k) return Broadcast.stop();
    const city = S.place ? S.place.name : 'your sector';
    if (k === 'news') {
      const f = Store.get('intel', null);
      const fb = f ? [Voice.line('NEWS', 'INTRO') || 'Transmission incoming.', ...f.local.slice(0, 3).map(x => x.title), ...f.national.slice(0, 3).map(x => x.title), ...f.world.slice(0, 3).map(x => x.title), Voice.line('NEWS', 'OUTRO') || 'End of transmission.'] : [Voice.line('NEWS', 'EMPTY') || 'No transmissions.'];
      Broadcast.start('news', f ? Voicebox.newsPrompt(f, city, stName(auState())) : null, fb);
    }
    return;
  }
});
window.addEventListener('skyfall:refresh', () => { renderCore(); renderGolf(); });
document.addEventListener('change', e => { if (e.target.id === 'kGemini') { VoiceKeys.set(e.target.value, ''); Store.del('intel'); Store.del('gModels'); renderIntel(); } });
document.addEventListener('click', e => { if (e.target.closest('#dock [data-tab]')) setTimeout(() => { if (tabKey(S.tab) === 'NEWS') renderIntel(); }, 350); });
boot();
}

/* Holiday cheer on every page: Santa flies across the top of the app when today's occasion has him. Touch-transparent. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9000;display:none';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); let on = false, raf = 0; const t0 = performance.now();
  const check = () => { try { on = Occasions.today().some(o => (o.fx || []).includes('santa')); } catch (_) { on = false; } cv.style.display = on ? 'block' : 'none'; if (on && !raf) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0; if (!on || document.hidden) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    Festive.overlay(ctx, W, H, (now - t0) / 1000, 0);
    raf = requestAnimationFrame(frame);
  }
  check(); setInterval(check, 60000); document.addEventListener('visibilitychange', check);
  window.SkySanta = { check };
  // Today's advent scene: plays by itself near the bottom of every page, touch-through, alongside Santa.
  // Small, in the bottom corner, and it ducks out of the way whenever you scroll or touch, so text stays readable.
  const wrap = document.createElement('div'), adv = document.createElement('div'); wrap.setAttribute('aria-hidden', 'true');
  wrap.style.cssText = 'position:fixed;right:6px;bottom:70px;width:min(34vw,170px);height:min(34vw,170px);pointer-events:none;z-index:8990;transition:opacity .35s ease';
  adv.style.cssText = 'position:absolute;inset:0'; wrap.appendChild(adv); document.body.appendChild(wrap);
  let duck = 0; const away = () => { wrap.style.opacity = '0'; clearTimeout(duck); duck = setTimeout(() => { wrap.style.opacity = '1'; }, 4000); };
  ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, away, { passive: true, capture: true }));
  if (typeof Advent !== 'undefined') Advent.auto(adv);
})();
