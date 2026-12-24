import { D, CAT, LV, TG, SRC } from './data.js';
import { itemDose, estimate, doseLabel } from './dose.js';
import { panelsHTML, panelCols, strokes, strokeCount, mountDiagrams, unmountDiagrams, restart, illHTML, previewHTML } from './diagram.js';
import { store, save, byId, toggleFav, planMinutes, newPlan, getPlan, deletePlan, generate, logSession, fits, people, who, addPerson, removePerson, addResult, removeResult, results, passed, stepsOf, toggleStep, planCode, readPlanCode } from './store.js';
import * as S from './session.js';
import * as V from './voice.js';

const $ = id => document.getElementById(id);
const view = $('view');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lvl = l => `<span class="lvl" aria-hidden="true">${[1, 2, 3].map(k => `<i class="${k <= ' EFL'.indexOf(l) ? 'f' : ''}"></i>`).join('')}</span>${LV[l]}`;
const nU = n => `${n} ${n === 1 ? 'Übung' : 'Übungen'}`;
const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ICON = {
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  starO: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 14l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 10l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11"/></svg>',
  off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
};
const legend = `<div class="lg"><span><span class="dt da"></span>Du</span><span><span class="dt db"></span>Partner</span><span><span class="dash"></span>frei / zufällig</span><span class="lgme">Figur = wo du stehst</span><button class="again" type="button">Nochmal</button></div>`;
const diagram = d => (d.ill ? `<div class="ill">${illHTML(d)}</div>` : `<div class="panels" data-anim data-id="${d.id}" style="--c:${panelCols(d)}">${panelsHTML(d)}</div>${legend}`);
// Karten mit Fortschritt: tragen data-card, damit sie nach einer Eingabe einzeln neu gezeichnet werden
const forWho = () => (store.people.length ? `<button class="whob" type="button" data-who>${esc(who().name)}</button>` : '');
const levelsCard = d => {
  if (!d.lv) return '';
  const on = stepsOf(d.id);
  return `<div class="card" data-card="levels" data-id="${d.id}"><div class="cardhead"><h3>Stufen</h3>${forWho()}</div><p class="note">Von leicht nach schwer. Tippe eine Stufe an, wenn sie sicher klappt. <b>${on.length} von ${d.lv.length}</b></p><ol class="lvls">${d.lv.map((x, i) => `<li><button class="stp" type="button" data-step="${i}" aria-pressed="${on.includes(i)}"><span class="sn">${on.includes(i) ? '✓' : i + 1}</span><span>${esc(x)}</span></button></li>`).join('')}</ol></div>`;
};
const resText = (d, v) => (d.g === 1 ? (v ? 'geschafft' : 'noch nicht') : `${v}${d.g[2] === '%' ? ' %' : (d.g[1] ? ` von ${d.g[1]}` : '') + ' ' + d.g[2]}`);
const day = at => new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const bestOf = rs => Math.max(...rs.map(r => r.v));
const goalCard = d => {
  if (!d.g) return '';
  const rs = results(d.id);
  return `<div class="card goal" data-card="goal" data-id="${d.id}"><div class="cardhead"><h3>Geschafft, wenn …</h3>${forWho()}</div><p style="margin:0 0 4px">${esc(d.test)}</p><p class="note" style="margin:0">${d.tq ? 'Prüfkriterium aus der Quelle' : 'Vorschlag'}</p>
    ${rs.length ? `<div class="best"><span>${passed(d, bestOf(rs)) ? '<b class="ok">✓ Geschafft</b>' : 'Bestwert'}</span><b>${esc(resText(d, bestOf(rs)))}</b></div><p class="note" style="margin:0">Zuletzt ${esc(resText(d, rs[0].v))} · ${day(rs[0].at)}</p>` : ''}
    <div class="btns" style="margin:12px 0 0"><button class="btn ghost" type="button" data-res="${d.id}">Ergebnis eintragen</button>${rs.length ? `<button class="btn ghost" type="button" data-reslist="${d.id}">Alle ansehen (${rs.length})</button>` : ''}</div></div>`;
};

// ---------- kleine Helfer ----------
function toast(msg) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 1800);
}

let sheetHandler = null;
const opt = (attr, label, extra = '') => `<button class="opt" type="button" ${attr}>${label}${extra}</button>`;
function openSheet(title, html, onClick) {
  $('sheet-title').textContent = title;
  $('sheet-body').innerHTML = html;
  sheetHandler = onClick;
  $('sheet').hidden = false;
  document.documentElement.classList.add('locked');
  $('sheet').firstElementChild.scrollTop = 0;
  $('sheet').firstElementChild.focus({ preventScroll: true });
}
function closeSheet() { $('sheet').hidden = true; sheetHandler = null; document.documentElement.classList.remove('locked'); }
$('sheet').addEventListener('click', e => {
  if (e.target === $('sheet')) return closeSheet();
  if (sheetHandler) sheetHandler(e);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

view.addEventListener('click', e => {
  const a = e.target.closest('.again');
  if (a) { const p = a.closest('.lg').previousElementSibling; if (p) restart(p); }
});

// ---------- Fortschritt: Ergebnisse, Stufen, Personen ----------
function refreshCards() {
  view.querySelectorAll('[data-card]').forEach(el => {
    const d = byId(el.dataset.id);
    el.outerHTML = el.dataset.card === 'goal' ? goalCard(d) : levelsCard(d);
  });
  if (location.hash === '#fortschritt') progressView();
}

view.addEventListener('click', e => {
  const b = e.target.closest('[data-res],[data-reslist],[data-step],[data-who]'); if (!b) return;
  if (b.dataset.res) return resultSheet(byId(b.dataset.res));
  if (b.dataset.reslist) return resultListSheet(byId(b.dataset.reslist));
  if (b.dataset.step) {
    const i = +b.dataset.step;
    toggleStep(b.closest('[data-card]').dataset.id, i);
    const id = b.closest('[data-card]').dataset.id;
    refreshCards();
    view.querySelector(`[data-card="levels"][data-id="${id}"] [data-step="${i}"]`)?.focus({ preventScroll: true });
    return;
  }
  whoSheet();
});

function whoSheet(then) {
  openSheet('Wer übt?', people().map(p => opt(`data-p="${p.id}"`, `<span>${esc(p.name)}</span>`, p.id === who().id ? '<span class="tick">✓</span>' : '')).join('') + opt('data-p="+" style="color:var(--a)"', 'Person hinzufügen'), e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    if (b.dataset.p === '+') return personSheet(then);
    store.who = b.dataset.p; save(); closeSheet(); refreshCards(); if (then) then();
  });
}

function personSheet(then) {
  openSheet('Person hinzufügen', `<p class="note">Ein Spitzname reicht. Er bleibt nur auf diesem Gerät.</p><input class="search" id="pname" maxlength="24" autocomplete="off" placeholder="Spitzname" aria-label="Spitzname" enterkeyhint="done"><button class="btn mint wide" type="button" data-ok>Hinzufügen</button>`, e => { if (e.target.closest('[data-ok]')) ok(); });
  const ok = () => {
    const n = $('pname').value.trim();
    if (!n) return $('pname').focus();
    if (people().some(p => p.name.toLowerCase() === n.toLowerCase())) return toast('Diesen Namen gibt es schon');
    addPerson(n); closeSheet(); refreshCards(); if (then) then();
  };
  $('pname').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  $('pname').focus();
}

// Ergebnis eintragen. Gibt es mehrere Personen, bleibt das Blatt offen, bis alle dran waren.
function resultSheet(d) {
  const saved = new Set();
  const draw = () => {
    const many = store.people.length > 0, g = d.g;
    const input = g === 1
      ? `<div class="btns"><button class="btn mint" type="button" data-v="1">Geschafft</button><button class="btn ghost" type="button" data-v="0">Noch nicht</button></div>`
      : g[1] && g[1] <= 10
        ? `<div class="nums">${Array.from({ length: g[1] + 1 }, (_, i) => `<button type="button" data-v="${i}" class="${i >= g[0] ? 'hit' : ''}">${i}</button>`).join('')}</div>`
        : `<div class="numrow"><input class="search" id="rv" type="text" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="z. B. ${g[0]}" aria-label="${esc(g[2])}" enterkeyhint="done"><span>${esc(g[2])}</span></div><button class="btn mint wide" type="button" data-ok>Speichern</button>`;
    openSheet(d.n, `<p class="note">${esc(d.test)}</p>${many ? `<div class="wrapchips" style="margin-bottom:14px">${people().map(p => `<button class="chip" type="button" data-p="${p.id}" aria-pressed="${p.id === who().id}">${saved.has(p.id) ? '✓ ' : ''}${esc(p.name)}</button>`).join('')}</div>` : ''}${input}<button class="btn ghost wide" type="button" data-close style="margin-top:12px">${saved.size ? 'Fertig' : 'Jetzt nicht'}</button>`, click);
    const rv = $('rv');
    if (rv) rv.addEventListener('keydown', e => { if (e.key === 'Enter') typed(); });
  };
  const put = v => {
    const best = results(d.id), was = best.length ? bestOf(best) : null;
    addResult(d.id, v); saved.add(who().id);
    toast(passed(d, v) && (was === null || !passed(d, was)) ? 'Ziel geschafft!' : was !== null && v > was ? 'Neuer Bestwert!' : 'Gespeichert');
    const next = people().slice(people().findIndex(p => p.id === who().id) + 1).find(p => !saved.has(p.id));
    if (store.people.length && next) { store.who = next.id; save(); refreshCards(); return draw(); }
    closeSheet(); refreshCards();
  };
  const typed = () => {
    const s = $('rv').value.trim(), v = +s;
    if (!/^\d+$/.test(s) || (d.g[1] && v > d.g[1])) return toast(d.g[1] ? `Bitte eine Zahl von 0 bis ${d.g[1]}` : 'Bitte eine Zahl eingeben');
    put(v);
  };
  const click = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v !== undefined) put(+b.dataset.v);
    else if (b.dataset.p) { store.who = b.dataset.p; save(); refreshCards(); draw(); }
    else if ('ok' in b.dataset) typed();
    else if ('close' in b.dataset) closeSheet();
  };
  draw();
}

function resultListSheet(d) {
  const rs = results(d.id);
  if (!rs.length) return closeSheet();
  openSheet(`${d.n}${store.people.length ? ' · ' + who().name : ''}`, `<ul class="reslist">${rs.slice(0, 50).map(r => `<li><span><b>${esc(resText(d, r.v))}</b><span class="note">${day(r.at)}</span></span><button class="icon" type="button" data-del="${r.id}" aria-label="Eintrag löschen">${ICON.x}</button></li>`).join('')}</ul>`, e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    removeResult(b.dataset.del); refreshCards(); resultListSheet(d);
  });
}

function progressView() {
  const me = who();
  const seen = [...new Set(store.res.filter(r => r.p === me.id).map(r => r.d))].map(byId).filter(d => d && d.g);
  const steps = Object.entries(store.steps[me.id] || {}).map(([id, s]) => [byId(id), s.length]).filter(([d]) => d && d.lv);
  const bar = f => `<span class="mini"><i style="width:${Math.round(Math.min(1, f) * 100)}%"></i></span>`;
  const row = (d, text, sub, f) => `<a class="prow" href="#uebung/${d.id}"><span><b>${esc(d.n)}</b><span class="note">${esc(sub)}</span>${bar(f)}</span><b class="pv">${text}</b></a>`;
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const week = store.history.filter(h => h.at >= monday.getTime());
  const hist = store.history.slice(0, 20).map(h => `<li><span><span class="hn">${esc(h.name)}</span><span class="note">${new Date(h.at).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</span></span><b>${h.mins} min</b></li>`).join('');
  view.innerHTML = `
    <div class="top"><h1>Fortschritt</h1>${me.id === 'ich' ? '' : '<button class="link" id="delp" type="button">Person löschen</button>'}</div>
    <div class="wrapchips" id="ppl">${people().map(p => `<button class="chip" type="button" data-p="${p.id}" aria-pressed="${p.id === me.id}">${esc(p.name)}</button>`).join('')}<button class="chip add" type="button" data-p="+">+ Person</button></div>
    <h2>Ziele</h2>
    ${seen.length ? `<div class="card plist">${seen.map(d => { const rs = results(d.id), b = bestOf(rs); return row(d, passed(d, b) ? '✓' : '', `Bestwert: ${resText(d, b)}`, d.g === 1 ? b : b / d.g[0]); }).join('')}</div>` : '<div class="empty">Noch keine Ergebnisse. Bei Übungen mit gelber Karte „Geschafft, wenn …“ kannst du dein Ergebnis eintragen.</div>'}
    ${steps.length ? `<h2>Stufen</h2><div class="card plist">${steps.map(([d, n]) => row(d, n === d.lv.length ? '✓' : '', `${n} von ${d.lv.length} Stufen`, n / d.lv.length)).join('')}</div>` : ''}
    <h2>Trainings</h2>
    <div class="card hist">${hist ? `<p class="week"><b>Diese Woche:</b> ${week.length} ${week.length === 1 ? 'Training' : 'Trainings'} · ${week.reduce((a, h) => a + h.mins, 0)} min</p><ul>${hist}</ul>` : '<p class="note" style="margin:0">Noch kein Training abgeschlossen.</p>'}</div>`;
  $('ppl').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    if (b.dataset.p === '+') return personSheet();
    store.who = b.dataset.p; save(); progressView();
  });
  const del = $('delp');
  if (del) del.addEventListener('click', () => openSheet(`„${me.name}“ löschen?`, `<p class="note">Alle Ergebnisse und Stufen dieser Person werden gelöscht.</p>${opt('data-c="yes" style="color:var(--b)"', 'Ja, löschen')}${opt('data-c="no"', 'Abbrechen')}`, e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    closeSheet();
    if (b.dataset.c === 'yes') { removePerson(me.id); progressView(); }
  }));
}

// ---------- Übungen: erst Kategorien, dann die Übungen darin ----------
const CAT_INFO = {
  ki: ['Ballgefühl, Koordination, Treffpunkt und erste Schläge – für Kinder und Neulinge', 'ki1'],
  vh: ['Konter, Topspin, Flip und Schuss mit der Vorhand', 'vh2'],
  rh: ['Konter, Topspin, Schupf, Flip und Block mit der Rückhand', 'rh2'],
  bw: ['Laufwege, Umlaufen und unregelmäßige Bälle', 'bw2'],
  sp: ['Unterschnitt lesen, Topspin gegen Schupf, Spin-Variation', 'sp1'],
  as: ['Zielzonen, kurz–kurz, dritter Ball und Rückschlag', 'as4'],
  kn: ['Schuss, Block und Schupf mit der Noppen-Rückhand', 'kn1'],
  sf: ['Punktspiele mit Vorgaben', 'sf1'],
};
const scrollMem = {};
const levelSpan = ds => { const ls = [...new Set(ds.map(d => d.l))].sort((x, y) => 'EFL'.indexOf(x) - 'EFL'.indexOf(y)); return ls.length > 1 ? `${LV[ls[0]]} bis ${LV[ls.at(-1)]}` : LV[ls[0]] || ''; };
const drillRows = rows => rows.map(d => `
  <a class="row" href="#uebung/${d.id}">
    ${previewHTML(d)}
    <div><h3>${esc(d.n)}</h3><div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span>${store.favs.includes(d.id) ? '<span style="color:var(--cone)">Favorit</span>' : ''}</div></div>
    <span class="min">${estimate(d)} min</span>
  </a>`).join('');
const keepScroll = key => { requestAnimationFrame(() => scrollTo(0, scrollMem[key] || 0)); return () => { scrollMem[key] = scrollY; }; };
let searchQ = '';

// Filter gilt in allen Listen, bis die App neu geöffnet wird
const flt = { lvl: '', mit: '' };
const MIT = { P: 'Partner', M: 'Balleimer', R: 'Roboter', S: 'Allein', G: 'Gruppe' };
const fit = d => fits(d, flt.lvl, flt.mit);
const sel = (id, label, all, opts, v) => `<select id="${id}" aria-label="${label}" class="${v ? 'on' : ''}"><option value="">${all}</option>${Object.entries(opts).map(([k, n]) => `<option value="${k}"${v === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
const filterRow = () => `<div class="flt">${sel('f-lvl', 'Niveau', 'Jedes Niveau', LV, flt.lvl)}${sel('f-mit', 'Trainieren mit', 'Mit allen', MIT, flt.mit)}</div>`;
function bindFilter(draw) {
  [['f-lvl', 'lvl'], ['f-mit', 'mit']].forEach(([id, k]) => $(id).addEventListener('change', e => {
    flt[k] = e.target.value; e.target.classList.toggle('on', !!flt[k]); draw();
  }));
}
const NONE = '<div class="empty">Keine passende Übung. Ändere oben den Filter.</div>';

const searchHits = q => D.filter(d => fit(d) && (d.n + ' ' + d.d + ' ' + CAT[d.c] + ' ' + d.s.map(x => x[1]).join(' ') + ' ' + [...d.t].map(t => TG[t]).join(' ')).toLowerCase().includes(q));
function catTiles(base) {
  const favs = D.filter(d => store.favs.includes(d.id) && fit(d));
  const tile = (key, name, info, count, levels, sample) => `
    <a class="tile${count ? '' : ' none'}" href="${base}${key}">
      <div><h2>${name}</h2><p>${info}</p><div class="meta"><b class="cnt">${nU(count)}</b>${levels ? `<span>${levels}</span>` : ''}</div></div>
      ${sample ? previewHTML(sample) : `<span class="tstar">${ICON.star}</span>`}
    </a>`;
  return `<div class="tiles">${(favs.length ? tile('fav', 'Favoriten', 'Deine markierten Übungen', favs.length, '', null) : '')
    + Object.entries(CAT).map(([k, v]) => { const ds = D.filter(d => d.c === k && fit(d)); return tile(k, v, CAT_INFO[k][0], ds.length, levelSpan(ds), byId(CAT_INFO[k][1])); }).join('')}</div>`;
}

function categoriesView() {
  view.innerHTML = `
    <div class="top"><h1>Übungen</h1><span class="note" id="total"></span></div>
    <input class="search" id="q" type="search" placeholder="Alle Übungen durchsuchen" aria-label="Alle Übungen durchsuchen" value="${esc(searchQ)}">
    ${filterRow()}
    <div id="cats"></div>`;
  const draw = () => {
    const q = searchQ.trim().toLowerCase();
    $('total').textContent = nU(D.filter(fit).length);
    if (q) {
      const rows = searchHits(q);
      $('cats').innerHTML = `<p class="note">${rows.length} Treffer</p><div class="list">${rows.length ? drillRows(rows) : '<div class="empty">Keine Übung gefunden.</div>'}</div>`;
      return;
    }
    $('cats').innerHTML = catTiles('#kategorie/');
  };
  draw();
  $('q').addEventListener('input', e => { searchQ = e.target.value; draw(); });
  bindFilter(draw);
  return keepScroll('cats');
}

function categoryView(key) {
  const isFav = key === 'fav';
  if (!isFav && !CAT[key]) { view.innerHTML = `<div class="top"><a class="back" href="#uebungen">Kategorien</a></div><div class="empty">Diese Kategorie gibt es nicht.</div>`; return; }
  const all = D.filter(d => (isFav ? store.favs.includes(d.id) : d.c === key));
  view.innerHTML = `
    <div class="top"><a class="back" href="#uebungen">Kategorien</a></div>
    <h1>${isFav ? 'Favoriten' : CAT[key]}</h1>
    <p class="note">${isFav ? 'Deine markierten Übungen' : CAT_INFO[key][0]} · <span id="cnt"></span></p>
    ${filterRow()}
    <div class="list" id="rows"></div>`;
  const draw = () => {
    const rows = all.filter(fit);
    $('cnt').textContent = rows.length === all.length ? nU(all.length) : `${rows.length} von ${nU(all.length)}`;
    $('rows').innerHTML = rows.length ? drillRows(rows) : all.length ? NONE : '<div class="empty">Noch keine Favoriten. Tippe in einer Übung auf den Stern.</div>';
  };
  draw(); bindFilter(draw);
  return keepScroll('cat-' + key);
}

const swapBtn = (it, attr) => `<button class="swapb" type="button" role="switch" ${attr} aria-checked="${it.swap !== false}"><i></i>Rollen tauschen</button>`;
function drillView(id) {
  const d = byId(id);
  if (!d) { view.innerHTML = `<div class="top"><a class="back" href="#uebungen">Kategorien</a></div><div class="empty">Diese Übung gibt es nicht.</div>`; return; }
  const fav = () => store.favs.includes(id);
  const it = { id };
  view.innerHTML = `
    <div class="top"><a class="back" href="#kategorie/${d.c}">${CAT[d.c]}</a><button class="icon star" id="fav" type="button" aria-label="Favorit" aria-pressed="${fav()}">${fav() ? ICON.star : ICON.starO}</button></div>
    <div class="titlerow"><h1>${esc(d.n)}</h1><span class="min" id="dmin">${estimate(d)} min</span></div>
    <div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span><span>${[...d.t].map(t => TG[t]).join(' · ')}</span></div>
    ${diagram(d)}
    <div class="card"><div class="note" style="margin:0">Ablauf im Training</div><div class="dose" id="ddose">${doseLabel(itemDose(d))}</div><p class="note" style="margin:4px 0 0">${doseLabel(itemDose(d)).startsWith(d.dose.replace(' Serien ×', ' ×').replace(/,? (dann|je Spieler).*$/, '')) ? '' : esc(d.dose) + ' · '}${d.q ? 'Laut Quelle' : 'Vorschlag'}</p>${d.swap ? swapBtn(it, 'id="swap"') : ''}</div>
    <div class="btns"><button class="btn mint" id="go" type="button">Jetzt üben</button><button class="btn ghost" id="add" type="button">Zu Plan hinzufügen</button></div>
    ${goalCard(d)}
    ${strokeCount(d) ? `<div class="card"><h3>Schlagfolge · ${strokeCount(d)} Schläge</h3><ol class="steps">${strokes(d).filter(s => !s.m).map(s => `<li><span class="n ${s.p}">${s.num}</span><span><b>${s.p === 'A' ? 'Du' : 'Partner'}:</b> ${esc(s.txt)}</span></li>`).join('')}</ol></div>` : ''}
    ${levelsCard(d)}
    <div class="card"><h3>So geht’s</h3><p style="margin:0 0 8px">${esc(d.d)}</p><p class="note">Tipp: ${esc(d.tip)}</p><p class="note" style="margin:0">Quelle: ${d.src.map(s => `<a href="${SRC[s][1]}" target="_blank" rel="noopener">${esc(SRC[s][0].split(':')[0])}</a>`).join(', ')}</p></div>`;
  $('fav').addEventListener('click', e => {
    toggleFav(id);
    e.currentTarget.setAttribute('aria-pressed', fav());
    e.currentTarget.innerHTML = fav() ? ICON.star : ICON.starO;
  });
  if (d.swap) $('swap').addEventListener('click', e => {
    if (it.swap === false) delete it.swap; else it.swap = false;
    e.currentTarget.setAttribute('aria-checked', it.swap !== false);
    $('ddose').textContent = doseLabel(itemDose(d, it)); $('dmin').textContent = estimate(d, it) + ' min';
  });
  $('go').addEventListener('click', () => startTraining({ name: d.n, items: [{ ...it }] }));
  $('add').addEventListener('click', () => {
    openSheet('Zu welchem Plan?', store.plans.map(p => `<button class="opt" type="button" data-p="${p.id}"><span>${esc(p.name)}</span><span class="note" style="margin:0">${nU(p.items.length)}</span></button>`).join('')
      + `<button class="opt" type="button" data-p="new" style="color:var(--a)">Neuer Plan mit dieser Übung</button>`, e => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      if (b.dataset.p === 'new') { const p = newPlan(d.n, [{ ...it }]); closeSheet(); location.hash = '#plan/' + p.id; return; }
      const p = getPlan(b.dataset.p); p.items.push({ ...it }); save(); closeSheet(); toast(`Zu „${p.name}“ hinzugefügt`);
    });
  });
  scrollTo(0, 0);
}

// ---------- Pläne ----------
function plansView() {
  view.innerHTML = `
    <div class="top"><h1>Pläne</h1></div>
    <div class="card">
      <h3>Woran willst du arbeiten?</h3>
      <p class="note">Bis zu drei Ziele. Mit zwei oder drei wird die Einheit abwechslungsreicher.</p>
      <div class="wrapchips" id="goals">${Object.entries(CAT).map(([k, v]) => `<button class="chip" type="button" data-g="${k}" aria-pressed="${store.goals.includes(k)}">${v}</button>`).join('')}</div>
      <h3 style="margin-top:16px">Wie lange?</h3>
      <div class="wrapchips" id="mins">${[30, 45, 60, 90].map(m => `<button class="chip" type="button" data-m="${m}" aria-pressed="${store.mins === m}">${m} min</button>`).join('')}</div>
      <h3 style="margin-top:16px">Dein Niveau?</h3>
      <div class="wrapchips" id="plvl">${Object.entries(LV).map(([k, v]) => `<button class="chip" type="button" data-v="${k}" aria-pressed="${store.lvl === k}">${v}</button>`).join('')}</div>
      <p class="note" style="margin:6px 0 0">Schwerere Übungen kommen dann nicht vor.</p>
      <h3 style="margin-top:16px">Womit trainierst du?</h3>
      <div class="wrapchips" id="pmit">${Object.entries(MIT).map(([k, v]) => `<button class="chip" type="button" data-v="${k}" aria-pressed="${store.mit === k}">${v}</button>`).join('')}</div>
      <div class="btns"><button class="btn" id="gen" type="button">Plan vorschlagen</button><button class="btn ghost" id="blank" type="button">Leerer Plan</button></div>
    </div>
    <div class="h2row"><h2>Meine Pläne</h2><button class="link" id="paste" type="button">Plan einfügen</button></div>
    <div class="list">${store.plans.length ? store.plans.map(p => `<a class="row" style="grid-template-columns:minmax(0,1fr) auto;padding:14px" href="#plan/${p.id}"><div><h3>${esc(p.name)}</h3><div class="meta">${nU(p.items.length)}</div></div><span class="min">${planMinutes(p)} min</span></a>`).join('') : '<div class="empty">Noch keine Pläne. Lass dir oben einen vorschlagen oder füge Übungen aus dem Katalog hinzu.</div>'}</div>`;
  $('goals').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    const g = b.dataset.g;
    if (store.goals.includes(g)) store.goals = store.goals.filter(x => x !== g);
    else if (store.goals.length < 3) store.goals = store.goals.concat(g);
    else return toast('Höchstens drei Ziele');
    save();
    $('goals').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', store.goals.includes(c.dataset.g)));
  });
  $('mins').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    store.mins = +b.dataset.m; save();
    $('mins').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === b));
  });
  [['plvl', 'lvl'], ['pmit', 'mit']].forEach(([id, k]) => $(id).addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    store[k] = store[k] === b.dataset.v ? '' : b.dataset.v; save();
    $(id).querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.v === store[k]));
  }));
  $('paste').addEventListener('click', pasteSheet);
  $('gen').addEventListener('click', () => {
    if (!store.goals.length) return toast('Wähle zuerst mindestens ein Ziel');
    const goals = store.goals, r = generate(goals, store.mins, store.lvl, store.mit);
    if (!r) return toast('Dafür gibt es keine passenden Übungen');
    const short = r.tot < store.mins - 5;
    const p = newPlan(`${goals.map(g => CAT[g]).join(' + ')} · ${short ? r.tot : store.mins} min`, r.items, short ? { want: store.mins } : {});
    location.hash = '#plan/' + p.id;
  });
  $('blank').addEventListener('click', () => { const p = newPlan('Neuer Plan'); location.hash = '#plan/' + p.id; });
  scrollTo(0, 0);
}

// ---------- Plan teilen und einfügen ----------
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Code kopiert'); } catch { toast('Bitte den Code lange antippen und kopieren'); }
}
function shareSheet(plan) {
  const code = planCode(plan), text = `Trainingsplan „${plan.name}“ für TT Training. Ganze Nachricht kopieren und in der App unter Pläne → „Plan einfügen“ einsetzen:\n\n${code}`;
  openSheet('Plan teilen', `<p class="note">Der Code enthält nur den Namen des Plans und die Übungen. In der App unter Pläne → „Plan einfügen“ einsetzen.</p><textarea class="code" id="code" readonly rows="4" aria-label="Plan-Code">${esc(code)}</textarea><div class="btns"><button class="btn mint" type="button" data-a="copy">Code kopieren</button>${navigator.share ? '<button class="btn ghost" type="button" data-a="share">Senden …</button>' : ''}</div>`, e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'copy') copyText(code);
    else navigator.share({ text }).catch(() => {});
  });
}
function pasteSheet() {
  openSheet('Plan einfügen', `<p class="note">Füge den Code oder die ganze Nachricht ein, die du bekommen hast.</p><textarea class="code" id="code" rows="5" aria-label="Plan-Code" placeholder="TT1:…" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="btn mint wide" type="button" data-a="ok">Plan übernehmen</button>`, e => {
    if (!e.target.closest('[data-a]')) return;
    const r = readPlanCode($('code').value);
    if (!r) return toast('Dieser Code ist nicht lesbar');
    const p = newPlan(r.name, r.items); closeSheet(); location.hash = '#plan/' + p.id;
    toast(r.missing ? `Übernommen, ${nU(r.missing)} unbekannt` : 'Plan übernommen');
  });
}

function planView(pid) {
  const plan = getPlan(pid);
  if (!plan) { view.innerHTML = `<div class="top"><a class="back" href="#plaene">Pläne</a></div><div class="empty">Diesen Plan gibt es nicht mehr.</div>`; return; }
  view.innerHTML = `
    <div class="top"><a class="back" href="#plaene">Pläne</a></div>
    <input class="name" id="plan-name" value="${esc(plan.name)}" aria-label="Name des Plans" enterkeyhint="done">
    <div id="sum"></div>
    <button class="btn mint wide" id="start" type="button" style="margin:12px 0">Training starten</button>
    <div class="list" id="items"></div>
    <button class="btn ghost wide" id="addx" type="button" style="margin-top:12px">Übung hinzufügen</button>
    <button class="btn ghost wide" id="share" type="button" style="margin-top:10px">Plan teilen</button>
    <button class="btn danger wide" id="del" type="button" style="margin-top:28px">Plan löschen</button>`;
  const draw = () => {
    $('sum').innerHTML = `<div class="big">${planMinutes(plan)} min</div><div class="meta">${nU(plan.items.length)} · geschätzt inklusive Pausen</div>${plan.want && planMinutes(plan) < plan.want - 5 ? `<p class="hint">Du wolltest ${plan.want} min. Mit deiner Auswahl gibt es dafür nicht genug passende Übungen. Wähle ein weiteres Ziel oder füge Übungen hinzu.</p>` : ''}`;
    $('share').disabled = !plan.items.length;
    $('start').disabled = !plan.items.length;
    $('items').innerHTML = plan.items.length ? plan.items.map((it, i) => {
      const d = byId(it.id); if (!d) return '';
      return `<div class="item" data-i="${i}">
        <div><a href="#uebung/${d.id}">${i + 1}. ${esc(d.n)}</a><div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span></div></div>
        <div class="ctl"><button class="icon" type="button" data-act="up" aria-label="Nach oben" ${i ? '' : 'disabled'}>${ICON.up}</button><button class="icon" type="button" data-act="down" aria-label="Nach unten" ${i < plan.items.length - 1 ? '' : 'disabled'}>${ICON.down}</button><button class="icon" type="button" data-act="del" aria-label="Entfernen">${ICON.x}</button></div>
        <div class="step"><button class="pm" type="button" data-act="minus" aria-label="Weniger">−</button><b>${doseLabel(itemDose(d, it))} · ${estimate(d, it)} min</b><button class="pm" type="button" data-act="plus" aria-label="Mehr">+</button></div>
        ${d.swap ? swapBtn(it, 'data-act="swap"') : ''}
      </div>`;
    }).join('') : '<div class="empty">Noch keine Übungen. Füge welche hinzu.</div>';
  };
  draw();
  $('plan-name').addEventListener('input', e => { plan.name = e.target.value.trim() || 'Plan'; save(); });
  $('plan-name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('items').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const i = +b.closest('.item').dataset.i, it = plan.items[i], d = byId(it.id), base = itemDose(d, it);
    const act = b.dataset.act;
    if (act === 'up' && i > 0) [plan.items[i - 1], plan.items[i]] = [plan.items[i], plan.items[i - 1]];
    if (act === 'down' && i < plan.items.length - 1) [plan.items[i + 1], plan.items[i]] = [plan.items[i], plan.items[i + 1]];
    if (act === 'del') plan.items.splice(i, 1);
    if (act === 'swap') { if (it.swap === false) delete it.swap; else it.swap = false; }
    if (act === 'minus' || act === 'plus') {
      const step = act === 'plus' ? 1 : -1;
      if (base.mode === 'free') it.min = Math.max(1, Math.min(60, base.min + step));
      else it.sets = Math.max(1, Math.min(20, base.sets + step));
    }
    save(); draw();
  });
  $('start').addEventListener('click', () => startTraining({ pid: plan.id, name: plan.name, items: plan.items.map(it => ({ ...it })) }));
  $('share').addEventListener('click', () => shareSheet(plan));
  $('addx').addEventListener('click', () => { location.hash = `#add/${plan.id}`; });
  $('del').addEventListener('click', () => {
    openSheet(`„${plan.name}“ löschen?`, `<button class="opt" type="button" data-c="yes" style="color:var(--b)">Ja, Plan löschen</button><button class="opt" type="button" data-c="no">Abbrechen</button>`, e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      closeSheet();
      if (b.dataset.c === 'yes') { deletePlan(plan.id); location.hash = '#plaene'; }
    });
  });
  scrollTo(0, 0);
}

// ---------- Übungen zu einem Plan hinzufügen: Kategorien → Übungen mit Animation ----------
let addQ = '';
function addView(pid, key) {
  const plan = getPlan(pid);
  if (!plan) { view.innerHTML = `<div class="top"><a class="back" href="#plaene">Pläne</a></div><div class="empty">Diesen Plan gibt es nicht mehr.</div>`; return; }
  const isFav = key === 'fav';
  if (key && !isFav && !CAT[key]) { location.hash = `#add/${pid}`; return; }
  const count = id => plan.items.filter(it => it.id === id).length;
  const card = d => {
    const n = count(d.id);
    return `<article class="pick">
      <div class="titlerow"><h3>${esc(d.n)}</h3><span class="min">${estimate(d)} min</span></div>
      <div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span><span>${doseLabel(itemDose(d))}</span></div>
      ${d.ill ? `<div class="ill">${illHTML(d)}</div>` : `<div class="panels" data-anim data-id="${d.id}" style="--c:${panelCols(d)}">${panelsHTML(d)}</div>`}
      <p class="pdesc">${esc(d.d)}</p>
      <button class="btn ${n ? 'ghost' : 'mint'} wide" type="button" data-add="${d.id}">${n ? `Noch einmal hinzufügen · ${n}× im Plan` : 'Hinzufügen'}</button>
    </article>`;
  };
  const bar = () => `<span><b>${nU(plan.items.length)}</b> · ${planMinutes(plan)} min</span><a class="btn mint" href="#plan/${pid}">Fertig</a>`;
  view.innerHTML = `
    <div class="top"><a class="back" href="${key ? `#add/${pid}` : `#plan/${pid}`}">${key ? 'Kategorien' : 'Plan'}</a></div>
    <h1>${key ? (isFav ? 'Favoriten' : CAT[key]) : 'Übung hinzufügen'}</h1>
    <p class="note">zu „${esc(plan.name)}“</p>
    ${key ? '' : `<input class="search" id="aq" type="search" placeholder="Alle Übungen durchsuchen" aria-label="Alle Übungen durchsuchen" value="${esc(addQ)}">`}
    ${filterRow()}
    <div id="picks"></div>
    <div class="pickbar" id="pickbar">${bar()}</div>`;
  const draw = () => {
    unmountDiagrams($('picks'));
    const q = addQ.trim().toLowerCase();
    if (key) {
      const all = D.filter(d => (isFav ? store.favs.includes(d.id) : d.c === key)), rows = all.filter(fit);
      $('picks').innerHTML = rows.length ? rows.map(card).join('') : all.length ? NONE : '<div class="empty">Noch keine Favoriten.</div>';
    } else if (q) {
      const rows = searchHits(q);
      $('picks').innerHTML = `<p class="note">${rows.length} Treffer</p>` + (rows.length ? rows.map(card).join('') : '<div class="empty">Keine Übung gefunden.</div>');
    } else $('picks').innerHTML = catTiles(`#add/${pid}/`);
    mountDiagrams($('picks'), byId);
  };
  draw();
  if (!key) $('aq').addEventListener('input', e => { addQ = e.target.value; draw(); });
  bindFilter(draw);
  $('picks').addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    const id = b.dataset.add;
    plan.items.push({ id }); save();
    const n = count(id);
    b.className = 'btn ghost wide'; b.textContent = `Noch einmal hinzufügen · ${n}× im Plan`;
    $('pickbar').innerHTML = bar();
    toast(`${byId(id).n} hinzugefügt`);
  });
  return keepScroll(`add-${pid}-${key || ''}`);
}

// ---------- Training ----------
function startTraining(spec) {
  const items = spec.items.filter(it => byId(it.id));
  if (!items.length) return toast('Keine Übung zum Starten');
  const go = () => {
    store.session = S.createSession({ ...spec, items }); save();
    if (location.hash === '#training') route(); else location.hash = '#training';
  };
  const cur = store.session;
  if (cur && !cur.finished) {
    openSheet('Laufendes Training ersetzen?', `<p class="note">„${esc(cur.name)}“ ist noch nicht fertig.</p><button class="opt" type="button" data-c="yes" style="color:var(--b)">Ersetzen und neu starten</button><button class="opt" type="button" data-c="cont">Zum laufenden Training</button>`, e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      closeSheet();
      if (b.dataset.c === 'yes') go(); else location.hash = '#training';
    });
  } else go();
}

// Ton und Display-Sperre
let ac = null, wake = null;
// Nach einer einzelnen Übung zurück zur Startseite, nach einem Plan zu den Plänen
function leaveTraining(ses) {
  store.session = null; save(); hush();
  if (!ses.pid) scrollMem.cats = 0;
  location.hash = ses.pid ? '#plaene' : '#uebungen';
}
function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    V.loadVoice();
  } catch { ac = null; }
}
function beep(freq = 880, ms = 140, times = 1) {
  if (!ac) return;
  for (let i = 0; i < times; i++) {
    const t0 = ac.currentTime + i * (ms / 1000 + 0.08), o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    o.start(t0); o.stop(t0 + ms / 1000 + 0.02);
  }
}
const say = (keys, wait) => { if (store.voice) V.say(ac, keys, wait); };
const hush = V.hush;
async function lockScreen(on) {
  try {
    if (on && !wake && 'wakeLock' in navigator) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    if (!on && wake) { await wake.release(); wake = null; }
  } catch { wake = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && store.session && store.session.running) lockScreen(true); });

let trainTimer = null;
function trainingView() {
  clearInterval(trainTimer);
  document.body.classList.remove('live');
  unmountDiagrams(view);
  const ses = store.session;
  if (!ses) {
    view.innerHTML = `<div class="top"><h1>Training</h1></div><div class="empty"><p class="et">Gerade läuft kein Training.</p><p>Starte einen Plan oder übe eine einzelne Übung.</p><div class="btns"><a class="btn mint" href="#plaene">Zu den Plänen</a><a class="btn ghost" href="#uebungen">Zu den Übungen</a></div></div>`;
    return;
  }
  if (ses.finished) return summaryView(ses);

  const d = byId(ses.items[ses.di].id), it = ses.items[ses.di];
  view.innerHTML = `
    <div class="top"><span class="note" style="margin:0">${esc(ses.name)}</span><span class="topr"><button class="icon" id="voice" type="button" aria-label="Ansagen" aria-pressed="${store.voice}">${store.voice ? ICON.on : ICON.off}</button><button class="icon" id="end" type="button" aria-label="Training beenden">${ICON.x}</button></span></div>
    <div class="prog">${ses.items.map((x, i) => `<i class="${i < ses.di ? 'done' : i === ses.di ? 'cur' : ''}"></i>`).join('')}</div>
    <div class="meta">Übung ${ses.di + 1} von ${ses.items.length}</div>
    <h1 style="margin-top:4px" id="tname">${esc(d.n)}</h1>
    <div id="tdia">${diagram(d)}</div>
    <div class="timer" aria-live="polite"><div class="phase" id="ph"></div><div class="clock" id="clk"></div><div class="bar"><i id="br"></i></div><div class="note" id="sub" style="margin:8px 0 0"></div></div>
    <div class="ctrl"><button class="icon" id="prev" type="button" aria-label="Vorherige Übung" ${ses.di ? '' : 'disabled'}>${ICON.prev}</button><button class="btn mint" id="main" type="button"></button><button class="icon" id="next" type="button" aria-label="Nächste Übung" ${ses.di < ses.items.length - 1 ? '' : 'disabled'}>${ICON.next}</button></div>
    <button class="btn ghost wide" id="skip" type="button" style="margin-top:10px">Phase überspringen</button>
    <button class="btn ghost wide" id="peek" type="button" style="margin-top:10px"></button>
    ${goalCard(d)}
    <div class="card"><h3>So geht’s</h3><p style="margin:0 0 6px">${esc(d.d)}</p><p class="note" style="margin:0">Tipp: ${esc(d.tip)}</p></div>
    ${levelsCard(d)}`;

  let lastSec = null, peek = false;
  const update = () => {
    const ph = S.phase(ses, byId), rem = S.remaining(ses, byId), dose = itemDose(d, it);
    const phEl = $('ph'), clk = $('clk'), br = $('br'), sub = $('sub'), main = $('main');
    phEl.classList.toggle('rest', ph.kind === 'rest' || ph.kind === 'swap');
    const all = S.phaseCount(ses, byId), after = ses.pi + 1 < all ? S.phasesFor(d, it)[ses.pi + 1] : null;
    const role = ph.half ? ` · ${ph.half}. Rolle` : '', swapped = ph.half === 2 ? 'Du spielst jetzt die Partnerrolle (orange).' : '';
    clk.classList.toggle('small', ses.ready || ph.kind === 'count');
    // Während des Übens: große Uhr. Die Übung lässt sich jederzeit wieder einblenden.
    const active = !ses.ready || !!ses.leadAt, tone = ses.leadAt ? 'lead' : active ? ph.kind : '';
    document.body.classList.toggle('live', active && !peek);
    document.body.dataset.tone = tone;
    $('peek').hidden = !active;
    $('peek').textContent = peek ? 'Große Uhr' : 'Übung ansehen';
    $('skip').hidden = ses.ready;
    if (ses.leadAt) {
      const rem = Math.max(0, ses.leadAt - Date.now()), sec = Math.ceil(rem / 1000);
      phEl.textContent = 'Gleich geht’s los';
      clk.classList.remove('small'); clk.textContent = sec;
      br.style.width = `${(1 - rem / S.LEAD) * 100}%`;
      sub.textContent = doseLabel(dose);
      main.textContent = 'Sofort starten';
      if (sec !== lastSec && sec <= 3 && sec > 0) beep(660, 90);
      lastSec = sec;
      return;
    }
    if (ses.ready) {
      phEl.textContent = 'Bereit?';
      clk.textContent = doseLabel(dose);
      br.style.width = '0%';
      sub.textContent = estimate(d, it) + ' min geschätzt';
      main.textContent = 'Los';
      return;
    }
    if (ph.kind === 'count') {
      phEl.textContent = `Serie ${ph.set} von ${ph.sets}${role}`;
      clk.textContent = `${ph.reps} ${ph.unit}`;
      br.style.width = `${(ses.pi / all) * 100}%`;
      sub.textContent = swapped || 'Tippe, wenn die Serie geschafft ist.';
      main.textContent = ses.running ? 'Serie geschafft' : 'Weiter';
      return;
    }
    phEl.textContent = ph.kind === 'swap' ? 'Rollen tauschen' : ph.kind === 'rest' ? 'Pause' : dose.mode === 'free' ? 'Läuft' : `Satz ${ph.set} von ${ph.sets}${role}`;
    clk.textContent = mmss(rem);
    br.style.width = `${(1 - rem / (ph.dur * 1000)) * 100}%`;
    const what = dose.mode === 'count' ? 'Serie' : 'Satz';
    const nxt = ph.kind === 'swap' ? 'Gleich spielst du die Partnerrolle (orange).' : ph.kind === 'rest' ? `Gleich: ${what} ${ph.set + 1}`
      : swapped || (after ? (after.kind === 'swap' ? 'Danach Rollen tauschen' : 'Danach Pause') : ses.di + 1 < ses.items.length ? `Danach: ${byId(ses.items[ses.di + 1].id).n}` : 'Letzter Abschnitt');
    sub.textContent = nxt;
    main.textContent = ses.running ? 'Anhalten' : 'Weiter';
    const sec = Math.ceil(rem / 1000);
    if (ses.running && sec !== lastSec && sec <= 3 && sec > 0) beep(660, 90);
    if (ses.running && lastSec > 10 && sec === 10 && ph.dur >= 30) say([ph.kind === 'work' ? 'noch10' : 'weiter'], 0);
    lastSec = sec;
  };

  const handle = r => {
    if (!r) return;
    save();
    const now = S.phase(ses, byId), nr = now.kind === 'count' ? 'serie' : 'satz';
    if (r === 'go') { beep(990, 400); say([now.sets > 1 ? nr + now.set : 'los'], 600); update(); }
    if (r === 'phase') {
      beep(990, 220); update();
      say([now.kind === 'rest' ? 'pause' : now.kind === 'swap' ? 'tausch' : nr + now.set]);
    }
    if (r === 'drill') { beep(990, 160, 3); lockScreen(false); say(['naechste', 'u:' + ses.items[ses.di].id], 900); trainingView(); if (d.g) resultSheet(d); }
    if (r === 'done') { beep(1180, 200, 3); lockScreen(false); finish(ses); say(['fertig'], 1000); if (d.g) resultSheet(d); }
  };

  $('main').addEventListener('click', () => {
    unlockAudio();
    const ph = S.phase(ses, byId);
    if (ses.leadAt) { S.start(ses, byId); handle('go'); }
    else if (ses.ready && ph.kind === 'work') { S.arm(ses); lockScreen(true); beep(660, 90); say(['u:' + d.id, 'gleich'], 200); }
    else if (ses.ready) { S.start(ses, byId); lockScreen(true); beep(990, 160); say(['serie1']); }
    else if (ph.kind === 'count' && ses.running) return handle(S.advance(ses, byId));
    else if (ses.running) { S.pause(ses, byId); lockScreen(false); hush(); }
    else { S.start(ses, byId); lockScreen(true); }
    save(); update();
  });
  $('skip').addEventListener('click', () => { unlockAudio(); handle(S.advance(ses, byId)); });
  $('peek').addEventListener('click', () => { peek = !peek; update(); scrollTo(0, 0); });
  $('voice').addEventListener('click', e => {
    store.voice = !store.voice; save(); if (!store.voice) hush();
    e.currentTarget.innerHTML = store.voice ? ICON.on : ICON.off; e.currentTarget.setAttribute('aria-pressed', store.voice);
    toast(store.voice ? 'Ansagen an' : 'Ansagen aus');
  });
  $('prev').addEventListener('click', () => { S.gotoDrill(ses, ses.di - 1, byId); save(); lockScreen(false); trainingView(); });
  $('next').addEventListener('click', () => { S.gotoDrill(ses, ses.di + 1, byId); save(); lockScreen(false); trainingView(); });
  $('end').addEventListener('click', () => {
    const was = ses.running;
    S.pause(ses, byId); hush(); save(); update();
    openSheet('Training beenden?', `<button class="opt" type="button" data-c="save">Beenden und im Verlauf speichern</button><button class="opt" type="button" data-c="drop" style="color:var(--b)">Beenden ohne Speichern</button><button class="opt" type="button" data-c="no">Weiter trainieren</button>`, e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      closeSheet();
      if (b.dataset.c === 'no' && was) { S.start(ses, byId); save(); update(); }
      if (b.dataset.c === 'save') finish(ses);
      if (b.dataset.c === 'drop') { lockScreen(false); leaveTraining(ses); }
    });
  });

  update();
  mountDiagrams(view, byId);
  trainTimer = setInterval(() => {
    if (store.session !== ses || !$('clk')) return;
    let r, last = null;
    while ((r = S.tick(ses, byId))) { last = r; if (r !== 'phase') break; }
    if (last) handle(last); else update();
  }, 250);
  return () => { clearInterval(trainTimer); document.body.classList.remove('live'); delete document.body.dataset.tone; };
}

const doneCount = ses => (ses.done ? ses.done.length : ses.di + 1);
const workedMins = ses => (ses.workedMs ? Math.max(1, Math.round(ses.workedMs / 60000)) : 0);
function finish(ses) {
  ses.finished = true;
  ses.running = false;
  if (!ses.logged) {
    ses.logged = true;
    if (ses.workedMs) logSession({ name: ses.name, mins: workedMins(ses), drills: doneCount(ses) });
  }
  save();
  lockScreen(false);
  if (location.hash === '#training') route(); else location.hash = '#training';
}

function summaryView(ses) {
  const mins = workedMins(ses);
  view.innerHTML = `
    <div class="top"><h1>Geschafft!</h1></div>
    <div class="card summary"><div class="done-big">${mins} min</div><p class="note">aktive Trainingszeit</p><p class="sname">${esc(ses.name)}</p><p class="note">${doneCount(ses)} von ${nU(ses.items.length)}</p></div>
    <div class="btns"><button class="btn mint" id="fin" type="button">Fertig</button>${ses.pid && getPlan(ses.pid) ? `<button class="btn ghost" id="again" type="button">Plan nochmal</button>` : ''}</div>`;
  $('fin').addEventListener('click', () => leaveTraining(ses));
  const ag = $('again');
  if (ag) ag.addEventListener('click', () => { const p = getPlan(ses.pid); store.session = null; startTraining({ pid: p.id, name: p.name, items: p.items.map(it => ({ ...it })) }); });
}

// ---------- Router ----------
let leave = null;
function route() {
  const [key, arg, arg2] = (location.hash.slice(1) || 'uebungen').split('/');
  if (leave) { leave(); leave = null; }
  closeSheet();
  unmountDiagrams(view);
  const tab = { uebung: 'uebungen', kategorie: 'uebungen', plan: 'plaene', add: 'plaene' }[key] || key;
  document.querySelectorAll('nav.tabs a').forEach(a => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.querySelector('[data-tab="training"] span').classList.toggle('dot', !!(store.session && !store.session.finished));
  const r = key === 'uebung' ? drillView(arg) : key === 'kategorie' ? categoryView(arg) : key === 'plaene' ? plansView() : key === 'fortschritt' ? progressView() : key === 'plan' ? planView(arg) : key === 'add' ? addView(arg, arg2) : key === 'training' ? trainingView() : categoriesView();
  if (typeof r === 'function') leave = r;
  if (key === 'fortschritt') scrollTo(0, 0);
  mountDiagrams(view, byId);
}
addEventListener('hashchange', route);
route();

// Offline-Speicher: im Hintergrund nach einer neuen Version sehen und einen Knopf zum Laden zeigen
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker;
  let lastCheck = 0;
  const check = () => {
    if (Date.now() - lastCheck < 5 * 60000) return;
    lastCheck = Date.now();
    sw.ready.then(r => { r.update().catch(() => {}); r.active.postMessage('pruefen'); });
  };
  sw.register('sw.js').catch(() => {});
  sw.addEventListener('message', e => {
    if (e.data !== 'neue-version' || $('upd')) return;
    const b = document.createElement('button');
    b.id = 'upd'; b.type = 'button'; b.textContent = 'Neue Version laden';
    b.addEventListener('click', () => location.reload());
    document.body.append(b);
  });
  sw.startMessages();
  setTimeout(check, 3000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
}
