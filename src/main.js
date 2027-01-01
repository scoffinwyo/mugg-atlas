import './styles.css';
import { getAllBags, getBag, putBag, deleteBag, deleteSampleBags, uid, getMeta, putMeta, delMeta, getAllShops, getShop, putShop, deleteShop, deleteSampleShops } from './db.js';
import { searchCities, searchOSM, localShops, OSM_CREDIT } from './places.js';
import { PROCESSES, FLAVORS_TOP, FLAVORS_MORE } from './data.js';
import { searchCountries, canonicalCountry } from './countries.js';
import { shrinkPhoto, urlFor, photoDate, installImageRepair } from './photos.js';
installImageRepair();
import { ONYX_2026, dayDate, todaySlot, isActive, parseLineup, average } from './advent.js';
import { today as localToday } from './day.js';
import { exportBackup, importBackup } from './backup.js';
import { placeText, countCountries, processMix, monthlyStack, ratingStrip, flavorBars, processLegend, originLabel, regionTreemap, bagDate, shopCountryBars, shopCountryLegend, drinkBars, visitsMonthly, drinkOf, REGION_COLORS, regionColor, regionOf, applyScheme } from './charts.js';
import { onSchemeChange } from './theme.js';
import { addSamples, addSampleShops } from './sample.js';
import { shopArt } from './shopart.js';
import { bagArt } from './bagart.js';
import { VIEWS, shortName, SHOP_VIEWS, BELT_STOPS, featureRegion, CREDIT, SPAM, ELEV, OSM_ATTRIBUTION, neName, renderMap, renderCountryMap, countryShape, renderShopsMap, prepareFeatures } from './map.js';
import { mountainChart, harvestWheel, rainChart, warmthChart, groundChart } from './peekcharts.js';
import { groundOf, SOILS, TEMPS } from './ground.js';
import { tasteOf, BRIGHT, BODY } from './regiontaste.js';
import { PLACES, placeOf } from './placepages.js';
import { GROW } from './growregions.js';
import { renderBelt, beltAt, beltLon } from './belt.js';
import { pinOf } from './pins.js';
import { compare, TOTAL, MONTHS as MONTH_NAMES } from './compare.js';
import { countryFacts, noteIcon, onScale } from './countryfacts.js';
import { GROWN_COLOR } from './theme.js';
import { STATIONS, stationOfBag } from './stations.js';
import { FACTS } from './regionfacts.js';
import { masl, meters, altitudeText } from './altitude.js';
import beltRelief from './geo/relief-belt.webp';

// replaceChildren/append/prepend turn a null child into the text "null". Drop empty children globally.
for (const m of ['replaceChildren', 'append', 'prepend']) {
  const orig = Element.prototype[m];
  Element.prototype[m] = function (...kids) { return orig.apply(this, kids.flat(Infinity).filter((k) => k != null && k !== false)); };
}

const view = document.getElementById('view');
const tabsEl = document.getElementById('tabs');
document.addEventListener('touchstart', () => {}, { passive: true }); // lets iOS Safari show :active pressed styles

/* ---------- tiny helpers ---------- */
// Headers use initial caps; words under 4 letters stay lowercase, except the first and last word, which are always capitalised.
function titleCase(str) {
  const total = (str.match(/[A-Za-z][A-Za-z’']*/g) || []).length;
  let i = 0;
  return str.replace(/[A-Za-z][A-Za-z’']*/g, (w) => {
    const edge = i === 0 || i === total - 1; i++;
    if (w.length > 1 && w === w.toUpperCase()) return w; // acronyms like DR
    if (!edge && w.length < 4) return w.toLowerCase();
    return w[0].toUpperCase() + w.slice(1);
  });
}
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  // headings, and the labels that act as small headings
  const isHeading = (/^(h[1-3]|dt|summary)$/.test(tag) || /(^| )(lbl|kicker|hero-l|hero-cap)( |$)/.test(props?.class || '')) && !props?.['data-raw'];
  if (isHeading) kids = kids.flat().map((k) => (typeof k === 'string' ? titleCase(k) : k));
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
let toastTimer;
function toast(msg, undo) { // a message; with an undo function it also offers an Undo button for a few seconds
  const t = document.getElementById('toast');
  t.replaceChildren(msg, ...(undo ? [h('button', { type: 'button', class: 'toast-undo', onClick: async () => { clearTimeout(toastTimer); t.classList.remove('show', 'has-undo'); await undo(); } }, 'Undo')] : []));
  t.classList.toggle('has-undo', !!undo); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show', 'has-undo'), undo ? 12000 : 2400);
}

/** Bottom sheets act as modal dialogs: focus moves in, Escape closes, the page behind is inert, and focus returns to what opened it. */
function openSheet(scrim, sheet, close) {
  sheet.opener = document.activeElement;
  sheet.setAttribute('aria-modal', 'true');
  sheet.tabIndex = -1;
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  view.inert = true; tabsEl.inert = true;
  document.body.append(scrim, sheet);
  sheet.focus({ preventScroll: true });
}
function closeSheet(scrim, sheet) {
  if (!sheet.isConnected) return;
  scrim.remove(); sheet.remove();
  if (!document.querySelector('.sheet')) { view.inert = false; tabsEl.inert = false; }
  if (sheet.opener?.isConnected) sheet.opener.focus({ preventScroll: true });
}

/** Step-by-step Undo for a form: remembers the state after each change; Undo goes back one step. */
function formHistory(take, same, carried) {
  const stack = carried || [take()];
  let timer = 0;
  const flush = () => { clearTimeout(timer); const s = take(); if (!same(s, stack[stack.length - 1])) stack.push(s); };
  return {
    stack, flush,
    note() { clearTimeout(timer); timer = setTimeout(flush, 350); }, // typing counts as one step
    back() { flush(); if (stack.length < 2) return null; stack.pop(); return stack[stack.length - 1]; }
  };
}
const undoButton = (hist, apply) => h('button', { type: 'button', class: 'undo', 'aria-label': 'Undo the last change', onClick: () => { const s = hist.back(); if (!s) return toast('Nothing to undo'); apply(s); } }, 'Undo');
const go = (hash) => { location.hash = hash; };
const stars = (n) => (n ? h('span', { class: 'stars-static', role: 'img', 'aria-label': `${n} of 5` }, '★'.repeat(n), h('i', {}, '★'.repeat(5 - n))) : null); // nothing at all until it is rated
/** Search: every word typed must appear somewhere in the entry. Accents and curly quotes don't matter, so "narino" finds Nariño. */
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[’‘ʻ']/g, '').toLowerCase();
const matches = (fields, q) => { const text = fold(fields.flat().filter(Boolean).join(' ')); return fold(q).split(/\s+/).every((w) => text.includes(w)); };
const bagWords = (b) => { const p = pinOf(b); return [b.roaster, b.name, b.region, p?.region && GROW[p.country].regions.find((r) => r.id === p.region)?.name, b.origins, (b.origins || []).map(originLabel), b.process, b.producer, b.variety, b.flavors, b.boughtAt, b.notes]; };
/** The message for a search that finds nothing, with a way back to the whole list. */
const noMatches = (q, clear) => h('div', { class: 'empty' }, h('p', {}, `Nothing matches “${q.trim()}”.`), h('button', { type: 'button', class: 'btn', onClick: () => { const box = view.querySelector('input[type="search"]'); box.value = ''; clear(); box.focus(); } }, 'Clear Search'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(d) {
  if (!d || !d.value || d.precision === 'unknown') return 'Date unknown';
  const [y, m, day] = d.value.split('-');
  if (d.precision === 'year') return `Around ${y}`;
  if (d.precision === 'month') return `${MONTHS[+m - 1]} ${y}`;
  return `${MONTHS[+m - 1]} ${+day}, ${y}`;
}
const bagTitle = (b) => b.name || b.roaster || 'Untitled bag';
/** Where a bag is from, smallest place first: "Haraaz, Yemen". A blend lists its countries. */
function bagPlace(b) {
  const o = (b.origins || []).map(originLabel);
  if (o.length > 1) return `Blend, ${o.length === 2 ? o.join(' and ') : o.slice(0, -1).join(', ') + ' and ' + o[o.length - 1]}`;
  if (o.length === 1) return b.region && b.region !== o[0] ? `${b.region}, ${o[0]}` : o[0];
  return b.region || '';
}
/** The region dot beside a place: that region's color, the blend color, or none. */
function regionDot(origins) {
  const o = origins || [];
  if (!o.length) return null;
  return h('i', { class: 'rdot', 'aria-hidden': 'true', style: `background:${regionColor(o.length > 1 ? 'Blend' : regionOf(o[0]))}` });
}
const pad2 = (n) => String(n).padStart(2, '0');
const longDate = (d = new Date()) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
const sampleTag = (b) => (b.sample ? h('span', { class: 'tag-sample' }, 'sample') : null);
/** On a list card the sample tag sits on the picture's corner, so it never squeezes the title. */
const cornerTag = (b) => (b.sample ? h('span', { class: 'tag-sample corner' }, 'sample') : null);
/** The year-months (YYYY-MM) of the last 12 months that these dates fall in; dates known only to the year are skipped. */
function recentMonths(dates, now = new Date()) {
  const lo = new Date(now.getFullYear(), now.getMonth() - 11, 1), out = new Set();
  for (const d of dates) {
    if (!d?.value || !['day', 'month'].includes(d.precision)) continue;
    const [y, m] = d.value.split('-').map(Number), at = new Date(y, m - 1, 1);
    if (at >= lo && at <= now) out.add(d.value.slice(0, 7));
  }
  return out;
}
/** A Home chart appears once it has something to say; until then one quiet line says more are coming. */
/** The Bags and Shops pages share one header: title and add button, a count line, then search and sort. */
function listHeader({ title, add, addLabel, count, search, sorts, onSearch, onSort }) {
  return [
    count ? h('span', { class: 'kicker', style: 'margin-top:6px' }, count) : null,
    h('div', { class: 'topbar' }, h('h1', { style: 'margin:0' }, title), h('a', { class: 'btn', href: add }, `+ ${addLabel}`)),
    h('div', { class: 'row listtools' },
      h('div', { class: 'grow' }, h('input', { type: 'search', placeholder: 'Search', 'aria-label': search, onInput: (e) => onSearch(e.target.value) })),
      h('select', { 'aria-label': 'Sort', onChange: (e) => onSort(e.target.value) }, sorts.map(([v, l]) => h('option', { value: v }, l)))),
    h('div', { style: 'height:14px' })];
}
const growNote = (hidden) => (hidden ? h('p', { class: 'muted hint grow-note' }, 'Add more entries to see more charts.') : null);

const ICONS = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
  bags: '<path d="M6.5 3h11v3.5h-11z M4.7 4.75h1.8 M17.5 4.75h1.8 M6.5 6.5C6.5 11 5.500 13 5.500 21h13c0-8-1-10-1-14.500 M10.600 17.200c-1.500-.7-1.800-2.600-.7-4.300 1.100-1.700 3-2.400 4.300-1.500 1.300.9 1.300 2.800.2 4.400-1.100 1.600-2.500 2.100-3.800 1.400z M13.600 11.300c-2.300 1.500-.5 3.800-2.800 5.600"/>',
  shops: '<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M12 3.5v2.5"/>',
  add: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'
};
/** The Map always opens on the world view, for beans and for shops. */
const resetMapViews = () => { sessionStorage.removeItem('mapSpot'); sessionStorage.removeItem('mapView'); sessionStorage.removeItem('shopView'); };
function renderTabs(active) {
  tabsEl.replaceChildren(...[['map', '#/map', 'Map'], ['home', '#/', 'Home'], ['bags', '#/bags', 'Bags'], ['shops', '#/shops', 'Shops'], ['add', '#/add', 'Add'], ['settings', '#/settings', 'Settings']].map(([k, href, label]) => {
    const a = h('a', { href, class: active === k ? 'active' : '', 'aria-current': active === k ? 'page' : null });
    if (k === 'add') a.addEventListener('click', (e) => { e.preventDefault(); addChooser(); });
    if (k === 'map') a.addEventListener('click', () => { if (location.hash === '#/map') { resetMapViews(); mapView(); } }); // tapping Map while on it goes back to the first region
    a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
    a.append(label);
    return a;
  }));
}

/** The Add tab asks what is being added, so it is never ambiguous. */
function addChooser() {
  const close = () => closeSheet(scrim, sheet);
  const scrim = h('div', { class: 'sheet-scrim', onClick: close });
  const go = (href) => () => { close(); location.hash = href; };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': 'What Are You Adding' },
    h('div', { class: 'row', style: 'justify-content:flex-end' }, closeX(close)),
    h('div', { style: 'height:4px' }),
    h('button', { class: 'btn primary block', type: 'button', style: 'min-height:56px;font-size:18px', onClick: go('#/add') }, 'Add a Bag'),
    h('div', { style: 'height:10px' }),
    h('button', { class: 'btn block', type: 'button', style: 'min-height:56px;font-size:18px', onClick: go('#/shop-add') }, 'Add a Shop'));
  openSheet(scrim, sheet, close);
}

/* ---------- reusable widgets ---------- */
/** The round X that closes any card or sheet. */
const closeX = (onClick) => h('button', { type: 'button', class: 'closex', 'aria-label': 'Close', onClick }, svgIcon('<path d="M6 6l12 12M18 6L6 18"/>'));
const svgIcon = (paths) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = paths; return s; };
const CAMERA = '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';

function starPicker(value, onChange) {
  const wrap = h('div', { class: 'stars', role: 'radiogroup', 'aria-label': 'Rating' });
  const draw = (v) => wrap.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === n), class: n <= v ? 'on' : '', 'aria-label': `${n} of 5`, onClick: () => { const next = v === n ? 0 : n; onChange(next); draw(next); } }, '★')));
  draw(value || 0);
  return wrap;
}

/** Segmented control for an ordered scale (date precision). Tapping the active step clears it. */
function segmented(options, value, label, onChange) {
  const wrap = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label });
  const draw = (v) => wrap.replaceChildren(...options.map((o) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === o.value), class: v === o.value ? 'on' : '', 'aria-label': o.value, onClick: () => { const next = v === o.value ? '' : o.value; onChange(next); draw(next); } }, o.short || o.value)));
  draw(value || '');
  return wrap;
}

/** Photo slot. Empty: an inviting tile. Filled: a compact row (thumbnail, Replace, Remove) so it never eats the screen. */
function photoSlot({ label, hint, blob, required, hero, onChange, onDismiss }) {
  const root = h('div', { class: 'pslot' + (hero ? ' hero' : '') });
  const input = h('input', { type: 'file', accept: 'image/*', class: 'vh', tabIndex: -1, 'aria-hidden': 'true', onChange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    root.classList.add('busy'); root.classList.remove('err');
    try { const when = await photoDate(f).catch(() => null); blob = await shrinkPhoto(f); onChange(blob, when); } catch { toast('Could not read that photo'); }
    root.classList.remove('busy'); input.value = ''; draw();
  } });
  const pick = () => input.click();
  const spinner = h('div', { class: 'pslot-busy', 'aria-hidden': 'true' }, h('span', { class: 'spin' }));
  const err = h('div', { class: 'pslot-err', role: 'alert' }, 'A front photo is required to save.');
  function draw() {
    const body = blob
      ? h('div', { class: 'pslot-filled' },
          h('img', { src: urlFor(blob), alt: `${label} preview` }),
          h('div', { class: 'pslot-info' }, h('b', {}, label), h('span', { class: 'muted hint' }, 'Photo added'),
            h('div', { class: 'pslot-actions' }, h('button', { type: 'button', class: 'pill', onClick: pick }, 'Replace'), h('button', { type: 'button', class: 'pill quiet', onClick: () => { blob = undefined; onChange(undefined); draw(); } }, 'Remove'))))
      : h('div', { class: 'pslot-empty-wrap' },
          h('button', { type: 'button', class: 'pslot-empty', 'aria-label': hero ? `${label}. ${hint || ''}` : null, onClick: pick },
            h('span', { class: 'pslot-icon' }, svgIcon(CAMERA)),
            hero ? null : h('span', { class: 'pslot-text' }, h('b', {}, label), h('span', { class: 'muted hint' }, hint || (required ? 'Required' : 'Optional')))),
          onDismiss ? h('button', { type: 'button', class: 'pslot-x', 'aria-label': 'Skip back photo', onClick: onDismiss }, '✕') : null);
    root.replaceChildren(body, spinner, err, input);
  }
  root.pick = pick;
  root.setError = (on) => root.classList.toggle('err', on);
  draw();
  return root;
}

/** Tag chips. Only `top` shows at first; selected tags from the rest stay visible; custom tags can be typed in. */
function chipsInput({ values, top, more = [], placeholder, onChange }) {
  const box = h('div');
  const list = h('div', { class: 'chips' });
  let expanded = false;
  const input = h('input', { placeholder, enterkeyhint: 'done', autocomplete: 'off', autocapitalize: 'sentences', 'aria-label': placeholder });
  const add = () => { const v = input.value.trim(); if (v && !values.includes(v)) { values.push(v); onChange(values); } input.value = ''; draw(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  input.addEventListener('change', add);
  const known = [...top, ...more];
  function draw() {
    const shown = expanded ? known : [...top, ...more.filter((m) => values.includes(m))];
    const custom = values.filter((v) => !known.includes(v));
    const chip = (v, removable) => { const on = values.includes(v); return h('button', { type: 'button', 'aria-pressed': String(on), class: 'chip' + (on ? ' on' : ''), onClick: () => { if (on) values.splice(values.indexOf(v), 1); else values.push(v); onChange(values); draw(); } }, v, on && removable ? h('span', { class: 'x', 'aria-hidden': 'true' }, ' ×') : null); };
    list.replaceChildren(...shown.map((v) => chip(v, false)), ...custom.map((v) => chip(v, true)),
      more.length ? h('button', { type: 'button', class: 'chip more', 'aria-expanded': String(expanded), onClick: () => { expanded = !expanded; draw(); } }, expanded ? 'Fewer' : `More (${more.filter((m) => !values.includes(m)).length})`) : null);
  }
  draw();
  box.append(list, h('div', { style: 'margin-top:10px' }, input));
  return box;
}

/* Origin picker: type to search Natural Earth country names, then tap a suggestion.
   Free text can never be saved, so spelling is always Natural Earth's. */
function countryPicker(values, onChange) {
  const root = h('div', { class: 'cpick' });
  const chips = h('div', { class: 'chips' });
  const input = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': 'cpick-list', placeholder: values.length ? 'Add another country…' : 'Search countries…', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', inputmode: 'search' });
  const list = h('div', { class: 'cpick-list', id: 'cpick-list', role: 'listbox', hidden: true });
  let open = false, active = 0, results = [];

  const setOpen = (v) => { open = v; list.hidden = !v; input.setAttribute('aria-expanded', String(v)); };
  const pick = (name) => {
    if (!values.includes(name)) { values.push(name); onChange(values); }
    input.value = ''; input.placeholder = 'Add another country…'; setOpen(false); drawChips();
  };
  function drawChips() {
    chips.replaceChildren(...values.map((v) => h('button', { type: 'button', class: 'chip on', 'aria-label': `Remove ${v}`, onClick: () => { values.splice(values.indexOf(v), 1); onChange(values); drawChips(); if (!values.length) input.placeholder = 'Search countries…'; } }, placeText(v), h('span', { class: 'x' }, ' ×'))));
  }
  function drawList() {
    const q = input.value;
    results = searchCountries(q, values, q.trim() ? 8 : 14);
    active = Math.min(active, Math.max(0, results.length - 1));
    const head = q.trim() ? null : h('div', { class: 'cpick-head' }, 'Common coffee origins. Type to search every country.');
    const rows = results.map((n, i) => h('div', { role: 'option', 'aria-selected': String(i === active), class: 'cpick-opt' + (i === active ? ' on' : ''),
      // mousedown (not click) so the input keeps focus and the choice lands before blur
      onMousedown: (e) => { e.preventDefault(); pick(n); }, onClick: () => pick(n) }, placeText(n)));
    list.replaceChildren(head, ...rows, !results.length ? h('div', { class: 'cpick-none' }, `No country matches “${q.trim()}”. Only countries from the list can be added, so spelling stays consistent.`) : null);
    setOpen(true);
  }
  input.addEventListener('focus', drawList);
  input.addEventListener('click', drawList);
  input.addEventListener('input', () => { active = 0; drawList(); });
  input.addEventListener('blur', () => { input.value = ''; setOpen(false); }); // typed text is never kept
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, results.length - 1); drawList(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); drawList(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (open && results[active]) pick(results[active]); }
    else if (e.key === 'Escape') setOpen(false);
  });
  drawChips();
  root.append(chips, h('div', { class: 'cpick-box' }, input, list));
  return root;
}

/* ---------- views ---------- */
/** Bottom sheet listing bags, each linking to its page. */
/** What a map pin holds: each bag with the place its pin stands for. `more` adds a button that goes closer. */
function pinSheet(p, more) {
  const wheres = new Set(p.bags.map((b) => pinOf(b).where)), one = wheres.size === 1 ? [...wheres][0] : null, title = one || originLabel(p.country);
  const close = () => closeSheet(scrim, sheet), scrim = h('div', { class: 'sheet-scrim', onClick: close });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title },
    h('div', { class: 'row space' }, h('h2', { 'data-raw': 'true', class: 'pinhead' }, one ? title : placeText(title)), closeX(close)),
    more ? h('button', { class: 'primary block', style: 'margin:12px 0 14px', onClick: () => { close(); more.go(); } }, more.text) : null,
    p.bags.map((b) => h('a', { class: 'bagrow', href: `#/bag/${b.id}`, onClick: close },
      b.photos?.front ? h('img', { src: urlFor(b.photos.front), alt: '' }) : bagArt(b),
      h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, bagTitle(b), sampleTag(b)), b.roaster && b.name ? h('div', { class: 'pinroaster' }, b.roaster) : null, one ? null : h('div', { class: 'pinwhere' }, pinOf(b).where), stars(b.rating)))));
  openSheet(scrim, sheet, close);
}
/** What the marks on a map mean. Sits above the map. */
const mapKey = (...items) => h('ul', { class: 'mapkey' }, items.filter(Boolean).map(([mark, text]) => h('li', {}, mark, text)));
const swatch = (colors) => h('i', { class: 'mk-area', style: `background:linear-gradient(90deg,${colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`).join(',')})` });
function bagSheet(title, list) {
  const close = () => closeSheet(scrim, sheet);
  const scrim = h('div', { class: 'sheet-scrim', onClick: close });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title },
    h('div', { class: 'row space' }, h('h2', { 'data-raw': 'true', style: 'margin:0;font-size:22px;text-transform:none;letter-spacing:0;color:var(--ink)' }, placeText(title), ` · ${list.length} Bag${list.length === 1 ? '' : 's'}`), closeX(close)),
    h('div', { style: 'height:8px' }),
    list.map((b) => h('a', { class: 'bagrow', href: `#/bag/${b.id}`, onClick: close },
      b.photos?.front ? h('img', { src: urlFor(b.photos.front), alt: '' }) : bagArt(b),
      h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, bagTitle(b), sampleTag(b)), h('div', { class: 'muted', style: 'font-size:14px' }, b.roaster || '', b.roaster && b.origins?.length ? ' · ' : '', placeText((b.origins || []).map(originLabel).join(', '))), stars(b.rating)))));
  openSheet(scrim, sheet, close);
}
function shopSheet(title, list) {
  const close = () => closeSheet(scrim, sheet);
  const scrim = h('div', { class: 'sheet-scrim', onClick: close });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title },
    h('div', { class: 'row space' }, h('h2', { 'data-raw': 'true', style: 'margin:0;font-size:22px;text-transform:none;letter-spacing:0;color:var(--ink)' }, placeText(title), ` · ${list.length} Shop${list.length === 1 ? '' : 's'}`), closeX(close)),
    h('div', { style: 'height:8px' }),
    list.map((s) => h('a', { class: 'bagrow', href: `#/shop/${s.id}`, onClick: close },
      s.photo ? h('img', { src: urlFor(s.photo), alt: '' }) : shopArt(s),
      h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, shopTitle(s)), h('div', { class: 'muted', style: 'font-size:14px' }, placeText(shopPlace(s) || 'Place unknown')), stars(s.rating)))));
  openSheet(scrim, sheet, close);
}
let armedTile = null; // a tile opens its bag on the second tap; the first tap shows the tooltip
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-open]')) armedTile = null; });

/** Shrink a one-line value until it fits its box, so a word never wraps or loses its last letter. */
function fitOneLine(el, min = 14) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 0.5 && size > min) { size -= 1; el.style.fontSize = size + 'px'; }
}
const fitStats = () => view.querySelectorAll('.stats2 .stat b').forEach((b) => fitOneLine(b));

/** Title, links and the Bags / Shops switch shared by both splash pages. */
function homeIntro(tab) {
  const pick = (t) => () => { sessionStorage.setItem('homeTab', t); homeView(); };
  return h('header', { class: 'intro' },
    h('div', { class: 'kickrow kicker' }, h('span', {}, 'Coffee Log'), h('span', {}, longDate())),
    h('h1', {}, 'Mugg Coffee Atlas'),
    h('div', { class: 'segmented hometabs', role: 'tablist', 'aria-label': 'Bags or shops' },
      ['Bags', 'Shops'].map((t) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === t.toLowerCase()), class: tab === t.toLowerCase() ? 'on' : '', onClick: tab === t.toLowerCase() ? null : pick(t.toLowerCase()) }, t))));
}

async function shopsHome() {
  const shops = (await getAllShops()).sort((a, b) => a.created - b.created);
  const cities = new Set(shops.filter((s) => s.city).map((s) => `${s.city}|${s.country || ''}`));
  const countries = new Set(shops.map((s) => s.country).filter(Boolean));
  const tally = (arr) => { const m = new Map(); arr.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0])); };
  const topDrink = tally(shops.map(drinkOf).filter(Boolean))[0];
  const rated = shops.filter((s) => s.rating);
  const best = [...rated].sort((a, b) => b.rating - a.rating || b.created - a.created).slice(0, 4);
  const cw = () => Math.max(250, Math.min(700, Math.round(frame.clientWidth || view.clientWidth - 36)));
  const countryEl = h('div'), drinkEl = h('div'), monthEl = h('div');
  const raw = (html) => { const d = h('div'); d.innerHTML = html; return d; };
  const draw = () => {
    const w = cw();
    countryEl.innerHTML = shopCountryBars(shops, w) || '';
    drinkEl.innerHTML = drinkBars(shops, w) || '';
    monthEl.innerHTML = visitsMonthly(shops, w) || '<span class="muted hint">Shops dated to the month or day show up here.</span>';
  };
  draw();
  let lastW = cw();
  homeResize = () => { if (location.hash === '' || location.hash === '#/') { fitStats(); if (Math.abs(cw() - lastW) > 24) { lastW = cw(); draw(); } } };
  const card = (title, note, ...kids) => h('section', { class: 'card vcard' }, h('h3', {}, title), note ? h('p', { class: 'muted hint vnote' }, note) : null, ...kids);
  const stat = (label, value, explain, to) => h('button', {
    type: 'button', class: 'stat', 'data-tip': explain, 'data-open': label,
    onClick: () => { if (to && armedTile === label) { armedTile = null; sessionStorage.setItem('mapMode', 'shops'); go(to); } else armedTile = to ? label : null; }
  }, h('b', {}, placeText(value)), h('span', {}, titleCase(label)));
  /* treemap: country (block) colored by coffee region, sized by number of shops */
  const tmHolder = h('div', { class: 'tm-holder' }), legendEl = h('div', { class: 'hero-legend' });
  let leaves = [];
  const tmWidth = () => Math.max(250, Math.min(700, Math.round(view.clientWidth - 36)));
  const asBags = shops.map((s) => ({ origins: s.country ? [canonicalCountry(s.country) || s.country] : [], shop: s }));
  const drawTree = () => {
    const w = tmWidth(), t = regionTreemap(asBags, w, Math.round(Math.min(340, Math.max(220, w * 0.8))), { noun: 'shop', unknown: 'Place unknown', unknownName: 'Unplaced' });
    leaves = t ? t.leaves : [];
    tmHolder.innerHTML = t ? t.html : '';
    legendEl.replaceChildren(...(t ? t.legendItems : []).map(([n, c]) => h('span', {}, h('i', { style: `background:${c}` }), n === 'Unknown' ? 'Place unknown' : n)));
  };
  drawTree();
  let lastTm = tmWidth();
  const prevResize = homeResize;
  homeResize = () => { prevResize && prevResize(); if ((location.hash === '' || location.hash === '#/') && Math.abs(tmWidth() - lastTm) > 24) { lastTm = tmWidth(); drawTree(); } };
  const openLeaf = (el) => {
    const g = el.closest?.('[data-leaf]'); if (!g) return;
    const i = g.dataset.leaf;
    shopSheet(leaves[+i].heading, leaves[+i].bags.map((b) => b.shop)); setTimeout(hideTip);
  };
  tmHolder.addEventListener('click', (e) => openLeaf(e.target));
  tmHolder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLeaf(e.target); } });
  const hero = h('section', { class: 'hero', 'aria-label': 'Your coffee shops' },
    h('div', { class: 'hero-top' }, h('div', { class: 'hero-n' }, String(shops.length)), h('div', { class: 'hero-l' }, shops.length ? (shops.length === 1 ? 'shop' : 'shops') : 'Add your first shop')),
    shops.length ? h('p', { class: 'hero-sub' }, `in ${cities.size} cit${cities.size === 1 ? 'y' : 'ies'} and ${countries.size} countr${countries.size === 1 ? 'y' : 'ies'}`) : null,
    shops.length ? [tmHolder, legendEl] : null,
    best.length ? [h('p', { class: 'hero-cap muted' }, 'Top rated'),
      h('div', { class: 'toprated' }, best.map((s) => h('a', { href: `#/shop/${s.id}` }, h('span', { class: 'grow' }, h('b', {}, s.name), h('i', {}, placeText([s.city, s.country && originLabel(s.country)].filter(Boolean).join(', ')))), stars(s.rating))))] : null,
    shops.length ? null : h('a', { class: 'btile next', href: '#/shop-add', 'aria-label': 'Add your first shop', style: 'display:block;width:72px' }));
  const stats = h('div', { class: 'stats stats2' },
    stat('Cities', cities.size, 'Different cities with a coffee shop visit.', '#/map'),
    stat('Countries', countries.size, 'Different countries your shop visits span.', '#/map'),
    stat('Top drink', topDrink ? topDrink[0] : '–', topDrink ? `${topDrink[0]} was ordered on ${topDrink[1]} visit${topDrink[1] === 1 ? '' : 's'}.` : 'Your most ordered drink shows up here.'));
  const latest = shops.length ? [...shops].sort((a, b) => b.created - a.created)[0] : null;
  const latestCard = latest ? h('a', { class: 'card latest', href: `#/shop/${latest.id}` },
    latest.photo ? h('img', { src: urlFor(latest.photo), alt: '' }) : shopArt(latest),
    h('div', { class: 'grow' }, h('span', { class: 'kicker' }, latest.date?.value ? `Latest visit · ${fmtDate(latest.date)}` : 'Latest visit'), h('div', { class: 'latest-name' }, latest.name),
      h('div', { class: 'place' }, placeText(shopPlace(latest))), stars(latest.rating))) : null;
  const shopCharts = [
    countries.size >= 2 ? card('Shops by Country', 'Colored by coffee region', countryEl, raw(shopCountryLegend(shops))) : null,
    shops.filter(drinkOf).length >= 3 ? card('Drinks Ordered', 'Number of visits for each drink', drinkEl) : null,
    recentMonths(shops.map((s) => s.date)).size >= 2 ? card('Visits per Month', 'The last 12 months', monthEl) : null].filter(Boolean);
  view.replaceChildren(
    homeIntro('shops'), hero,
    shops.length ? [stats, latestCard, ...shopCharts, growNote(shopCharts.length < 3)] : null);
  fitStats();
  document.fonts?.ready.then(fitStats);
}

async function homeView() {
  renderTabs('home'); // no add bar here: the Add tab is the one way in, and the charts are never covered
  if (sessionStorage.getItem('homeTab') === 'shops') return shopsHome();
  const allBags = (await getAllBags()).sort((a, b) => a.created - b.created);
  const bags = statBags(allBags);
  const single = bags.filter((b) => (b.origins || []).length === 1); // blends count as bags, not toward countries
  const countries = new Set(single.map((b) => b.origins[0]));
  const roasters = new Set(bags.map((b) => b.roaster).filter(Boolean));
  const tally = (arr) => { const m = new Map(); arr.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0])); };
  const byOrigin = tally(single.map((b) => b.origins[0]));
  const topFlavor = tally(bags.flatMap((b) => b.flavors || []))[0];
  const highs = bags.map((b) => ({ b, a: masl(b.altitude) })).filter((x) => x.a).sort((x, y) => y.a.hi - x.a.hi); // bags with an altitude, highest first

  const cw = () => Math.max(250, Math.min(700, Math.round(view.clientWidth - 36)));
  const mix = processMix(bags);
  const monthsEl = h('div'), stripEl = h('div'), gridEl = h('div');
  const draw = () => {
    const w = cw();
    monthsEl.innerHTML = monthlyStack(bags, w) || '<span class="muted hint">Bags dated to the month or day show up here.</span>';
    stripEl.innerHTML = ratingStrip(bags, w) || '<span class="muted hint">Rate a bag to see it here.</span>';
    gridEl.innerHTML = flavorBars(bags, w) || '<span class="muted hint">Add tasting notes to see the most common ones here.</span>';
  };
  draw();
  let lastW = cw();
  homeResize = () => { if (location.hash === '' || location.hash === '#/') { fitStats(); if (Math.abs(cw() - lastW) > 24) { lastW = cw(); draw(); } } };
  const card = (title, note, ...kids) => h('section', { class: 'card vcard' }, h('h3', {}, title), note ? h('p', { class: 'muted hint vnote' }, note) : null, ...kids);
  const raw = (html) => { const d = h('div'); d.innerHTML = html; return d; };

  /* hero: total bags, summary line, and a treemap of roaster (blocks) by origin (color) */
  const num = h('div', { class: 'hero-n' }, String(bags.length));
  let legendItems = [];
  const legendEl = h('div', { class: 'hero-legend' });
  const tmHolder = h('div', { class: 'tm-holder' });
  let leaves = [];
  const tmWidth = () => Math.max(250, Math.min(700, Math.round(view.clientWidth - 36)));
  const drawTree = () => {
    const w = tmWidth(), t = regionTreemap(bags, w, Math.round(Math.min(340, Math.max(240, w * 0.85))));
    legendItems = t ? t.legendItems : [];
    leaves = t ? t.leaves : [];
    tmHolder.innerHTML = t ? t.html : '';
    legendEl.replaceChildren(...legendItems.map(([n, c]) => h('span', {}, h('i', { style: `background:${c}` }), n)));
  };
  drawTree();
  let lastTm = tmWidth();
  const prevResize = homeResize;
  homeResize = () => { prevResize && prevResize(); if ((location.hash === '' || location.hash === '#/') && Math.abs(tmWidth() - lastTm) > 24) { lastTm = tmWidth(); drawTree(); } };
  const openLeaf = (el) => {
    const g = el.closest?.('[data-leaf]'); if (!g) return;
    const i = g.dataset.leaf;
    bagSheet(leaves[+i].heading, leaves[+i].bags); setTimeout(hideTip);
  };
  tmHolder.addEventListener('click', (e) => openLeaf(e.target));
  tmHolder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLeaf(e.target); } });
  const hero = h('section', { class: 'hero', 'aria-label': 'Your collection' },
    h('div', { class: 'hero-top' }, num, h('div', { class: 'hero-l' }, bags.length ? (bags.length === 1 ? 'bag' : 'bags') : 'Add your first bag')),
    bags.length ? h('p', { class: 'hero-sub' }, `from ${countries.size} countr${countries.size === 1 ? 'y' : 'ies'} and ${roasters.size} roaster${roasters.size === 1 ? '' : 's'}`) : null,
    bags.length ? tmHolder : h('a', { class: 'btile next', href: '#/add', 'aria-label': 'Add your first bag', style: 'display:block;width:72px' }),
    bags.length ? legendEl : null);

  /* 2 x 2 stat tiles: the first tap explains, a second tap opens where it leads */
  const stat = (label, value, explain, to) => h('button', {
    type: 'button', class: 'stat', 'data-tip': explain, 'data-open': label,
    onClick: () => { if (to && armedTile === label) { armedTile = null; go(to); } else armedTile = to ? label : null; }
  }, h('b', {}, placeText(value)), h('span', {}, titleCase(label)));
  const stats = h('div', { class: 'stats stats2 four' },
    stat('Countries', countries.size, 'Different countries your single-origin bags come from. Blends are left out.', '#/map'),
    stat('Top origin', byOrigin[0] ? originLabel(byOrigin[0][0]) : '–', byOrigin[0] ? `${originLabel(byOrigin[0][0])} is on ${byOrigin[0][1]} of your bags.` : 'Your most common origin shows up here.'),
    stat('Top flavor', topFlavor ? topFlavor[0] : '–', topFlavor ? `${topFlavor[0]} is noted on ${topFlavor[1]} bag${topFlavor[1] === 1 ? '' : 's'}.` : 'Add tasting notes to see this.'),
    stat('Average elevation', highs.length ? `${meters(highs.reduce((s, x) => s + x.a.mid, 0) / highs.length)} masl` : '–', highs.length ? `Meters above sea level, from the ${highs.length === 1 ? 'one bag that lists' : `${highs.length} bags that list`} it.${highs.length > 1 ? ` The highest is ${bagTitle(highs[0].b)}, up to ${meters(highs[0].a.hi)}.` : ''}` : 'Add the elevation printed on a bag to see this.'));

  const latest = bags.length ? [...bags].sort((a, b) => b.created - a.created)[0] : null;
  const latestCard = latest ? h('a', { class: 'card latest', href: `#/bag/${latest.id}` },
    latest.photos?.front ? h('img', { src: urlFor(latest.photos.front), alt: '' }) : bagArt(latest),
    h('div', { class: 'grow' }, h('span', { class: 'kicker' }, bagDate(latest).value ? `Latest entry · ${fmtDate(bagDate(latest))}` : 'Latest entry'), h('div', { class: 'latest-name' }, bagTitle(latest), sampleTag(latest)),
      h('div', { class: 'place' }, latest.roaster && latest.name ? latest.roaster + (bagPlace(latest) ? ' · ' : '') : '', placeText(bagPlace(latest))), stars(latest.rating))) : null;

  const intro = homeIntro('bags');
  const cals = await getCals(), nowY = new Date().getFullYear();
  // Advent is seasonal: Home shows it from 20 November to the end of December (and whenever a calendar is running)
  const today = new Date(), inSeason = today.getMonth() === 11 || (today.getMonth() === 10 && today.getDate() >= 20);
  const cur = cals.find((c) => isActive(c)) || (inSeason ? cals.find((c) => c.year === nowY) : null);
  let adventCard = null;
  if (cur) {
    const logged = new Map(allBags.filter((b) => b.advent?.cal === cur.id).map((b) => [b.advent.day, b])), slot = todaySlot(cur);
    adventCard = h('a', { class: 'card advstrip', href: `#/advent/${cur.id}`, style: `--aa:${cur.colors.accent}` },
      h('div', { class: 'row space' }, h('b', { style: 'font-family:var(--serif);font-size:20px' }, cur.name), h('span', { class: 'muted' }, `${logged.size} of 24`)),
      h('div', { class: 'advdots', 'aria-label': `${logged.size} of 24 days logged` }, Array.from({ length: 24 }, (_, i) => h('i', { class: (logged.has(i + 1) ? 'on' : '') + (i + 1 === slot ? ' today' : '') }))));
  } else if (inSeason) {
    adventCard = h('a', { class: 'card advstrip advstart', href: '#/advent-new' },
      h('b', { style: 'font-family:var(--serif);font-size:20px;color:var(--clay)' }, 'Start This Year’s Advent Calendar'),
      h('div', { class: 'muted hint' }, 'Log one bag a day for 24 days.'));
  }
  const ratedTop = tally(single.filter((b) => b.rating).map((b) => b.origins[0]))[0];
  const bagCharts = [
    recentMonths(bags.map(bagDate)).size >= 2 ? card('Bags per Month', 'The last 12 months, split by process', monthsEl, raw(processLegend())) : null,
    mix && bags.filter((b) => b.process).length >= 3 ? card('Process Mix', 'Share of bags by process', raw(mix)) : null,
    ratedTop && ratedTop[1] >= 2 ? card('Rating by Origin', 'Each dot is one bag. The bar marks the average.', stripEl) : null,
    topFlavor && topFlavor[1] >= 2 ? card('Top Flavor Notes', 'How many bags carry each note, colored by coffee region', gridEl) : null].filter(Boolean);
  view.replaceChildren(
    intro,
    hero,
    adventCard,
    bags.length ? [stats, latestCard, ...bagCharts, growNote(bagCharts.length < 4)] : null
  );
  fitStats();
  document.fonts?.ready.then(fitStats);
  // count up to the total, started only now that the number is on the page (and always ending on the real total)
  if (bags.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t0 = performance.now(), total = String(bags.length);
    const step = (t) => { const k = Math.min(1, (t - t0) / 800); num.textContent = k < 1 ? String(Math.round(bags.length * (1 - (1 - k) ** 3))) : total; if (k < 1 && num.isConnected) requestAnimationFrame(step); else num.textContent = total; };
    num.textContent = '0'; requestAnimationFrame(step);
  }
}

async function shopsView() {
  renderTabs('shops');
  const shops = await getAllShops();
  let q = '', sort = 'recent';
  const grid = h('div', { class: 'entries' });
  const draw = () => {
    const list = shops.filter((s) => matches([s.name, s.city, s.country, s.address, s.order, s.orderOther, s.notes], q));
    const dateKey = (s) => s.date?.value || '';
    if (sort === 'recent') list.sort((a, b) => b.created - a.created);
    if (sort === 'date') list.sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
    if (sort === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (sort === 'place') list.sort((a, b) => (a.city ? 0 : 1) - (b.city ? 0 : 1) || shopPlace(a).localeCompare(shopPlace(b)) || shopTitle(a).localeCompare(shopTitle(b)));
    grid.replaceChildren(...list.map((s) => {
      const order = s.order === 'Other' ? s.orderOther || '' : s.order || '';
      const where = shopPlace(s) || (s.check ? 'Needs a city' : '');
      return h('a', { class: 'entry nonum', href: `#/shop/${s.id}` },
        h('span', { class: 'entry-main' }, h('span', { class: 'entry-name' }, shopTitle(s), sampleTag(s)),
          h('span', { class: 'entry-place' }, h('span', {}, order ? order + (where ? ' · ' : '') : '', placeText(where)))),
        stars(s.rating));
    }));
    if (!list.length) grid.replaceChildren(shops.length ? noMatches(q, () => { q = ''; draw(); }) : h('div', { class: 'empty' }, 'No shops yet.'));
  };
  const cities = new Set(shops.filter((s) => s.city).map((s) => `${s.city}|${s.country || ''}`)).size, countries = new Set(shops.map((s) => s.country).filter(Boolean)).size;
  view.replaceChildren(...listHeader({
    title: 'Shops', add: '#/shop-add', addLabel: 'Add a Shop', search: 'Search shops by name, city or drink',
    count: shops.length ? `${shops.length} shop${shops.length === 1 ? '' : 's'} · ${cities} cit${cities === 1 ? 'y' : 'ies'} · ${countries} countr${countries === 1 ? 'y' : 'ies'}` : '',
    sorts: [['recent', 'Newest'], ['date', 'Visit date'], ['rating', 'Rating'], ['place', 'Place']],
    onSearch: (v) => { q = v; draw(); }, onSort: (v) => { sort = v; draw(); } }), grid);
  draw();
}

async function bagsView() {
  renderTabs('bags');
  const bags = (await getAllBags());
  let q = '', sort = 'recent';
  const grid = h('div', { class: 'entries' });
  const draw = () => {
    const list = bags.filter((b) => matches(bagWords(b), q));
    const dateKey = (b) => bagDate(b).value || '';
    if (sort === 'recent') list.sort((a, b) => b.created - a.created);
    if (sort === 'date') list.sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
    if (sort === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    grid.replaceChildren(...list.map((b) => h('a', { class: 'entry', href: `#/bag/${b.id}`, 'aria-label': [bagTitle(b), b.roaster, bagPlace(b), b.rating ? `${b.rating} of 5` : ''].filter(Boolean).join(', ') },
      h('span', { class: 'entry-pic', 'aria-hidden': 'true' }, b.photos?.front ? h('img', { src: urlFor(b.photos.front), alt: '', loading: 'lazy' }) : bagArt(b)),
      h('span', { class: 'entry-main', 'aria-hidden': 'true' },
        b.roaster && b.name ? h('span', { class: 'entry-kick' }, b.roaster) : null,
        h('span', { class: 'entry-name' }, bagTitle(b), sampleTag(b)),
        bagPlace(b) ? h('span', { class: 'entry-place' }, regionDot(b.origins), h('span', {}, placeText(bagPlace(b)))) : null),
      b.rating ? h('span', { 'aria-hidden': 'true' }, stars(b.rating)) : null)));
    if (!list.length) grid.replaceChildren(bags.length ? noMatches(q, () => { q = ''; draw(); }) : h('div', { class: 'empty' }, 'No bags yet.'));
  };
  const roasters = new Set(bags.map((b) => b.roaster).filter(Boolean)).size, origins = new Set(bags.filter((b) => b.origins?.length === 1).map((b) => b.origins[0])).size; // single origins, as on Home
  view.replaceChildren(...listHeader({
    title: 'Bags', add: '#/add', addLabel: 'Add a Bag', search: 'Search bags by roaster, name, region, process or note',
    count: bags.length ? `${bags.length} bag${bags.length === 1 ? '' : 's'} · ${roasters} roaster${roasters === 1 ? '' : 's'} · ${origins} countr${origins === 1 ? 'y' : 'ies'}` : '',
    sorts: [['recent', 'Newest'], ['date', 'Bag date'], ['rating', 'Rating']],
    onSearch: (v) => { q = v; draw(); }, onSort: (v) => { sort = v; draw(); } }), grid);
  draw();
}

async function formView(editId, adv, carry) {
  renderTabs('add');
  document.body.classList.add('sticky-save');
  const existing = editId ? await getBag(editId) : null;
  if (editId && !existing) return go('#/bags');
  const all = await getAllBags();
  const advCal = adv ? (await getCals()).find((c) => c.id === adv.cal) : null;
  if (adv && (!advCal || !(adv.day >= 1 && adv.day <= 24))) return go('#/advent');
  const loggedDay = advCal && all.find((b) => b.advent?.cal === adv.cal && b.advent.day === adv.day);
  if (loggedDay) return go(`#/bag/${loggedDay.id}`);
  if (advCal) themeAdvent(advCal);
  const byRecent = [...all].sort((a, b) => b.created - a.created);
  const roasters = [...new Set(byRecent.map((b) => b.roaster).filter(Boolean))];
  const wheres = [...new Set(byRecent.map((b) => b.boughtAt).filter(Boolean))];
  const last = byRecent.find((b) => !b.sample && (b.origins?.length || b.process)) || byRecent.find((b) => b.origins?.length || b.process);

  // A new bag defaults to today; switch to Year, Month or Unknown for older bags.
  const blank = () => ({
    id: uid(), created: Date.now(), roaster: '', name: '', origins: [], region: '', process: '', flavors: [], rating: 0, buyAgain: false,
    date: { value: localToday(), precision: 'day' }, boughtAt: '', notes: ''
  });
  let d, photos, restored = false;
  const snapPhotos = () => ({ front: photos.front, back: photos.back, insert: photos.insert });
  if (carry) { d = carry.d; photos = carry.photos; }
  else if (existing) { d = structuredClone({ ...existing, photos: undefined }); photos = { front: existing.photos?.front, back: existing.photos?.back, insert: existing.photos?.insert }; }
  else if (advCal) {
    const plan = advCal.lineup?.[adv.day] || {};
    d = { ...blank(), roaster: advCal.roaster || '', name: plan.name || '', origins: [...(plan.origins || [])], process: plan.process || '',
      date: { value: dayDate(advCal, adv.day), precision: 'day' }, advent: { cal: adv.cal, day: adv.day } };
    photos = {};
  } else {
    const draft = await getMeta('draft');
    const quiet = sessionStorage.getItem('quietRestore') === '1'; sessionStorage.removeItem('quietRestore');
    if (draft) { const { photos: dp, ...rest } = draft; d = { ...blank(), ...rest }; photos = { front: dp?.front, back: dp?.back, insert: dp?.insert }; restored = !quiet; }
    else { d = blank(); photos = {}; }
  }
  d.origins = [...new Set((d.origins || []).map((o) => canonicalCountry(o) || o))]; // old spellings -> Natural Earth spelling

  /* --- Undo: every change is a step you can go back --- */
  const PK = ['front', 'back', 'insert'];
  const hist = formHistory(() => ({ d: structuredClone(d), photos: { ...snapPhotos() } }), (a, b) => JSON.stringify(a.d) === JSON.stringify(b.d) && PK.every((k) => a.photos[k] === b.photos[k]), carry?.stack);
  const undo = undoButton(hist, (s) => formView(editId, adv, { d: structuredClone(s.d), photos: { ...s.photos }, stack: hist.stack }));

  /* --- draft: new bags survive an accidental tab tap or an interruption --- */
  let draftTimer, dirty = false;
  const saveDraft = () => {
    hist.note();
    if (editId || advCal) return;
    dirty = true; clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { const has = photos.front || photos.back || photos.insert || d.roaster || d.name || d.origins.length || d.notes; if (has) putMeta('draft', { ...d, photos: snapPhotos() }); }, 400);
  };

  const errBox = h('div', { class: 'form-err', role: 'alert', hidden: true });
  const showErr = (msg) => { errBox.textContent = msg; errBox.hidden = !msg; if (msg) errBox.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

  /* --- photos --- */
  const frontPicker = photoSlot({ label: 'Photograph the Bag', hint: 'Take a photo or choose one', blob: photos.front, required: true, hero: true, onChange: (b, when) => {
    photos.front = b; showErr('');
    if (when && !existing && !advCal && d.date.precision === 'day' && d.date.value === today && when !== today) { d.date.value = when; drawDate(); toast('Date set from the photo'); }
    saveDraft();
  } });
  // Optional photos stay out of the way until asked for: the back of the bag, and any paper insert that came with the coffee.
  const OPT = [
    { key: 'back', pill: 'Add Back of Bag', label: 'Back of Bag', hint: 'Roast notes, origin details' },
    { key: 'insert', pill: 'Add Paper Insert', label: 'Paper Insert', hint: 'The card or note that came with the coffee' }
  ];
  const optOpen = { back: !!photos.back, insert: !!photos.insert };
  const optWrap = h('div', { class: 'optwrap' });
  const optSlots = Object.fromEntries(OPT.map((o) => [o.key, photoSlot({ label: o.label, hint: o.hint, blob: photos[o.key], required: false,
    onChange: (b) => { photos[o.key] = b; saveDraft(); if (!b) { optOpen[o.key] = false; drawOpt(); } },
    onDismiss: () => { optOpen[o.key] = false; drawOpt(); } })]));
  const drawOpt = () => {
    const closed = OPT.filter((o) => !optOpen[o.key]);
    optWrap.replaceChildren(...OPT.filter((o) => optOpen[o.key]).map((o) => optSlots[o.key]),
      closed.length ? h('div', { class: 'addrow' }, closed.map((o) => h('button', { type: 'button', class: 'addback', onClick: () => { optOpen[o.key] = true; drawOpt(); optSlots[o.key].pick(); } }, svgIcon('<path d="M12 5v14M5 12h14"/>'), o.pill))) : null);
  };
  drawOpt();

  /* --- roaster with one-tap recents --- */
  const roasterInput = h('input', { value: d.roaster, list: 'roasters', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Roaster', onInput: (e) => { d.roaster = e.target.value; markRecents(); saveDraft(); } });
  const recentsEl = h('div', { class: 'chips recents' });
  const markRecents = () => recentsEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent.toLowerCase() === d.roaster.trim().toLowerCase())) || b.classList.toggle('on', b.textContent.toLowerCase() === d.roaster.trim().toLowerCase()));
  recentsEl.replaceChildren(...roasters.slice(0, 6).map((r) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onClick: () => { d.roaster = r; roasterInput.value = r; markRecents(); saveDraft(); } }, r)));
  markRecents();

  /* --- "same as last bag" fills origin and process in one tap --- */
  const sameBox = h('div');
  const origins = countryPicker(d.origins, (v) => { d.origins = v; saveDraft(); });
  const processSel = h('select', { 'aria-label': 'Process', onChange: (e) => { d.process = e.target.value; saveDraft(); } }, h('option', { value: '' }, 'Not sure'), PROCESSES.map((p) => h('option', { value: p, selected: p === d.process }, p)));
  if (last && !editId) {
    const summary = [(last.origins || []).join(', '), last.process].filter(Boolean).join(' · ');
    sameBox.append(h('button', { type: 'button', class: 'samebtn', onClick: () => {
      d.origins = [...(last.origins || [])]; d.process = last.process || '';
      saveDraft(); formDraftRerender();
    } }, h('span', { class: 'samebtn-t' }, 'Same Origin and Process as Last Bag'), h('span', { class: 'samebtn-s' }, summary)));
  }
  // re-render in place after "same as last", keeping typed text and photos
  function formDraftRerender() { sessionStorage.setItem('quietRestore', '1'); putMeta('draft', { ...d, photos: snapPhotos() }).then(() => formView()); }

  /* --- date: unknown by default, precision explicit --- */
  const dateBox = h('div');
  const today = localToday();
  const drawDate = () => {
    const p = d.date.precision;
    const set = (v) => { d.date.value = v || null; saveDraft(); };
    const field = p === 'day' ? h('input', { type: 'date', value: d.date.value || '', 'aria-label': 'Date', onChange: (e) => set(e.target.value) })
      : p === 'month' ? h('input', { type: 'month', value: (d.date.value || '').slice(0, 7), 'aria-label': 'Month', onChange: (e) => set(e.target.value) })
      : p === 'year' ? h('input', { type: 'number', inputMode: 'numeric', min: 1990, max: 2100, placeholder: 'e.g. 2022', value: (d.date.value || '').slice(0, 4), 'aria-label': 'Year', onChange: (e) => set(e.target.value ? String(e.target.value).padStart(4, '0') : null) })
      : h('div', { class: 'muted hint' }, 'No date. It will appear under “Undated” on the timeline.');
    dateBox.replaceChildren(segmented([{ value: 'unknown', short: 'Unknown' }, { value: 'year', short: 'Year' }, { value: 'month', short: 'Month' }, { value: 'day', short: 'Day' }], p, 'Date precision', (v) => {
      const prec = v || 'unknown';
      const keep = d.date.value || (prec === 'day' ? today : prec === 'month' ? today.slice(0, 7) : prec === 'year' ? today.slice(0, 4) : null);
      d.date = { value: prec === 'unknown' ? null : keep ? keep.slice(0, prec === 'day' ? 10 : prec === 'month' ? 7 : 4) : null, precision: prec };
      saveDraft(); drawDate();
    }), h('div', { style: 'height:10px' }), field);
  };
  // the segmented helper lets a tap on the active step clear it; for the date that means "unknown", which is the safe default
  drawDate();

  /* --- save --- */
  const saveBtn = h('button', { class: 'primary block', type: 'button', onClick: save }, editId ? 'Save Changes' : 'Save Bag');
  async function save() {
    if (!photos.front) { frontPicker.setError(true); showErr('Add a front photo to save this bag.'); return; }
    const bad = d.origins.filter((o) => canonicalCountry(o) !== o);
    if (bad.length) { showErr(`“${bad[0]}” isn't in the country list. Remove it, then pick it from the list.`); return; }
    saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; showErr('');
    try {
      const known = roasters.find((r) => r.toLowerCase() === d.roaster.trim().toLowerCase());
      d.roaster = known || d.roaster.trim(); d.name = d.name.trim(); d.region = d.region.trim(); d.altitude = (d.altitude || '').trim(); d.boughtAt = d.boughtAt.trim();
      const bag = { ...(existing || {}), ...d, photos: { ...snapPhotos(), ...(existing?.photos?.insert2 ? { insert2: existing.photos.insert2 } : {}) } };
      await putBag(bag);
      clearTimeout(draftTimer); if (!advCal) await delMeta('draft');
      if (editId) { toast('Saved'); return go(`#/bag/${bag.id}`); }
      if (advCal) { toast(`Day ${adv.day} logged`); return go(`#/advent/${adv.cal}`); }
      toast('Bag added'); go(`#/bag/${bag.id}`);
    } catch (e) {
      console.error(e); saveBtn.disabled = false; saveBtn.textContent = editId ? 'Save Changes' : 'Save Bag';
      showErr('Could not save. Your entries are still here, so try again. If the phone is out of space, export a backup and clear room.');
    }
  }

  const regionOptions = h('datalist', { id: 'growregions' }); // suggests the regions the map knows for the chosen country
  const hasDetails = editId && (d.region || d.altitude || d.flavors.length || d.boughtAt || d.notes || d.buyAgain);
  const details = h('details', { class: 'more', open: hasDetails || restored }, h('summary', {}, 'More Details'),
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Tasting notes'), chipsInput({ values: d.flavors, top: FLAVORS_TOP, more: FLAVORS_MORE, placeholder: 'Add your own note, then Return', onChange: (v) => { d.flavors = v; saveDraft(); } })),
    h('label', { class: 'tgl-row' }, h('span', {}, 'Would Buy Again'), h('input', { type: 'checkbox', role: 'switch', class: 'tgl', checked: d.buyAgain, onChange: (e) => { d.buyAgain = e.target.checked; saveDraft(); } })),
    h('label', { class: 'f' }, h('span', {}, 'Region'), h('input', { value: d.region, list: 'growregions', autocomplete: 'off', autocapitalize: 'words', onFocus: () => regionOptions.replaceChildren(...(d.origins.length === 1 ? GROW[neName(d.origins[0])]?.regions || [] : []).map((r) => h('option', { value: r.name }))), onInput: (e) => { d.region = e.target.value; saveDraft(); } }), regionOptions),
    h('label', { class: 'f' }, h('span', {}, 'Elevation (masl)'), h('input', { value: d.altitude || '', placeholder: '1,900', autocomplete: 'off', onInput: (e) => { d.altitude = e.target.value; saveDraft(); } })),
    h('label', { class: 'f' }, h('span', {}, 'Where Bought'), h('input', { value: d.boughtAt, list: 'wheres', autocomplete: 'off', onInput: (e) => { d.boughtAt = e.target.value; saveDraft(); } })),
    h('label', { class: 'f' }, h('span', {}, 'Notes'), h('textarea', { value: d.notes, onInput: (e) => { d.notes = e.target.value; saveDraft(); } })));

  view.replaceChildren(
    h('div', { class: 'topbar' }, h('h1', { style: 'margin:0' }, editId ? 'Edit bag' : advCal ? `Advent Day ${adv.day}` : 'Add a Bag'), editId ? h('button', { class: 'back', type: 'button', onClick: () => { if (!dirty || confirm('Discard your changes?')) go(`#/bag/${editId}`); } }, 'Cancel') : null),
    restored ? h('div', { class: 'note' }, 'Draft restored. ', h('button', { type: 'button', class: 'linkbtn', onClick: async () => { await delMeta('draft'); formView(); } }, 'Start Over')) : null,
    errBox,
    frontPicker,
    optWrap,
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Roaster'), roasterInput, h('datalist', { id: 'roasters' }, roasters.map((r) => h('option', { value: r }))), roasters.length ? h('div', { style: 'margin-top:8px' }, recentsEl) : null),
    h('label', { class: 'f' }, h('span', {}, 'Coffee Name'), h('input', { value: d.name, autocapitalize: 'words', onInput: (e) => { d.name = e.target.value; saveDraft(); } })),
    sameBox,
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Origin'), h('p', { class: 'hint', style: 'margin:0 0 6px' }, 'Add more than one for a blend.'), origins),
    h('label', { class: 'f' }, h('span', {}, 'Process'), processSel),
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Rating'), starPicker(d.rating, (n) => { d.rating = n; saveDraft(); })),
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Date of the bag'), dateBox),
    details,
    h('div', { class: 'savebar withundo' }, undo, saveBtn));
}

async function detailView(id) {
  renderTabs('bags');
  const b = await getBag(id);
  if (!b) return go('#/bags');
  const all = await getAllBags();
  const no = [...all].sort((x, y) => x.created - y.created).findIndex((x) => x.id === b.id) + 1;
  const row = (k, v, cls) => (v && (!Array.isArray(v) || v.length) ? [h('dt', {}, k), h('dd', cls ? { class: cls } : {}, v)] : []);
  const when = bagDate(b).value ? fmtDate(bagDate(b)) : '';
  view.replaceChildren(
    h('div', { class: 'topbar' }, h('button', { class: 'back', onClick: () => history.length > 1 ? history.back() : go('#/bags') }, '‹ Bags'), h('a', { class: 'linkbtn', href: `#/edit/${b.id}`, style: 'display:inline-flex;align-items:center' }, 'Edit')),
    Object.values(b.photos || {}).some(Boolean) ? h('div', { class: 'detail-photos' }, [['Front of bag', b.photos?.front], ['Back of bag', b.photos?.back], ['Paper insert', b.photos?.insert], ['Paper insert, back', b.photos?.insert2]].filter(([, p]) => p).map(([alt, p]) => h('img', { src: urlFor(p), alt }))) : bagArt(b, { wide: true }),
    h('div', { class: 'entry-head' },
      h('span', { class: 'kicker' }, [`Entry No. ${pad2(no)}`, when, b.advent ? `Advent day ${b.advent.day}` : ''].filter(Boolean).join(' · ')),
      h('h1', { 'data-raw': 'true' }, bagTitle(b), sampleTag(b)),
      b.roaster && b.name ? h('span', { class: 'from' }, `from ${b.roaster}`) : null,
      b.rating || b.buyAgain ? h('div', { class: 'verdict' }, b.rating ? stars(b.rating) : null, b.buyAgain ? h('span', {}, '✓ Would Buy Again') : null) : null),
    b.check ? h('div', { class: 'note', style: 'margin:12px 0' }, h('b', {}, 'To check: '), b.check, ' ', h('button', { type: 'button', class: 'linkbtn', onClick: async () => { const old = b.check; delete b.check; await putBag(b); toast('Note cleared', async () => { b.check = old; await putBag(b); detailView(id); }); detailView(id); } }, 'Clear Note')) : null,
    h('dl', { class: 'ledger' },
      row('Origin', bagPlace(b) ? [regionDot(b.origins), originHref(b) ? h('a', { class: 'placelink', href: originHref(b) }, placeText(bagPlace(b)), h('span', { 'aria-hidden': 'true' }, ' ›')) : h('span', {}, placeText(bagPlace(b)))] : ''), row('Process', b.process), row('On the label', b.processNote),
      row('Tasting', b.flavors?.length ? b.flavors.map((f) => h('span', { class: 'stamp' }, f)) : ''),
      row('Producer', b.producer), row('Variety', b.variety), row('Elevation', altitudeText(b.altitude)), row('Roast date', b.roastDate), row('Bag size', b.bagSize),
      row('Bought at', b.boughtAt), row('Notes', b.notes || 'No notes yet.', 'prose')),
    h('button', { class: 'danger block', style: 'margin-top:24px', onClick: async () => { if (confirm('Delete this bag and its photos?')) { await deleteBag(b.id); toast('Bag deleted', async () => { await putBag(b); go(`#/bag/${b.id}`); }); go('#/bags'); } } }, 'Delete Bag'));
}

/** The old photo pages now live inside their region's page. */
const placeView = (id) => { const p = PLACES.find((x) => x.id === id); go(p ? `#/map/${GROW[p.country].slug}/${p.id}` : '#/map'); };

let geoCache, mapResize = null, homeResize = null;
window.addEventListener('resize', () => { mapResize && mapResize(); homeResize && homeResize(); });

/* tooltip for chart marks: hover, tap or keyboard focus */
const tip = h('div', { class: 'vtip', role: 'status', hidden: true });
document.body.append(tip);
const showTip = (el) => {
  tip.textContent = el.dataset.tip; tip.hidden = false;
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) + 'px';
  tip.style.top = Math.max(8, r.top - t.height - 8) + 'px';
};
const hideTip = () => { tip.hidden = true; };
document.addEventListener('pointerover', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el); else hideTip(); });
document.addEventListener('click', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el); else hideTip(); });
document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el); });
document.addEventListener('focusout', hideTip);
window.addEventListener('scroll', hideTip, { passive: true });
async function loadGeo() {
  if (!geoCache) geoCache = prepareFeatures((await import('./geo/countries-50m.json')).default.features);
  return geoCache;
}

const countryRelief = import.meta.glob('./geo/relief-whole/*.webp', { eager: true, query: '?url', import: 'default' });
const nearRelief = import.meta.glob('./geo/relief-near/*.webp', { eager: true, query: '?url', import: 'default' }); // sharper, for zoomed-in regions; loaded only when one is opened
/** Where a bag's origin leads: its place page, else its growing region on the country's map. */
function originHref(b) {
  const g = b.origins?.length === 1 ? GROW[neName(b.origins[0])] : null;
  if (!g) return null;
  const r = pinOf(b)?.region;
  return `#/map/${g.slug}${r ? `/${r}` : ''}`;
}

/** Photos and a story for a region, when it has them. */
const storyOf = (g, r) => PLACES.find((p) => p.country === g.country && p.id === r.id) || null;
const regionHref = (g, r) => `#/map/${g.slug}/${r.id}`;
const spanText = (f) => `${f.about ? 'About ' : ''}${meters(f.lo)} to ${meters(f.hi)} masl`;
const bagCount = (n) => `${n} Bag${n === 1 ? '' : 's'}`;

const cite = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
/** Acidity and body, each a mark on a line between its two ends. A score runs from 1 to 3; 0 means guides do not say. */
function tasteScales(acidity, body) {
  const line = (kind, label, lo, hi, score, words) => (score ? [h('b', { class: kind }, label), h('span', {}, lo), h('span', { class: `scaleline ${kind}`, role: 'img', 'aria-label': `${label}: ${words[Math.round(score)].toLowerCase()}` }, h('i', { style: `left:${onScale(score).toFixed(1)}%` })), h('span', {}, hi)] : []);
  return h('span', { class: 'scales' }, line('acidity', 'Acidity', 'Low', 'High', acidity, BRIGHT), line('body', 'Body', 'Light', 'Full', body, BODY));
}
/** Usual flavors, with how high the acidity is and how full the body. */
function tasteBlock(g, r) {
  const t = tasteOf(g.country, r.id);
  if (!t) return null;
  return h('span', { class: 'taste' }, h('span', { class: 'taste-words' }, t.flavors.join(', ')), tasteScales(t.bright, t.body),
    t.wide ? h('i', { class: 'peek-note' }, `Notes for ${shortName(g.country)} as a whole. Guides say little about this region.`) : null);
}

/** Five small pictures of a region, each on the same four lines: picture, headline, meaning, how to read it. */
function regionCharts(g, r, f, c, color) {
  const w = groundOf(g.country, r.id, c.months), pic = (svg) => { const d = h('span', { class: 'peek-pic' }); d.innerHTML = svg; return d; };
  const busiest = c.months && c.months.reduce((p, m) => (c.picking[m] > c.picking[p] ? m : p)), also = c.months && c.picking[busiest] - 1;
  const cell = (kind, svg, head, text, how) => h('span', { class: `pc ${kind}` }, pic(svg), h('b', {}, head), h('span', { class: 'pc-text' }, text), h('i', { class: 'peek-note' }, how));
  return [
    cell('pc-height', mountainChart({ lo: f.lo, hi: f.hi, mid: c.mid, mids: c.mids, color }), spanText(f), w.height, 'Each dot is a growing region.'),
    cell('pc-harvest', harvestWheel({ picking: c.picking, months: c.months, color }), f.harvest, also ? `${also} others pick in ${new Date(2026, busiest, 1).toLocaleDateString('en-US', { month: 'long' })}` : '', 'Longer slices: more regions picking.'),
    cell('pc-rain', rainChart({ rain: w.rain, months: c.months, color }), w.rainy, w.drying, c.months ? 'Taller bars: more rain. Colored: harvest.' : 'Taller bars: more rain.'),
    cell('pc-warmth', warmthChart({ temp: w.temp, temps: TEMPS, color }), `${Math.round(w.temp)}°C (${Math.round(w.temp * 1.8 + 32)}°F)`, w.warmth, 'Shaded: best for arabica.'),
    cell('pc-ground', groundChart({ soil: SOILS[w.soil], volcano: w.volcano }), w.soilName, [w.soilText, w.volcano ? h('span', { class: 'pc-volcano' }, w.volcano[1] < 3 ? `On the slopes of ${w.volcano[0]}` : `${w.volcano[0]} is about ${w.volcano[1]} km away`) : null], 'Most likely soil, from a world model.')
  ];
}

/** The quick card for a region on a country's map. A mouse opens it by hovering and can move into it; a finger opens it with a tap. The X, Escape, or a tap elsewhere closes it.
 *  find(event or element) gives { g, r, bags } or null; mark(hit or null) highlights it on the map. */
function peekCard(area, frame, find, mark, spot) {
  let now = null, finger = false, shut = null, later;
  const same = (p, q) => p && q && p.g === q.g && p.r === q.r, card = h('section', { class: 'peek', hidden: true });
  const hide = () => { clearTimeout(later); if (!now) return; now = null; card.hidden = true; mark(null); document.removeEventListener('keydown', esc); };
  const close = () => { shut = now; hide(); }, esc = (e) => { if (e.key === 'Escape') close(); };
  const sheet = () => matchMedia('(max-width: 759px)').matches; // on a phone the card is a panel at the bottom of the screen
  const show = (hit) => {
    clearTimeout(later);
    if (same(hit, now)) return;
    if (!now) document.addEventListener('keydown', esc);
    now = hit;
    const { g, r, bags } = hit, f = FACTS[g.country].get(r.id), photo = storyOf(g, r)?.photos[0], own = bags.find((b) => b.photos?.front), c = compare(g.country, r.id), color = GROWN_COLOR;
    card.setAttribute('aria-label', r.name);
    card.replaceChildren(h('div', { class: 'peek-top' }, photo ? h('img', { src: photo.src, alt: '', style: photo.pos ? `object-position:${photo.pos}` : null }) : own ? h('img', { src: urlFor(own.photos.front), alt: '' }) : null,
      h('div', { class: 'peek-main' }, h('h3', { 'data-raw': 'true' }, r.name), h('span', { class: `peek-bags${bags.length ? '' : ' none'}` }, bags.length ? bagCount(bags.length) : 'No bags yet')), closeX(close)),
    tasteBlock(g, r), h('div', { class: 'peek-charts' }, regionCharts(g, r, f, c, color)), h('a', { class: 'btn primary block peek-open', 'data-raw': 'true', href: regionHref(g, r) }, `Explore ${r.name}`));
    card.hidden = false; card.scrollTop = 0; mark(hit);
    const at = spot(hit), box = frame.getBoundingClientRect(), floor = innerHeight - (document.querySelector('nav')?.offsetHeight || 0) - 8;
    if (sheet()) { card.style.top = card.style.left = ''; const over = at ? at.bottom + 14 - (innerHeight - (innerHeight - card.getBoundingClientRect().top)) : 0; if (over > 0) scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; } // keep the region in view above the panel
    // under the region when there is room on screen, else above it, so the region itself stays in view
    const tall = card.offsetHeight, wide = card.offsetWidth, below = at.bottom + 6, above = at.top - 6 - tall, top = below + tall <= floor ? below : above >= 4 ? above : Math.max(4, Math.min(below, floor - tall));
    card.style.top = `${top - box.top}px`; card.style.left = `${Math.max(10, Math.min(innerWidth - wide - 20, (at.left + at.right) / 2 - wide / 2)) - box.left}px`;
  };
  const soon = () => { clearTimeout(later); later = setTimeout(hide, 420); }; // time to move the mouse from the region into the card
  area.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; });
  area.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const hit = find(e); if (!hit) { shut = null; return soon(); } if (!same(hit, shut)) { shut = null; show(hit); } });
  area.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { shut = null; soon(); } });
  card.addEventListener('pointerenter', () => clearTimeout(later));
  card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') soon(); });
  area.addEventListener('focusin', (e) => { if (!e.target.matches(':focus-visible')) return; const hit = find({ target: e.target }); if (hit) show(hit); });
  frame.append(card);
  return { hide, /** True when the click was about a region. */ click: (e) => { const hit = find(e); if (!hit) { hide(); return false; } shut = null; if (finger && !same(hit, now)) show(hit); else go(regionHref(hit.g, hit.r)); return true; } };
}

/** His bags in one country, sorted into its growing regions. */
async function countryBags(g) {
  const bags = statBags(await getAllBags()).filter((b) => (b.origins || []).some((o) => neName(o) === g.country)).sort((a, b) => b.created - a.created), inRegion = new Map(), rest = [];
  for (const b of bags) { const r = pinOf(b)?.region; if (r) inRegion.set(r, [...(inRegion.get(r) || []), b]); else rest.push(b); }
  return { bags, inRegion, rest, counts: new Map([...inRegion].map(([id, list]) => [id, list.length])) };
}

/** A country's map with the quick card. `about`: the region it is centered on, or null for the whole country on its own. */
async function regionMap(g, { bags, inRegion, counts }, about = null) {
  await document.fonts.load('500 20px Petrona').catch(() => {}); // country names are measured before they are placed
  const pick = about?.id || null, [features, areas] = [await loadGeo(), (await import('./geo/growing-areas.json')).default], frame = h('div', { class: `placemap countrymap${about ? '' : ' floating'}` }), canvas = h('div'); let map;
  const box = h('div', { class: 'mapbox' }, canvas);
  frame.append(box);
  const width = () => Math.max(284, Math.min(760, Math.round(view.clientWidth - 36)));
  const light = (id) => { const svg = canvas.firstElementChild; svg.classList.toggle('picked', !!id);
    svg.querySelectorAll('[data-region]').forEach((el) => { el.classList.toggle('sel', el.dataset.region === id); });
    svg.querySelectorAll('[data-near]').forEach((el) => el.classList.toggle('sel', el.dataset.near === id)); };
  const find = (e) => {
    if (e.target.closest?.('[data-open],[data-bagpin]')) return null;
    let id = e.target.closest?.('[data-region]')?.dataset.region;
    if (!id && e.clientX != null) { const at = canvas.getBoundingClientRect(), k = width() / at.width; id = map.nearest((e.clientX - at.left) * k, (e.clientY - at.top) * k); }
    const r = id && id !== pick && g.regions.find((q) => q.id === id);
    return r ? { g, r, bags: inRegion.get(id) || [] } : null;
  };
  const card = peekCard(canvas, box, find, (hit) => light(hit ? hit.r.id : pick), (hit) => canvas.querySelector(`[data-region="${hit.r.id}"]`)?.getBoundingClientRect());
  const near = nearRelief[`./geo/relief-near/${g.slug}.webp`]; let sharp = null, asked = false; // the soft shading shows until the sharp one has loaded, and stays if he is offline
  const render = () => renderCountryMap(g, features, areas, countryRelief[`./geo/relief-whole/${g.slug}.webp`], counts, width(), { pick, bags, nearSrc: sharp,
    stations: STATIONS.filter((s) => s.country === g.country && s.region === pick).map((s) => ({ ...s, mine: bags.some((b) => stationOfBag(b, g.country) === s) })) });
  const draw = () => { map = render(); canvas.innerHTML = map.svg; card.hide(); light(pick); if (pick) sharpen(); };
  const opened = (el) => { const to = el.closest?.('[data-open]')?.dataset.open; if (to) { card.hide(); go(`#/map/${to}`); return true; }
    const i = el.closest?.('[data-bagpin]')?.dataset.bagpin; if (i == null) return false; card.hide(); pinSheet(map.pins[i], null); return true; };
  canvas.addEventListener('click', (e) => { if (!opened(e.target)) card.click(e); });
  canvas.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (opened(e.target)) return; const hit = find({ target: e.target }); if (hit) go(regionHref(hit.g, hit.r)); });
  function sharpen() { if (!near || asked) return; asked = true; const img = new Image();
    img.onload = () => { sharp = near; const t = h('div'); t.innerHTML = render().svg; canvas.querySelector('.relief')?.replaceWith(t.querySelector('.relief')); };
    img.src = near; }
  const start = () => { draw(); let last = width(); const at = location.hash; mapResize = () => { if (location.hash === at && Math.abs(width() - last) > 24) { last = width(); draw(); } }; };
  return { frame, start };
}

const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const titleOf = (g) => placeText(/China$/.test(g.country) ? 'China' : originLabel(g.country));
const drawing = (svg, cls) => { const d = h('span', { class: cls }); d.innerHTML = svg; return d; };
/** A country: how its coffee tastes and why, its regions, and when it is picked and arrives. */
async function countryMapView(slug, rest) {
  const g = Object.values(GROW).find((x) => x.slug === slug);
  if (!g) return go('#/map');
  if (rest === 'bags') return countryBagsView(g);
  const chosen = g.regions.find((r) => r.id === rest);
  if (chosen) return regionView(g, chosen);
  renderTabs('map');
  const mine = await countryBags(g), { bags, counts } = mine, map = await regionMap(g, mine), c = countryFacts(g), name = titleOf(g), all = g.regions.length;
  const areas = (await import('./geo/growing-areas.json')).default, regions = [...g.regions].sort((a, b) => a.name.localeCompare(b.name));
  const month = (m, i) => { const on = [c.picked.includes(i) && 'picked', c.arrives.includes(i) && 'arrives'].filter(Boolean); return h('li', { 'aria-label': `${m}: ${on.map((k) => (k === 'picked' ? 'harvested' : c.where.toLowerCase().replace('us', 'US'))).join(', ') || 'neither'}` }, h('i', { class: on.join(' ') }), h('span', { 'aria-hidden': 'true' }, m[0])); };
  view.replaceChildren(h('div', { class: 'country' },
    h('nav', { class: 'crumbs', 'aria-label': 'Where you are' }, h('button', { class: 'back', onClick: () => go('#/map') }, '‹ Map'), h('span', { class: 'slash', 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, titleOf(g))),
    h('section', { class: 'plum' },
      h('div', { class: 'c-top' }, h('div', {}, h('h1', { 'data-raw': 'true', class: g.country.length > 15 && !/^(D|Peo)/.test(g.country) ? 'longest' : g.country.length > 10 || g.country === 'Hawaii' ? 'long' : null }, name), h('p', { class: 'c-had' }, bags.length ? ['You’ve had ', h('a', { href: `#/map/${g.slug}/bags`, onClick: () => { slide = 'in'; } }, `${bagCount(bags.length)} ›`)] : 'You haven’t had any yet')), drawing(countryShape(g, await loadGeo(), areas), 'c-shape')),
      h('p', { class: 'c-label' }, 'Common Tasting Notes'), h('ul', { class: 'c-notes' }, c.notes.map((n) => h('li', {}, drawing(noteIcon(n), ''), n))), tasteScales(c.acidity, c.body)),
    h('section', { class: 'c-part' }, h('h2', {}, 'What Impacts Flavor Here'), c.impacts.map((p) => h('div', { class: 'impact' }, drawing(p.icon, ''), h('div', {}, h('h3', { 'data-raw': 'true' }, p.title), h('p', {}, p.text))))),
    h('section', { class: 'plum c-regions' }, h('h2', {}, `${NUMBERS[all] || all} Coffee Region${all === 1 ? '' : 's'}`), counts.size ? h('p', { class: 'c-tried' }, 'You’ve tried ', h('b', {}, `${counts.size} of ${all}`)) : null, map.frame,
      h('ul', { class: 'c-list', style: `grid-template-rows:repeat(${Math.ceil(all / 2)},auto)` }, regions.map((r) => h('li', {}, h('a', { class: counts.has(r.id) ? 'tried' : null, href: regionHref(g, r) }, h('b', {}, r.name), h('span', {}, tasteOf(g.country, r.id)?.flavors.slice(0, 2).join(', ') || '')))))),
    c.picked.length ? h('section', { class: 'c-part c-months' }, h('h2', {}, c.arrives.length ? 'Harvest and Arrival Months' : 'Harvest Months'), h('ol', {}, MONTH_NAMES.map(month)),
      h('p', { class: 'c-key' }, h('span', {}, h('i', { class: 'picked' }), 'Harvested'), c.arrives.length ? h('span', {}, h('i', { class: 'arrives' }), c.where) : null), c.allYear ? h('p', {}, c.allYear) : null) : null));
  map.start();
}

/** Every bag from one country, with what its label says. */
async function countryBagsView(g) {
  renderTabs('map');
  const { bags } = await countryBags(g), name = titleOf(g), home = `#/map/${g.slug}`;
  if (!bags.length) return go(home);
  const back = () => { slide = 'out'; if (cameBy === home) history.back(); else go(home); };
  const where = (b) => { const pin = pinOf(b); return g.regions.find((q) => q.id === pin?.region)?.name || b.region || (pin?.where || '').split(',')[0]; };
  view.replaceChildren(h('div', { class: 'country' },
    h('nav', { class: 'crumbs', 'aria-label': 'Back' }, h('button', { class: 'back', onClick: back }, '‹ ', titleOf(g))),
    h('h1', { class: 'b-head', 'data-raw': 'true' }, 'Your ', h('span', {}, bagCount(bags.length)), ' From ', name),
    h('ul', { class: 'b-list' }, bags.map((b) => { const row = (k, v) => (v ? [h('dt', {}, k), h('dd', {}, v)] : []), facts = [row('Variety', b.variety), row('Elevation', altitudeText(b.altitude)), row('Roasted', /^\d{4}-\d{2}-\d{2}$/.test(b.roastDate || '') ? fmtDate({ value: b.roastDate, precision: 'day' }) : b.roastDate), row('Bag Size', b.bagSize)].flat();
      return h('li', {}, h('a', { href: `#/bag/${b.id}` }, b.photos?.front ? h('img', { src: urlFor(b.photos.front), alt: '', loading: 'lazy' }) : bagArt(b),
        h('div', {}, b.roaster && b.name ? h('p', { class: 'b-by' }, b.roaster) : null, h('h2', { 'data-raw': 'true' }, bagTitle(b), sampleTag(b)), h('p', { class: 'b-from' }, [where(b), b.process].filter(Boolean).join(' · ')), b.rating ? stars(b.rating) : null, b.flavors?.length ? h('p', {}, b.flavors.map(titleCase).join(', ')) : null, facts.length ? h('dl', {}, facts) : null))); }))));
}

/** One growing region, all on one page: his bags, what makes it different, photos, where it is, then the finer detail folded away. */
async function regionView(g, r) {
  renderTabs('map');
  const mine = await countryBags(g), own = mine.inRegion.get(r.id) || [], map = await regionMap(g, mine, r), story = storyOf(g, r), f = FACTS[g.country].get(r.id), c = compare(g.country, r.id);
  const color = GROWN_COLOR, country = titleOf(g);
  const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text), credit = (p) => h('small', {}, `${p.where}. Photo: `, out(p.page, p.by), ', ', p.license[1] ? out(p.license[1], p.license[0]) : p.license[0]);
  const row = (k, v, versus, chart) => (v ? [h('dt', {}, k), h('dd', {}, v, chart || null, versus ? h('span', { class: 'versus' }, versus) : null)] : []);
  const fold = (title, ...kids) => h('details', { class: 'fold' }, h('summary', {}, title), kids);
  const list = STATIONS.filter((s) => s.country === g.country && s.region === r.id);
  const stations = list.length ? fold('Processing Stations',
    h('p', { class: 'placetext' }, `Coffee here is often named after the station that washes and dries it, not a farm. Each one buys from hundreds of small farms.${g.country === 'Kenya' ? ' In Kenya they are called factories.' : ''}`),
    h('ul', { class: 'stationlist' }, list.map((s) => { const n = own.filter((b) => stationOfBag(b, g.country) === s).length;
      return h('li', {}, h('span', { class: 'altname', 'data-raw': 'true' }, s.name, n ? h('b', { class: 'stown' }, `${n} bag${n > 1 ? 's' : ''}`) : null), h('span', { class: 'altnum' }, s.altitude ? `${s.altitude} masl` : ''),
        h('span', { class: 'stwhere' }, `${s.where.replace(/\.$/, '')}.`, s.exact || /not a station/.test(s.where) ? null : h('i', {}, s.at ? ' Shown at the nearest known place.' : ' Exact place not found, so it is not on the map.'))); })),
    list.some((s) => s.at) ? h('p', { class: 'hint' }, 'Squares on the map are stations. Some locations ', out('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors'), '.') : null)
    : featureRegion(g.country) === 'Latin America' ? fold('How Coffees Are Named', h('p', { class: 'placetext' }, 'Coffee here is usually named after the farm, which often does its own processing.')) : null;
  const [lead, ...more] = story?.photos || [];
  view.replaceChildren(...[h('div', { class: 'topbar' }, h('button', { class: 'back', onClick: () => go(`#/map/${g.slug}`) }, '‹ ', country)),
    lead ? h('figure', { class: 'regionhero' }, h('img', { src: lead.src, alt: lead.alt, style: lead.pos ? `object-position:${lead.pos}` : null })) : null,
    h('div', { class: 'entry-head' }, h('h1', { 'data-raw': 'true' }, r.name), h('span', { class: 'from' }, story ? story.within : country)),
    h('h2', { class: 'placeh frombagsh' }, own.length ? `${bagCount(own.length)} from Here` : 'Your Bags'),
    own.length ? h('div', { class: 'frombags', tabindex: '0', role: 'region', 'aria-label': 'Your bags from here' }, own.map((b) => h('a', { href: `#/bag/${b.id}` }, h('span', { class: 'frompic' }, b.photos?.front ? h('img', { src: urlFor(b.photos.front), alt: '' }) : bagArt(b)), h('b', {}, bagTitle(b)), b.roaster && b.name ? h('span', {}, b.roaster) : null))) : h('p', { class: 'hint' }, 'No bags from here yet.'),
    h('h2', { class: 'placeh' }, 'What Sets It Apart'), h('p', { class: 'placetext lead' }, f.note), h('ul', { class: 'apart' }, c.apart.map((t) => h('li', {}, t))),
    h('h2', { class: 'placeh' }, 'How It Usually Tastes'), h('div', { class: 'regiontaste' }, tasteBlock(g, r)),
    h('h2', { class: 'placeh' }, 'Elevation, Climate and Soil'), h('div', { class: 'peek-charts onpage' }, regionCharts(g, r, f, c, color)),
    story ? h('h2', { class: 'placeh' }, story.photosTitle) : null, story ? h('p', { class: 'placetext' }, story.about) : null,
    story ? h('div', { class: 'placephotos', tabindex: '0', role: 'region', 'aria-label': 'Photos. Scroll sideways to see more.' }, story.photos.map((p) => h('figure', {}, h('img', { src: p.src, alt: p.alt, loading: 'lazy', style: p.pos ? `object-position:${p.pos}` : null }), h('figcaption', {}, h('b', {}, p.title), h('span', {}, p.text), credit(p))))) : null,
    h('h2', { class: 'placeh' }, 'Where It Is'), map.frame,
    h('div', { class: 'folds' }, fold(`Compared with All ${TOTAL} Regions`, h('dl', { class: 'ledger placefacts' }, row('Elevation', spanText(f), c.altitude), row('Grown Here', f.grown, c.grown), row('Varieties', f.varieties, c.varieties), row('Process', f.process, c.process)), h('p', { class: 'hint' }, 'These are typical figures. Guides differ, and single farms can fall outside them.')),
      stations, fold('What Can Grow at This Elevation', h('p', { class: 'placetext' }, f.can)))].filter(Boolean));
  map.start();
}

const countriesText = (names) => { const n = countCountries(names); return `${n} Countr${n === 1 ? 'y' : 'ies'}`; };

async function mapView() {
  renderTabs('map');
  const bags = statBags(await getAllBags());
  const features = await loadGeo();
  const areas = (await import('./geo/growing-areas.json')).default;

  // bags per Natural Earth shape; Hawaii bags are kept apart from the mainland US
  const counts = new Map(), byCountry = new Map();
  for (const b of bags) for (const c of b.origins || []) {
    const name = neName(c);
    counts.set(name, (counts.get(name) || 0) + 1);
    if (!byCountry.has(name)) byCountry.set(name, []);
    byCountry.get(name).push(b);
  }

  const mode = sessionStorage.getItem('mapMode') || 'beans';
  const seg = h('div', { class: 'seg', role: 'tablist' },
    ['beans', 'shops'].map((m) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === m), class: mode === m ? 'on' : '', onClick: () => { sessionStorage.setItem('mapMode', m); resetMapViews(); mapView(); } }, m === 'beans' ? 'Beans' : 'Shops')));

  if (mode === 'shops') {
    return shopsMapView(seg);
  }

  await document.fonts.load('500 20px Petrona').catch(() => {}); // country names are measured before they are placed

  // one tall strip along the coffee belt: it fills the screen, and swiping sideways travels from region to region
  let at = Math.max(0, BELT_STOPS.findIndex((v) => v.id === sessionStorage.getItem('mapView'))), belt;
  const holder = h('div', { class: 'beltinner' });
  const strip = h('div', { class: 'beltscroll', tabindex: '0', role: 'region', 'aria-label': 'Map of the coffee belt. Scroll sideways to see other regions.' }, holder);
  const arrow = svgIcon('<path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
  const hint = h('button', { type: 'button', class: 'belthint', onClick: () => goTo(at + 1) }, h('span', {}, 'Scroll to see other regions'), h('span', { class: 'belthint-arrow', 'aria-hidden': 'true' }, arrow));
  const chipEls = BELT_STOPS.map((v, i) => h('button', { type: 'button', role: 'tab', class: 'chip', onClick: () => goTo(i) }, v.chip));
  const chips = h('div', { class: 'chips zoomchips', role: 'tablist', 'aria-label': 'Go to a region' }, chipEls);
  const mapHeight = () => Math.max(340, Math.min(680, Math.round(tabsEl.getBoundingClientRect().top - strip.getBoundingClientRect().top - window.scrollY) - 12)); // down to just above the tab bar
  const stopX = (i) => Math.max(0, Math.min(beltAt(BELT_STOPS[i].west, belt.width), belt.width - strip.clientWidth));
  const goTo = (i) => { setZoom(1); strip.scrollTo({ left: stopX(Math.min(i, BELT_STOPS.length - 1)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  // Central America is small and crowded, so it has its own closer view: [west, south, east, north]
  const CENTRAL = [-94.2, 6.8, -76.6, 18.6];
  const centralZoom = () => { const k = belt.width / zoom; return Math.min(MAX_ZOOM, strip.clientWidth / (beltAt(CENTRAL[2], k) - beltAt(CENTRAL[0], k)), (strip.clientHeight / k / (CENTRAL[3] - CENTRAL[1])) * 268); };
  const onCentral = () => { if (zoom < 1.5) return false; const [x, y] = belt.proj([(CENTRAL[0] + CENTRAL[2]) / 2, (CENTRAL[1] + CENTRAL[3]) / 2]); return Math.abs(strip.scrollLeft + strip.clientWidth / 2 - x) < strip.clientWidth / 2 && Math.abs(strip.scrollTop + strip.clientHeight / 2 - y) < strip.clientHeight / 2; };
  const central = h('button', { type: 'button', class: 'centralbtn', onClick: () => { if (onCentral()) return goTo(0);
    setZoom(centralZoom()); const [x, y] = belt.proj([(CENTRAL[0] + CENTRAL[2]) / 2, (CENTRAL[1] + CENTRAL[3]) / 2]); strip.scrollLeft = x - strip.clientWidth / 2; strip.scrollTop = y - strip.clientHeight / 2; showHint(); } });
  /** The notes logged most on this region's bags, most common first. */
  const yours = (region) => {
    const n = new Map();
    for (const b of bags) if ((b.origins || []).some((o) => featureRegion(neName(o)) === region)) for (const f of new Set(b.flavors || [])) n.set(f, (n.get(f) || 0) + 1);
    const top = [...n].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 3).map(([f], i) => (i ? f.toLowerCase() : f));
    return top.length ? h('dd', {}, top.join(', ')) : h('dd', { class: 'hint' }, 'None logged yet.');
  };
  const notes = h('dl', { class: 'beltnotes' });
  const showHint = () => { const off = at !== 0 || zoom > 1, here = onCentral(); hint.classList.toggle('gone', off); hint.tabIndex = off ? -1 : 0; central.hidden = at !== 0; central.textContent = here ? 'See All of Latin America' : 'Zoom to Central America'; };
  const mark = () => {
    chipEls.forEach((c, i) => { c.classList.toggle('on', i === at); c.setAttribute('aria-selected', String(i === at)); });
    showHint();
    notes.replaceChildren(h('div', {}, h('dt', {}, 'Typical Notes'), h('dd', {}, BELT_STOPS[at].typical.join(', '))), h('div', {}, h('dt', {}, 'Your Notes'), yours(BELT_STOPS[at].region)));
  };
  const draw = () => { belt = renderBelt(features, areas, beltRelief, counts, Math.round(mapHeight() * zoom)); holder.innerHTML = belt.svg; holder.style.width = `${belt.width}px`; strip.style.height = `${mapHeight() + 2}px`; strip.classList.toggle('zoomed', zoom > 1); less.disabled = zoom <= 1; closer.disabled = zoom >= MAX_ZOOM; showHint(); };
  // zooming redraws the map, so names keep their size while the places spread apart
  const MAX_ZOOM = 4;
  let zoom = 1;
  const setZoom = (z, cx = strip.clientWidth / 2, cy = strip.clientHeight / 2) => {
    z = Math.max(1, Math.min(MAX_ZOOM, z));
    if (Math.abs(z - zoom) < 0.01) return;
    const k = z / zoom, x = (strip.scrollLeft + cx) * k - cx, y = (strip.scrollTop + cy) * k - cy;
    zoom = z; draw(); strip.scrollLeft = x; strip.scrollTop = y;
  };
  const less = h('button', { type: 'button', 'aria-label': 'Zoom out', onClick: () => setZoom(zoom / 1.8) }, '−'), closer = h('button', { type: 'button', 'aria-label': 'Zoom in', onClick: () => setZoom(zoom * 1.8) }, '+');
  let pinch = null;
  const span = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  strip.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) return;
    const box = strip.getBoundingClientRect(), t = e.touches, cx = (t[0].clientX + t[1].clientX) / 2 - box.left, cy = (t[0].clientY + t[1].clientY) / 2 - box.top;
    pinch = { d: span(t), cx, cy, k: 1 }; holder.style.transformOrigin = `${strip.scrollLeft + cx}px ${strip.scrollTop + cy}px`;
  }, { passive: true });
  strip.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault(); pinch.k = Math.max(1 / zoom, Math.min(MAX_ZOOM / zoom, span(e.touches) / pinch.d)); holder.style.transform = `scale(${pinch.k})`;
  }, { passive: false });
  for (const end of ['touchend', 'touchcancel']) strip.addEventListener(end, () => { if (!pinch) return; const { k, cx, cy } = pinch; pinch = null; holder.style.transform = ''; setZoom(zoom * k, cx, cy); });
  const beltmap = h('div', { class: 'beltmap' }, strip, hint, central, h('div', { class: 'zoombtns' }, closer, less));
  const saved = JSON.parse(sessionStorage.getItem('mapSpot') || 'null');
  if (saved) zoom = saved.z;
  const keepSpot = () => sessionStorage.setItem('mapSpot', JSON.stringify({ lon: beltLon(strip.scrollLeft, belt.width), y: strip.scrollTop / belt.width, z: zoom }));
  strip.addEventListener('scroll', () => {
    const lon = beltLon(strip.scrollLeft + strip.clientWidth / 2, belt.width), i = lon < -26 ? 0 : lon < 64 ? 1 : 2;
    if (strip.isConnected) keepSpot();
    if (i !== at) { at = i; sessionStorage.setItem('mapView', BELT_STOPS[i].id); mark(); } else showHint();
  }, { passive: true });
  let lastW = view.clientWidth;
  mapResize = () => { if (location.hash.startsWith('#/map') && Math.abs(view.clientWidth - lastW) > 24) { const lon = beltLon(strip.scrollLeft, belt.width); lastW = view.clientWidth; draw(); strip.scrollLeft = beltAt(lon, belt.width); } };
  // names and small countries are easy to miss with a finger, so a tap close to one counts as a tap on it
  const countryAt = (e) => {
    const own = e.target.closest?.('[data-country]')?.dataset.country;
    if (own || e.clientX == null) return own;
    const box = holder.firstElementChild.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; let best = null;
    for (const l of belt.labels) { const d = Math.hypot(Math.max(l.x0 - x, 0, x - l.x1), Math.max(l.y0 - y, 0, y - l.y1)); if (d <= 13 && (!best || d < best.d)) best = { country: l.country, d }; }
    if (best) return best.country;
    for (const r of [7, 14]) for (let i = 0; i < 8; i++) { const c = document.elementFromPoint(e.clientX + r * Math.cos((i * Math.PI) / 4), e.clientY + r * Math.sin((i * Math.PI) / 4))?.closest?.('.beltinner [data-country]')?.dataset.country; if (c) return c; }
    return null;
  };
  const open = (e) => { const c = countryAt(e); if (c) { keepSpot(); showCountry(c); } };
  const lift = (c) => holder.querySelectorAll('[data-country]').forEach((el) => el.classList.toggle('over', el.dataset.country === c));
  holder.addEventListener('click', open);
  holder.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') lift(e.target.closest?.('[data-country]')?.dataset.country); });
  holder.addEventListener('pointerleave', () => lift());
  holder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open({ target: e.target }); } });
  const unpinned = bags.filter((b) => !pinOf(b) && (b.origins || []).length < 2);

  // under the map: a bar in each region's color, its countries below with their counts lined up
  const panels = REGION_COLORS.map(([region, color]) => {
    const rows = [...byCountry].filter(([c]) => featureRegion(c) === region).sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0]));
    if (!rows.length) return null;
    const total = new Set(rows.flatMap(([, list]) => list)).size; // a blend is one bag, however many of these countries are in it
    return h('section', { class: 'rpanel', style: `--rc:${color}` },
      h('h3', {}, VIEWS.find((v) => v.region === region)?.title || region, h('span', { class: 'rp-n', 'aria-label': `${total} bag${total === 1 ? '' : 's'}` }, String(total))),
      h('div', { class: 'rp-list' }, rows.map(([c, list]) => h('button', { type: 'button', class: 'rp-row', 'aria-label': `${originLabel(c)}, ${list.length} bag${list.length === 1 ? '' : 's'}`, onClick: () => showCountry(c) },
        h('span', {}, placeText(originLabel(c))), h('b', {}, String(list.length))))));
  }).filter(Boolean);
  // two columns: each region goes under whichever column is shorter so far
  const cols = [[], []], tall = [0, 0];
  for (const p of panels) { const i = tall[0] <= tall[1] ? 0 : 1; cols[i].push(p); tall[i] += 1 + p.querySelectorAll('.rp-row').length; }

  function showCountry(name) {
    if (GROW[name]) return go(`#/map/${GROW[name].slug}`);
    const list = byCountry.get(name) || [];
    const title = originLabel(name);
    const close = () => closeSheet(scrim, sheet);
    const scrim = h('div', { class: 'sheet-scrim', onClick: close });
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title },
      h('div', { class: 'row space' }, h('h2', { style: `margin:0;font-size:24px;text-transform:none;letter-spacing:0;color:var(--ink)` }, placeText(title), ` · ${list.length} Bag${list.length === 1 ? '' : 's'}`), closeX(close)),
      h('div', { style: 'height:8px' }),
      list.map((b) => h('a', { class: 'bagrow', href: `#/bag/${b.id}`, onClick: close },
        b.photos?.front ? h('img', { src: urlFor(b.photos.front), alt: '' }) : bagArt(b),
        h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, bagTitle(b), sampleTag(b)), h('div', { class: 'muted', style: 'font-size:14px' }, [b.roaster, fmtDate(bagDate(b))].filter(Boolean).join(' · ')), stars(b.rating)))));
    openSheet(scrim, sheet, close);
  }

  view.replaceChildren(h('h1', { 'data-raw': 'true', class: 'maphead' }, counts.size ? `Coffee from ${countriesText([...counts.keys()])}` : 'No Bags Yet'), seg,
    chips,
    h('section', { class: 'mapcard' }, mapKey([swatch([...new Set(BELT_STOPS.map((v) => regionColor(v.region)))]), 'Countries with Your Bags'], [swatch(['#9d7082']), 'Other Growing Areas']), beltmap, notes,
      h('p', { class: 'mapcredit hint' }, 'Growing areas are estimates from ', h('a', { href: SPAM.source, target: '_blank', rel: 'noopener' }, 'MapSPAM 2020'), ' by IFPRI, ', h('a', { href: SPAM.license, target: '_blank', rel: 'noopener' }, 'CC BY 4.0'), ', corrected with NOAA elevation.')),
    panels.length > 1 ? h('div', { class: 'rpanels' }, h('div', {}, cols[0]), h('div', {}, cols[1])) : h('div', { class: 'rpanels one' }, panels),
    unpinned.length ? h('section', { class: 'unpinned' }, h('h2', { class: 'placeh' }, 'Which Region are These From?'), h('p', { class: 'hint' }, 'The bag only names a country. Add a region to place it on the map.'),
      h('div', { class: 'placebags' }, unpinned.map((b) => h('a', { href: `#/edit/${b.id}` }, h('b', {}, bagTitle(b)), h('span', {}, 'Add Region'))))) : null,
    bags.length ? null : h('p', { class: 'muted hint' }, 'No bags yet. Add a bag, or load sample bags in Settings.'));
  draw(); mark(); // once it is on the page, so it can measure the room it has
  strip.scrollLeft = saved ? beltAt(saved.lon, belt.width) : stopX(at);
  if (saved) strip.scrollTop = saved.y * belt.width;
}

/* ---------- coffee shops ---------- */
const DRINKS = ['Cortado', 'Espresso', 'Cappuccino', 'Flat white', 'Latte', 'Pour over', 'Other'];

/** Date control with a precision step. Default is today. */
function dateField(date, onChange) {
  const box = h('div');
  const today = localToday();
  const draw = () => {
    const p = date.precision;
    const set = (v) => { date.value = v || null; onChange(); };
    const field = p === 'day' ? h('input', { type: 'date', value: date.value || '', 'aria-label': 'Date', onChange: (e) => set(e.target.value) })
      : p === 'month' ? h('input', { type: 'month', value: (date.value || '').slice(0, 7), 'aria-label': 'Month', onChange: (e) => set(e.target.value) })
      : p === 'year' ? h('input', { type: 'number', inputMode: 'numeric', min: 1990, max: 2100, placeholder: 'e.g. 2022', value: (date.value || '').slice(0, 4), 'aria-label': 'Year', onChange: (e) => set(e.target.value ? String(e.target.value).slice(0, 4) : '') })
      : h('div', { class: 'muted hint' }, 'No date.');
    box.replaceChildren(segmented([{ value: 'unknown', short: 'Unknown' }, { value: 'year', short: 'Year' }, { value: 'month', short: 'Month' }, { value: 'day', short: 'Day' }], p, 'Date precision', (v) => {
      const prec = v || 'unknown';
      const keep = date.value || (prec === 'day' ? today : prec === 'month' ? today.slice(0, 7) : prec === 'year' ? today.slice(0, 4) : null);
      date.precision = prec;
      date.value = prec === 'unknown' ? null : keep ? keep.slice(0, prec === 'day' ? 10 : prec === 'month' ? 7 : 4) : null;
      onChange(); draw();
    }), h('div', { style: 'height:10px' }), field);
  };
  draw();
  box.redraw = draw;
  return box;
}

const shopTitle = (s) => s.name || 'Coffee shop';
const shopPlace = (s) => [s.city, s.country === 'United States of America' ? 'USA' : s.country].filter(Boolean).join(', ');

async function shopFormView(editId, carry) {
  renderTabs(editId ? 'shops' : 'add');
  document.body.classList.add('sticky-save');
  const existing = editId ? await getShop(editId) : null;
  if (editId && !existing) return go('#/shops');
  const savedShops = (await getAllShops()).filter((s) => s.id !== editId);
  const today = localToday();
  const blank = { name: '', city: '', country: '', address: '', lat: null, lon: null, locSource: '', rating: 0, order: 'Cortado', orderOther: '', date: { value: today, precision: 'day' }, notes: '' };
  const draft = !editId && sessionStorage.getItem('quietRestoreShop') !== '1' ? await getMeta('shopDraft') : null;
  const restored = !carry && !!(draft && (draft.name || draft.city || draft.notes));
  const d = carry ? carry.d : existing ? { ...existing, date: { ...(existing.date || { value: null, precision: 'unknown' }) } } : restored ? { ...blank, ...draft, date: { ...blank.date, ...(draft.date || {}) } } : { ...blank };
  let photo = carry ? carry.photo : existing?.photo;
  let dirty = false, draftTimer = 0, manual = carry ? carry.manual : false;
  const hist = formHistory(() => ({ d: structuredClone(d), photo, manual }), (a, b) => JSON.stringify(a.d) === JSON.stringify(b.d) && a.photo === b.photo && a.manual === b.manual, carry?.stack);
  const undo = undoButton(hist, (s) => shopFormView(editId, { d: structuredClone(s.d), photo: s.photo, manual: s.manual, stack: hist.stack }));
  const touch = () => {
    hist.note();
    dirty = true;
    if (editId) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { if (d.name || d.city || d.notes) putMeta('shopDraft', { ...d }); }, 400);
  };

  const errBox = h('div', { class: 'form-err', role: 'alert', hidden: true });
  const showErr = (m) => { errBox.textContent = m; errBox.hidden = !m; if (m) errBox.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

  /* --- 1. which shop: search first, or type it in --- */
  const identity = h('div', { class: 'f' });
  const results = h('div', { class: 'rlist', hidden: true });
  const status = h('div', { class: 'muted hint rstatus', 'aria-live': 'polite' });
  let timer = 0, ctl = null;
  const chosen = () => d.name && d.city;

  const showList = (list) => results.replaceChildren(...list.map((r) => h('button', { type: 'button', class: 'rrow', onClick: () => choose(r) },
    h('b', {}, r.name), h('span', { class: 'muted' }, [r.address || r.city, r.country === 'United States of America' ? 'USA' : r.country].filter(Boolean).join(' · ')))));
  const noMatch = (q) => ['No match. ', h('button', { type: 'button', class: 'linkbtn', onClick: () => { manual = true; d.name = d.name || q; drawIdentity(); } }, 'Enter It Yourself')];
  let shownFor = '';
  async function runSearch(q, local) {
    clearTimeout(timer); ctl?.abort();
    ctl = new AbortController();
    shownFor = q;
    try {
      const net = await searchOSM(q, ctl.signal);
      const key = (r) => `${r.name.toLowerCase()}|${(r.city || '').toLowerCase()}`;
      const have = new Set(local.map(key));
      const list = [...local, ...net.filter((r) => !have.has(key(r)))].slice(0, 7);
      showList(list);
      results.hidden = !list.length;
      status.replaceChildren(...(list.length ? [] : noMatch(q)));
    } catch (err) {
      if (err.name === 'AbortError') return;
      status.replaceChildren(...(local.length ? ['Search needs the internet. Showing saved places. '] : ['Search needs the internet. ']), h('button', { type: 'button', class: 'linkbtn', onClick: () => { manual = true; drawIdentity(); } }, 'Enter It Yourself'));
    }
  }
  const findIn = h('input', { type: 'search', placeholder: 'Shop name and city', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'search', 'aria-label': 'Find the shop',
    onKeydown: (e) => { // Enter searches now instead of waiting for typing to pause
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const q = e.target.value.trim();
      if (q.length < 3 || q === shownFor) return;
      status.textContent = 'Searching…';
      runSearch(q, localShops(q, savedShops));
    },
    onInput: (e) => {
      clearTimeout(timer); ctl?.abort(); shownFor = '';
      const q = e.target.value.trim();
      results.hidden = true; status.replaceChildren();
      if (q.length < 3) return;
      const local = localShops(q, savedShops); // saved and known shops show at once, even offline
      if (local.length) { showList(local); results.hidden = false; }
      status.textContent = 'Searching…';
      timer = setTimeout(() => runSearch(q, local), 500);
    } });
  function choose(r) {
    Object.assign(d, { name: r.name, city: r.city, country: r.country, address: r.address, lat: r.lat, lon: r.lon, locSource: r.approx ? 'city' : 'osm' });
    touch(); drawIdentity();
  }
  function clearShop() {
    Object.assign(d, { name: '', city: '', country: '', address: '', lat: null, lon: null, locSource: '' });
    manual = false; touch(); drawIdentity();
  }

  const nameIn = h('input', { value: d.name, autocapitalize: 'words', autocomplete: 'off', 'aria-label': 'Shop name', onInput: (e) => { d.name = e.target.value; touch(); } });
  const cityList = h('div', { class: 'rlist', hidden: true });
  const cityIn = h('input', { type: 'search', placeholder: 'Start typing a city', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'City', onInput: (e) => {
    const m = searchCities(e.target.value);
    cityList.replaceChildren(...m.map((c) => h('button', { type: 'button', class: 'rrow', onClick: () => {
      Object.assign(d, { city: c.name, country: c.country, lat: c.lat, lon: c.lon, locSource: 'city', address: '' }); touch(); drawIdentity();
    } }, h('b', {}, c.name), h('span', { class: 'muted' }, c.country))));
    cityList.hidden = !m.length;
  } });

  function drawIdentity() {
    if (chosen() && !(manual && d.locSource !== 'osm' && !d.city)) {
      identity.replaceChildren(
        h('span', { class: 'lbl' }, 'Shop'),
        h('div', { class: 'shopcard' },
          h('div', { class: 'shopcard-main' },
            h('div', { class: 'shopcard-name', 'data-raw': 'true' }, d.name),
            h('div', { class: 'muted' }, d.address ? `${d.address}${d.country ? ', ' + shopPlace({ country: d.country }) : ''}` : shopPlace(d)),
            d.locSource === 'city' ? h('div', { class: 'muted hint' }, 'The pin goes at the center of the city.') : null),
          h('button', { type: 'button', class: 'pill quiet', onClick: clearShop }, 'Change')));
    } else if (manual) {
      identity.replaceChildren(
        h('span', { class: 'lbl' }, 'Shop'),
        h('label', { class: 'f tight' }, h('span', {}, 'Shop Name'), nameIn),
        h('div', { class: 'f tight' }, h('span', { class: 'lbl' }, 'City'),
          d.city
            ? h('div', { class: 'chips' }, h('span', { class: 'chip on' }, shopPlace(d), h('button', { type: 'button', class: 'x linkbtn', 'aria-label': 'Change city', onClick: () => { Object.assign(d, { city: '', country: '', lat: null, lon: null, locSource: '' }); touch(); drawIdentity(); } }, ' ✕')))
            : [h('div', { class: 'cpick-box' }, cityIn), cityList, h('div', { class: 'muted hint' }, 'Pick from the list so the shop lands on the map.')]),
        h('button', { type: 'button', class: 'linkbtn', onClick: () => { manual = false; drawIdentity(); } }, 'Search Instead'));
    } else {
      identity.replaceChildren(
        h('label', { class: 'lbl', for: 'shopfind' }, 'Find the Shop'),
        h('div', { class: 'cpick-box' }, findIn),
        status, results,
        h('div', { class: 'rfoot' },
          h('button', { type: 'button', class: 'linkbtn', onClick: () => { manual = true; drawIdentity(); } }, 'Enter It Yourself'),
          h('span', { class: 'muted hint' }, OSM_CREDIT)));
      findIn.id = 'shopfind';
    }
  }
  drawIdentity();

  /* --- 2. the visit --- */
  const dateBox = dateField(d.date, touch);
  const picker = photoSlot({ label: 'Photo', hint: 'Optional', blob: photo, onChange: (b, when) => {
    photo = b;
    if (when && !existing && d.date.precision === 'day' && d.date.value === today && when !== today) { d.date.value = when; dateBox.redraw(); toast('Date set from the photo'); }
    touch();
  } });
  const orderBox = h('div');
  const drawOrder = () => orderBox.replaceChildren(
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Drink ordered' }, DRINKS.map((o) => h('button', { type: 'button', class: 'chip' + (d.order === o ? ' on' : ''), 'aria-pressed': String(d.order === o), onClick: () => { d.order = d.order === o ? '' : o; touch(); drawOrder(); } }, o))),
    d.order === 'Other' ? h('input', { style: 'margin-top:10px', placeholder: 'What was ordered?', value: d.orderOther || '', 'aria-label': 'Drink ordered', onInput: (e) => { d.orderOther = e.target.value; touch(); } }) : null);
  drawOrder();

  const saveBtn = h('button', { class: 'primary block', type: 'button', onClick: save }, editId ? 'Save Changes' : 'Save Shop');
  async function save() {
    d.name = (d.name || '').trim();
    if (!d.name) return showErr('Find the shop, or enter its name, to save it.');
    if (!d.city) return showErr('Pick the city so the shop can go on the map.');
    saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; showErr('');
    try {
      const shop = { ...(existing || {}), ...d, id: existing?.id || uid(), created: existing?.created || Date.now(), photo };
      if (shop.city) delete shop.check; // saving with a city confirms the shop
      await putShop(shop);
      clearTimeout(draftTimer); await delMeta('shopDraft');
      toast(editId ? 'Saved' : 'Shop added');
      sessionStorage.setItem('mapMode', 'shops');
      go(`#/shop/${shop.id}`);
    } catch (e) {
      console.error(e); saveBtn.disabled = false; saveBtn.textContent = editId ? 'Save Changes' : 'Save Shop';
      showErr('Could not save. Your entries are still here, so try again.');
    }
  }

  view.replaceChildren(
    h('div', { class: 'topbar' }, h('h1', { style: 'margin:0' }, editId ? 'Edit Shop' : 'Add a Shop'),
      h('button', { class: 'back', type: 'button', onClick: () => { if (!dirty || confirm('Discard your changes?')) go(editId ? `#/shop/${editId}` : '#/shops'); } }, 'Cancel')),
    restored ? h('div', { class: 'note' }, 'Draft restored. ', h('button', { type: 'button', class: 'linkbtn', onClick: async () => { await delMeta('shopDraft'); sessionStorage.setItem('quietRestoreShop', '1'); await shopFormView(); sessionStorage.removeItem('quietRestoreShop'); } }, 'Start Over')) : null,
    errBox,
    identity,
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Rating'), starPicker(d.rating, (n) => { d.rating = n; touch(); })),
    h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Date of the Visit'), dateBox),
    h('div', { class: 'f' }, orderBox),
    h('label', { class: 'f' }, h('span', {}, 'Notes'), h('textarea', { rows: 3, value: d.notes || '', onInput: (e) => { d.notes = e.target.value; touch(); } })),
    picker,
    h('div', { class: 'savebar withundo' }, undo, saveBtn));
}

async function shopDetailView(id) {
  renderTabs('shops');
  const s = await getShop(id);
  if (!s) return go('#/shops');
  const order = s.order === 'Other' ? (s.orderOther || 'Other') : s.order;
  const row = (k, v, cls) => (v ? [h('dt', {}, k), h('dd', cls ? { class: cls } : {}, v)] : []);
  view.replaceChildren(
    h('div', { class: 'topbar' }, h('button', { class: 'back', type: 'button', onClick: () => go('#/shops') }, '‹ Shops'), h('a', { class: 'linkbtn', href: `#/shop-edit/${s.id}`, style: 'display:inline-flex;align-items:center' }, 'Edit')),
    s.photo ? h('img', { class: 'detail-photo', src: urlFor(s.photo), alt: `Photo of ${shopTitle(s)}` }) : shopArt(s, { wide: true }),
    h('div', { class: 'entry-head' },
      h('span', { class: 'kicker' }, s.date?.value ? `Visited ${fmtDate(s.date)}` : 'Visit date unknown'),
      h('h1', { 'data-raw': 'true' }, shopTitle(s), sampleTag(s)),
      shopPlace(s) ? h('span', { class: 'from' }, placeText(`in ${shopPlace(s)}`)) : null,
      s.rating ? h('div', { class: 'verdict' }, stars(s.rating)) : null),
    s.check ? h('div', { class: 'note', style: 'margin:12px 0' }, h('b', {}, 'To check: '), s.check, ' ', h('button', { type: 'button', class: 'linkbtn', onClick: async () => { const old = s.check; delete s.check; await putShop(s); toast('Note cleared', async () => { s.check = old; await putShop(s); shopDetailView(id); }); shopDetailView(id); } }, 'Clear Note')) : null,
    h('dl', { class: 'ledger' },
      row('Ordered', order), row('Address', s.address), row('Notes', s.notes || 'No notes yet.', 'prose')),
    h('button', { class: 'danger block', style: 'margin-top:24px', onClick: async () => { if (confirm('Delete this shop?')) { await deleteShop(s.id); toast('Shop deleted', async () => { await putShop(s); go(`#/shop/${s.id}`); }); go('#/shops'); } } }, 'Delete Shop'));
}

/** Shops mode of the Map tab. */
async function shopsMapView(seg) {
  const shops = await getAllShops();
  const features = await loadGeo();
  const current = SHOP_VIEWS.find((v) => v.id === sessionStorage.getItem('shopView')) || SHOP_VIEWS[0];
  const chips = h('div', { class: 'chips zoomchips', role: 'tablist', 'aria-label': 'Zoom to a region' },
    SHOP_VIEWS.map((v) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(v.id === current.id), class: 'chip' + (v.id === current.id ? ' on' : ''), onClick: () => { sessionStorage.setItem('shopView', v.id); mapView(); } }, v.chip)));
  const holder = h('div', { class: 'mapframe' });
  const mapWidth = () => Math.max(300, Math.min(760, Math.round(view.clientWidth - 36)));
  const mapHeight = () => Math.min(600, Math.max(320, window.innerHeight - 130));
  let clusters = [];
  const draw = () => { const r = renderShopsMap(current, features, shops, mapWidth(), mapHeight()); holder.innerHTML = r.svg; clusters = r.clusters; };
  draw();
  let lastW = mapWidth();
  mapResize = () => { if (location.hash.startsWith('#/map') && sessionStorage.getItem('mapMode') === 'shops' && Math.abs(mapWidth() - lastW) > 24) { lastW = mapWidth(); draw(); } };
  const open = (el) => { const i = el.closest?.('[data-pin]')?.dataset.pin; if (i != null && clusters[+i]) showPins(clusters[+i].shops); };
  holder.addEventListener('click', (e) => open(e.target));
  holder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e.target); } });

  function showPins(list) {
    const close = () => closeSheet(scrim, sheet);
    const scrim = h('div', { class: 'sheet-scrim', onClick: close });
    const first = list[0];
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Shops' },
      h('div', { class: 'row space' }, h('h2', { style: 'margin:0;font-size:24px;text-transform:none;letter-spacing:0;color:var(--ink)', 'data-raw': 'true' }, list.length === 1 ? shopTitle(first) : `${list.length} Shops`), closeX(close)),
      h('div', { style: 'height:8px' }),
      list.map((s) => h('a', { class: 'bagrow', href: `#/shop/${s.id}`, onClick: close },
        s.photo ? h('img', { src: urlFor(s.photo), alt: '' }) : shopArt(s),
        h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, shopTitle(s), sampleTag(s)), h('div', { class: 'muted', style: 'font-size:14px' }, placeText(shopPlace(s))), stars(s.rating)))));
    openSheet(scrim, sheet, close);
  }

  const places = shops.map((s) => s.country).filter(Boolean);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  view.replaceChildren(h('h1', { 'data-raw': 'true', class: 'maphead' }, shops.length ? [`${plural(shops.length, 'Shop')}`, places.length ? ` in ${countriesText(places)}` : ''] : 'No Shops Yet'), seg, chips,
    h('section', { class: 'mapcard' },
      holder,
      h('div', { class: 'credit' }, OSM_ATTRIBUTION)),
    h('a', { class: 'btn primary block', href: '#/shop-add', style: 'margin-top:16px' }, 'Add a Shop'),
    shops.length ? null : h('p', { class: 'muted hint' }, 'Add a shop, or load sample shops in Settings.'));
}

/* ---------- advent calendars ---------- */
const getCals = async () => (await getMeta('calendars')) || [];
const putCals = (c) => putMeta('calendars', c);
const THEME_VARS = ['--bg', '--surface', '--line', '--accent', '--accent-ink', '--control-edge'];
function themeAdvent(cal) {
  const b = document.body.style, { bg, accent } = cal.colors;
  b.setProperty('--bg', bg); b.setProperty('--surface', `color-mix(in srgb, ${bg} 82%, #fff)`); b.setProperty('--line', `color-mix(in srgb, ${bg} 66%, #fff)`);
  b.setProperty('--accent', accent); b.setProperty('--accent-ink', bg); b.setProperty('--control-edge', `color-mix(in srgb, ${accent} 55%, ${bg})`);
  document.documentElement.style.background = bg;
}
const clearAdventTheme = () => { THEME_VARS.forEach((v) => document.body.style.removeProperty(v)); document.documentElement.style.background = ''; };
const adventBagsOff = () => localStorage.getItem('adventInStats') === '0';
const statBags = (all) => (adventBagsOff() ? all.filter((b) => !b.advent) : all);

async function adventListView() {
  renderTabs('home');
  const cals = (await getCals()).sort((a, b) => b.year - a.year);
  const all = await getAllBags();
  view.replaceChildren(
    h('div', { class: 'topbar' }, h('h1', { style: 'margin:0' }, 'Advent Calendars'), h('a', { class: 'btn', href: '#/', style: 'min-height:44px' }, 'Home')),
    cals.length ? cals.map((c) => {
      const mine = all.filter((b) => b.advent?.cal === c.id), avg = average(mine);
      return h('a', { class: 'card advcard', href: `#/advent/${c.id}`, style: `border-left:8px solid ${c.colors.accent};background:${c.colors.bg}` },
        h('div', { style: 'font-weight:600;font-size:18px' }, c.name), h('div', { class: 'muted' }, `${c.year} · ${mine.length} of 24 logged${avg ? ` · average ${avg.toFixed(1)}` : ''}`));
    }) : h('p', { class: 'muted hint' }, 'No calendars yet.'),
    h('a', { class: 'btn primary block', href: '#/advent-new', style: 'margin-top:16px' }, 'Start a Calendar'));
}

async function adventFormView(editId, carry) {
  renderTabs('home');
  const cals = await getCals();
  const ex = editId ? cals.find((c) => c.id === editId) : null;
  if (editId && !ex) return go('#/advent');
  const year = new Date().getFullYear();
  const c = carry ? carry.c : ex ? structuredClone(ex) : { id: uid(), name: `Onyx Advent ${year}`, year, start: `${year}-12-01`, roaster: 'Onyx Coffee Lab', colors: { ...ONYX_2026 }, lineup: {} };
  const hist = formHistory(() => ({ c: structuredClone(c) }), (a, b) => JSON.stringify(a.c) === JSON.stringify(b.c), carry?.stack);
  const undo = undoButton(hist, (s) => adventFormView(editId, { c: structuredClone(s.c), stack: hist.stack }));
  const err = h('div', { class: 'form-err', hidden: true });
  const lineupIn = h('textarea', { rows: 8, placeholder: 'Day 1, Ethiopia, Guji, Natural\nDay 2, Colombia, Washed', 'aria-label': 'Lineup' });
  const swatch = (key, label) => h('label', { class: 'f' }, h('span', {}, label), h('input', { type: 'color', value: c.colors[key], onInput: (e) => { c.colors[key] = e.target.value; themeAdvent(c); hist.note(); } }));
  themeAdvent(c);
  view.replaceChildren(
    h('div', { class: 'topbar' }, h('h1', { style: 'margin:0' }, ex ? 'Edit Calendar' : 'Start a Calendar'), h('a', { class: 'back', href: ex ? `#/advent/${c.id}` : '#/advent' }, 'Cancel')),
    err,
    h('label', { class: 'f' }, h('span', {}, 'Name'), h('input', { value: c.name, autocapitalize: 'words', onInput: (e) => { c.name = e.target.value; hist.note(); } })),
    h('label', { class: 'f' }, h('span', {}, 'Year'), h('input', { type: 'number', inputMode: 'numeric', value: c.year, onInput: (e) => { c.year = +e.target.value || c.year; hist.note(); } })),
    h('label', { class: 'f' }, h('span', {}, 'Start Date (Day 1)'), h('input', { type: 'date', value: c.start, onInput: (e) => { if (e.target.value) c.start = e.target.value; hist.note(); } })),
    h('label', { class: 'f' }, h('span', {}, 'Roaster'), h('input', { value: c.roaster, autocapitalize: 'words', onInput: (e) => { c.roaster = e.target.value; hist.note(); } })),
    h('div', { class: 'row', style: 'gap:16px' }, swatch('bg', 'Box Color'), swatch('accent', 'Accent Color')),
    h('button', { type: 'button', class: 'linkbtn', onClick: () => { c.colors = { ...ONYX_2026 }; themeAdvent(c); hist.flush(); hist.note(); hist.flush(); adventFormView(editId, { c, stack: hist.stack }); } }, 'Use the 2026 Onyx Colors'),
    ex ? null : h('div', { class: 'f' }, h('span', { class: 'lbl' }, 'Paste the Lineup (optional)'), lineupIn, h('p', { class: 'muted hint' }, 'One coffee per line. Start a line with the day number, then add the origin and process.')),
    h('div', { class: 'savebar withundo' }, undo, h('button', { class: 'primary block', type: 'button', onClick: async () => {
      if (!c.name.trim()) { err.hidden = false; err.textContent = 'Give the calendar a name.'; return; }
      c.name = c.name.trim();
      if (!ex && lineupIn.value.trim()) c.lineup = parseLineup(lineupIn.value);
      await putCals([...cals.filter((x) => x.id !== c.id), c]);
      go(`#/advent/${c.id}`);
    } }, ex ? 'Save Changes' : 'Start Calendar')));
}

async function adventView(id) {
  renderTabs('home');
  const cals = await getCals();
  const cal = cals.find((c) => c.id === id);
  if (!cal) return go('#/advent');
  themeAdvent(cal);
  const mine = (await getAllBags()).filter((b) => b.advent?.cal === id);
  const byDay = new Map(mine.map((b) => [b.advent.day, b]));
  const todayStr = localToday(), slot = todaySlot(cal, todayStr), avg = average(mine);
  const cells = [];
  for (let n = 1; n <= 24; n++) {
    const b = byDay.get(n), date = dayDate(cal, n), past = date < todayStr, plan = cal.lineup?.[n];
    const r = b ? b.rating || 0 : 0;
    const dot = b ? h('i', { class: 'advdot', style: `width:${12 + r * 4}px;height:${12 + r * 4}px;opacity:${0.4 + r * 0.12}` }) : null;
    const cap = b ? (b.name || (b.origins || []).map(originLabel).join(', ') || b.roaster || '') : past ? 'Not logged yet' : plan ? (plan.name || (plan.origins || []).map(originLabel).join(', ')) : '';
    cells.push(h('a', { class: 'advday' + (n === slot ? ' today' : '') + (b ? ' done' : '') + (!b && !past && n !== slot ? ' future' : ''), href: b ? `#/bag/${b.id}` : `#/advent-log/${cal.id}/${n}`, 'aria-label': `Day ${n}${b ? ', logged' : ''}` },
      h('b', {}, String(n)), dot || h('i', { class: 'advdot empty' }), h('span', {}, cap)));
  }
  const lineupSheet = () => {
    const close = () => closeSheet(scrim, sheet);
    const ta = h('textarea', { rows: 9, 'aria-label': 'Lineup', placeholder: 'Day 1, Ethiopia, Guji, Natural' });
    const scrim = h('div', { class: 'sheet-scrim', onClick: close });
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Paste the Lineup' },
      h('div', { class: 'row space' }, h('h2', { style: 'margin:0;font-size:22px' }, 'Paste the Lineup'), closeX(close)),
      h('p', { class: 'muted hint' }, 'One coffee per line. Start with the day number, then origin and process. It fills in each day. You add photos and ratings.'), ta,
      h('button', { class: 'primary block', type: 'button', style: 'margin-top:12px', onClick: async () => {
        const parsed = parseLineup(ta.value), n = Object.keys(parsed).length;
        if (!n) { toast('Nothing found to import'); return; }
        cal.lineup = { ...(cal.lineup || {}), ...parsed };
        await putCals([...cals.filter((x) => x.id !== cal.id), cal]); close(); toast(`Filled in ${n} day${n === 1 ? '' : 's'}`); adventView(id);
      } }, 'Fill In the Days'));
    openSheet(scrim, sheet, close);
  };
  view.replaceChildren(
    h('div', { class: 'topbar' }, h('a', { class: 'back', href: '#/advent' }, '‹ All Calendars'), h('a', { class: 'btn', href: `#/advent-edit/${cal.id}`, style: 'min-height:44px' }, 'Edit')),
    h('h1', { style: 'margin-bottom:2px' }, cal.name),
    h('p', { class: 'hero-sub', style: 'margin:0 0 14px' }, `${cal.year} · ${mine.length} of 24 logged`),
    avg ? h('div', { class: 'advavg' }, h('span', { class: 'hero-n', style: 'font-size:48px' }, avg.toFixed(1)), h('span', { class: 'muted' }, ' average rating')) : null,
    slot && !byDay.get(slot) ? h('a', { class: 'btn primary block', href: `#/advent-log/${cal.id}/${slot}`, style: 'margin:12px 0' }, `Log Day ${slot}`) : null,
    h('div', { class: 'advgrid' }, cells),
    h('button', { class: 'block', type: 'button', style: 'margin-top:16px', onClick: lineupSheet }, 'Paste the Lineup'),
    h('button', { class: 'danger block', type: 'button', style: 'margin-top:12px', onClick: async () => { if (confirm('Delete this calendar? The bags you logged stay in your collection.')) { await putCals(cals.filter((x) => x.id !== cal.id)); toast('Calendar deleted', async () => { await putCals(cals); go(`#/advent/${cal.id}`); }); go('#/advent'); } } }, 'Delete Calendar'));
  view.querySelector('.advday.today')?.scrollIntoView?.({ block: 'center' });
}

async function settingsView() {
  renderTabs('settings');
  const bags = await getAllBags();
  const sampleCount = bags.filter((b) => b.sample).length;
  const shopSamples = (await getAllShops()).filter((x) => x.sample).length;
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onChange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const r = await importBackup(f);
      const n = r.added + r.shopsAdded;
      toast(n ? `Added ${n} item${n === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped} already here` : ''}` : `Nothing new. ${r.skipped} already here`);
      settingsView();
    } catch (err) { toast(err.message || 'Could not read that file'); }
  } });
  view.replaceChildren(
    h('h1', {}, 'Settings'),
    h('h2', {}, 'Backup'),
    h('div', { class: 'card' },
      h('p', { class: 'hint', style: 'margin-top:0' }, `${bags.length} bag${bags.length === 1 ? '' : 's'} on this phone. A backup is one file with all bags, shops and photos. Save it to iCloud Drive or Files from the share sheet.`),
      h('button', { class: 'primary block', onClick: async () => { const r = await exportBackup(); if (r !== 'cancelled') toast('Backup ready'); } }, 'Export Backup'),
      h('button', { class: 'block', style: 'margin-top:12px', onClick: () => fileIn.click() }, 'Import Backup'), fileIn),
    h('h2', {}, 'Advent'),
    h('div', { class: 'card' },
      h('a', { class: 'btn block', href: '#/advent' }, 'Advent Calendars'),
      h('label', { class: 'tgl-row', style: 'margin-top:12px' }, h('span', {}, 'Include Advent Bags in Stats and Map'), h('input', { type: 'checkbox', role: 'switch', class: 'tgl', checked: !adventBagsOff(), onChange: (e) => localStorage.setItem('adventInStats', e.target.checked ? '1' : '0') }))),
    h('h2', {}, 'Sample data (for testing)'),
    h('div', { class: 'card' },
      h('p', { class: 'hint', style: 'margin-top:0' }, 'Sample bags are labelled “sample” and are kept separate from your real entries. Removing them never touches real bags.'),
      h('button', { class: 'block', onClick: async () => { const n = await addSamples(); toast(`Added ${n} sample bags`); settingsView(); } }, 'Add Sample Bags'),
      h('button', { class: 'danger block', style: 'margin-top:12px', disabled: !sampleCount, onClick: async () => { const gone = bags.filter((x) => x.sample); const n = await deleteSampleBags(); toast(`Removed ${n} sample bags`, async () => { for (const x of gone) await putBag(x); settingsView(); }); settingsView(); } }, `Remove Sample Bags${sampleCount ? ` (${sampleCount})` : ''}`),
      h('button', { class: 'block', style: 'margin-top:12px', onClick: async () => { const n = await addSampleShops(); toast(`Added ${n} sample shops`); settingsView(); } }, 'Add Sample Shops'),
      h('button', { class: 'danger block', style: 'margin-top:12px', disabled: !shopSamples, onClick: async () => { const gone = (await getAllShops()).filter((x) => x.sample); const n = await deleteSampleShops(); toast(`Removed ${n} sample shops`, async () => { for (const x of gone) await putShop(x); settingsView(); }); settingsView(); } }, `Remove Sample Shops${shopSamples ? ` (${shopSamples})` : ''}`)),
    h('h2', {}, 'About'),
    h('div', { class: 'card' }, h('p', { class: 'about', style: 'margin:0' }, `Mugg Coffee Atlas, version 0.2. Everything stays on this phone unless you save a backup. ${CREDIT}; shop search by OpenStreetMap.`),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Region elevations, varieties and harvests are typical figures gathered from importer, roaster and coffee board guides. “About” marks an altitude with no published figure for that exact region. Processing stations: roaster and importer pages, and ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, OSM_ATTRIBUTION), '.'),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Months when coffee arrives in the US are typical ones from ', cite('https://www.cafeimports.com/europe/harvest', 'Cafe Imports'), ' and ', cite('https://library.sweetmarias.com/', 'Sweet Maria’s'), '. They are left out where no source gives them.'),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Pins stand at the farm, station, town or region a bag names, as roasters, importers and Cup of Excellence describe it. Farms are placed at their nearest town or district. Town positions ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap contributors'), '.'),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Growing areas on the Map: ', h('a', { href: SPAM.source, target: '_blank', rel: 'noopener' }, SPAM.citation), ', used under ', h('a', { href: SPAM.license, target: '_blank', rel: 'noopener' }, 'CC BY 4.0'), '. Arabica and robusta were combined, places too high or too low for coffee were taken out, and the areas holding about 80% of each country’s remaining coffee were kept and simplified. That leaves none for a few places, such as Hawaii, Panama, Bolivia and Cuba, so those are colored whole.'),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Mountains and elevations: ', h('a', { href: ELEV.source, target: '_blank', rel: 'noopener' }, ELEV.citation), '. Not for navigation. Peak names and elevations: Wikidata. Photos on region pages are credited under each one; some are cropped and all are made smaller.'),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Region climate and soil: temperatures from ', cite('https://doi.org/10.16904/envidat.228', 'CHELSA V2.1'), ', rain season from CHELSA and ', cite('https://power.larc.nasa.gov/', 'NASA POWER'), ', soil types from ', cite('https://soilgrids.org/', 'SoilGrids 2.0 by ISRIC'), ', used under ', cite(SPAM.license, 'CC BY 4.0'), ', volcanoes from Wikidata. Each figure is sampled at several points at coffee-growing elevation and simplified. Tasting notes summarize importer, roaster, coffee board and reviewer guides. Any one bag can differ.'),
      h('p', { class: 'about', style: 'margin:10px 0 0' }, 'Typefaces: Petrona and Figtree, both under the SIL Open Font License.')));
}

/* ---------- router ---------- */
let lastHash = '', cameBy = '', slide = '';
const spots = new Map(); // how far down each page was, so going back returns to the same place
history.scrollRestoration = 'manual'; // the browser would move the page before the new one is drawn
/** Draws the page for the address. The bags of a country slide over its page, and slide away with its Back button; a swipe back already moves the page itself. */
async function route() {
  const how = slide; slide = '';
  if (!how || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return drawPage();
  document.documentElement.dataset.slide = how;
  const t = document.startViewTransition(drawPage);
  t.ready.catch(() => {}); // the phone may skip the slide, for example when the screen is off; the page is drawn all the same
  t.finished.catch(() => {}).finally(() => { delete document.documentElement.dataset.slide; });
}
async function drawPage() {
  const [, path = '', arg, arg2] = location.hash.split('/'), cameFrom = lastHash;
  spots.set(cameFrom, scrollY); cameBy = cameFrom;
  lastHash = location.hash;
  const returning = path === 'map' && arg && (cameFrom.startsWith(`${lastHash}/`) || (arg2 === 'bags' && cameFrom.startsWith('#/bag/'))) ? spots.get(lastHash) || 0 : 0;
  clearAdventTheme();
  window.scrollTo(0, 0);
  document.body.classList.remove('sticky-save');
  try {
    if (path === '' ) await homeView();
    else if (path === 'bags') await bagsView();
    else if (path === 'shops') await shopsView();
    else if (path === 'add') await formView();
    else if (path === 'edit') await formView(arg);
    else if (path === 'bag') await detailView(arg);
    else if (path === 'map' && arg) await countryMapView(arg, arg2);
    else if (path === 'map') { if (!cameFrom.startsWith('#/map/')) resetMapViews(); await mapView(); } // opening the Map starts on the first region; coming back from a country keeps the one he was on
    else if (path === 'place') await placeView(arg);
    else if (path === 'shop-add') await shopFormView();
    else if (path === 'shop-edit') await shopFormView(arg);
    else if (path === 'shop') await shopDetailView(arg);
    else if (path === 'advent') await (arg ? adventView(arg) : adventListView());
    else if (path === 'advent-new') await adventFormView();
    else if (path === 'advent-edit') await adventFormView(arg);
    else if (path === 'advent-log') await formView(null, { cal: arg, day: +arg2 });
    else if (path === 'settings') await settingsView();
    else go('#/');
  } catch (e) { console.error(e); view.replaceChildren(h('div', { class: 'empty' }, 'Something went wrong: ' + e.message)); }
  if (returning) window.scrollTo(0, returning);
}
window.addEventListener('hashchange', route);
onSchemeChange(() => { applyScheme(); if (!document.querySelector('.sheet') && !document.body.classList.contains('sticky-save')) route(); }); // forms keep their typing; they pick up the new colors on the next screen
if (!location.hash && (await getAllBags().catch(() => [])).length) history.replaceState(null, '', '#/map'); // the app opens on the Map once there is a bag to pin
route();
navigator.storage?.persist?.();
