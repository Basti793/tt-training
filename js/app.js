import { D, CAT, LV, TG, SRC } from './data.js';
import { parseDose, itemDose, estimate, doseLabel } from './dose.js';
import { panelsHTML, panelCols, strokes, strokeCount, mountDiagrams, unmountDiagrams, restart, illHTML, previewHTML } from './diagram.js';
import { store, save, byId, toggleFav, planMinutes, newPlan, getPlan, deletePlan, generate, logSession } from './store.js';
import * as S from './session.js';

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
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
};
const legend = `<div class="lg"><span><span class="dt da"></span>Du</span><span><span class="dt db"></span>Partner</span><span><span class="dash"></span>frei / unregelmäßig</span><button class="again" type="button">Nochmal</button></div>`;
const diagram = d => (d.ill ? `<div class="ill">${illHTML(d)}</div>` : `<div class="panels" data-anim data-id="${d.id}" style="--c:${panelCols(d)}">${panelsHTML(d)}</div>${legend}`);
const levelsCard = d => (d.lv ? `<div class="card"><h3>Stufen</h3><p class="note">Von leicht nach schwer – erst weiter, wenn die Stufe sicher klappt.</p><ol class="lvls">${d.lv.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : '');
const goalCard = d => (d.test ? `<div class="card goal"><h3>Geschafft, wenn …</h3><p style="margin:0 0 4px">${esc(d.test)}</p><p class="note" style="margin:0">${d.tq ? 'Prüfkriterium aus der Quelle' : 'Vorschlag'}</p></div>` : '');

// ---------- kleine Helfer ----------
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 1800);
}

let sheetHandler = null;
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
    <span class="min">${estimate(d)}′</span>
  </a>`).join('');
const keepScroll = key => { requestAnimationFrame(() => scrollTo(0, scrollMem[key] || 0)); return () => { scrollMem[key] = scrollY; }; };
let searchQ = '';

const searchHits = q => D.filter(d => (d.n + ' ' + d.d + ' ' + CAT[d.c] + ' ' + d.s.map(x => x[1]).join(' ') + ' ' + [...d.t].map(t => TG[t]).join(' ')).toLowerCase().includes(q));
function catTiles(base) {
  const favs = D.filter(d => store.favs.includes(d.id));
  const tile = (key, name, info, count, levels, sample) => `
    <a class="tile" href="${base}${key}">
      <div><h2>${name}</h2><p>${info}</p><div class="meta"><b class="cnt">${nU(count)}</b>${levels ? `<span>${levels}</span>` : ''}</div></div>
      ${sample ? previewHTML(sample) : `<span class="tstar">${ICON.star}</span>`}
    </a>`;
  return `<div class="tiles">${(favs.length ? tile('fav', 'Favoriten', 'Deine markierten Übungen', favs.length, '', null) : '')
    + Object.entries(CAT).map(([k, v]) => { const ds = D.filter(d => d.c === k); return tile(k, v, CAT_INFO[k][0], ds.length, levelSpan(ds), byId(CAT_INFO[k][1])); }).join('')}</div>`;
}

function categoriesView() {
  view.innerHTML = `
    <div class="top"><h1>Übungen</h1><span class="note">${D.length} Übungen</span></div>
    <input class="search" id="q" type="search" placeholder="Alle Übungen durchsuchen" aria-label="Alle Übungen durchsuchen" value="${esc(searchQ)}">
    <div id="cats"></div>`;
  const draw = () => {
    const q = searchQ.trim().toLowerCase();
    if (q) {
      const rows = searchHits(q);
      $('cats').innerHTML = `<p class="note">${rows.length} Treffer</p><div class="list">${rows.length ? drillRows(rows) : '<div class="empty">Keine Übung gefunden.</div>'}</div>`;
      return;
    }
    $('cats').innerHTML = catTiles('#kategorie/');
  };
  draw();
  $('q').addEventListener('input', e => { searchQ = e.target.value; draw(); });
  return keepScroll('cats');
}

function categoryView(key) {
  const isFav = key === 'fav';
  if (!isFav && !CAT[key]) { view.innerHTML = `<div class="top"><a class="back" href="#uebungen">Kategorien</a></div><div class="empty">Diese Kategorie gibt es nicht.</div>`; return; }
  const rows = D.filter(d => (isFav ? store.favs.includes(d.id) : d.c === key));
  view.innerHTML = `
    <div class="top"><a class="back" href="#uebungen">Kategorien</a></div>
    <h1>${isFav ? 'Favoriten' : CAT[key]}</h1>
    <p class="note">${isFav ? 'Deine markierten Übungen' : CAT_INFO[key][0]} · ${nU(rows.length)}</p>
    <div class="list">${rows.length ? drillRows(rows) : '<div class="empty">Noch keine Favoriten. Tippe in einer Übung auf den Stern.</div>'}</div>`;
  return keepScroll('cat-' + key);
}

function drillView(id) {
  const d = byId(id);
  if (!d) { view.innerHTML = `<div class="top"><a class="back" href="#uebungen">Kategorien</a></div><div class="empty">Diese Übung gibt es nicht.</div>`; return; }
  const fav = () => store.favs.includes(id);
  view.innerHTML = `
    <div class="top"><a class="back" href="#kategorie/${d.c}">${CAT[d.c]}</a><button class="icon star" id="fav" type="button" aria-label="Favorit" aria-pressed="${fav()}">${fav() ? ICON.star : ICON.starO}</button></div>
    <div class="titlerow"><h1>${esc(d.n)}</h1><span class="min">${estimate(d)}′</span></div>
    <div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span><span>${[...d.t].map(t => TG[t]).join(' · ')}</span></div>
    ${diagram(d)}
    <div class="card"><div class="note" style="margin:0">Ablauf im Training</div><div class="dose">${doseLabel(parseDose(d))}</div><p class="note" style="margin:4px 0 0">${esc(d.dose)} · ${d.q ? 'laut Quelle' : 'Vorschlag'}</p></div>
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
  $('go').addEventListener('click', () => startTraining({ name: d.n, items: [{ id }] }));
  $('add').addEventListener('click', () => {
    openSheet('Zu welchem Plan?', store.plans.map(p => `<button class="opt" type="button" data-p="${p.id}"><span>${esc(p.name)}</span><span class="note" style="margin:0">${nU(p.items.length)}</span></button>`).join('')
      + `<button class="opt" type="button" data-p="new" style="color:var(--a)">Neuer Plan mit dieser Übung</button>`, e => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      if (b.dataset.p === 'new') { const p = newPlan(d.n, [id]); closeSheet(); location.hash = '#plan/' + p.id; return; }
      const p = getPlan(b.dataset.p); p.items.push({ id }); save(); closeSheet(); toast(`Zu „${p.name}“ hinzugefügt`);
    });
  });
  scrollTo(0, 0);
}

// ---------- Pläne ----------
function plansView() {
  const histRows = store.history.slice(0, 12).map(h => `<li><span><span class="hn">${esc(h.name)}</span><span class="note">${new Date(h.at).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</span></span><b>${h.mins} min</b></li>`).join('');
  view.innerHTML = `
    <div class="top"><h1>Pläne</h1></div>
    <div class="card">
      <h3>Woran willst du arbeiten?</h3>
      <p class="note">Bis zu drei Ziele. Mit zwei oder drei wird die Einheit abwechslungsreicher.</p>
      <div class="wrapchips" id="goals">${Object.entries(CAT).map(([k, v]) => `<button class="chip" type="button" data-g="${k}" aria-pressed="${store.goals.includes(k)}">${v}</button>`).join('')}</div>
      <h3 style="margin-top:16px">Wie lange?</h3>
      <div class="wrapchips" id="mins">${[30, 45, 60, 90].map(m => `<button class="chip" type="button" data-m="${m}" aria-pressed="${store.mins === m}">${m} min</button>`).join('')}</div>
      <div class="btns"><button class="btn" id="gen" type="button">Plan vorschlagen</button><button class="btn ghost" id="blank" type="button">Leerer Plan</button></div>
    </div>
    <h2>Meine Pläne</h2>
    <div class="list">${store.plans.length ? store.plans.map(p => `<a class="row" style="grid-template-columns:minmax(0,1fr) auto;padding:14px" href="#plan/${p.id}"><div><h3>${esc(p.name)}</h3><div class="meta">${nU(p.items.length)}</div></div><span class="min">${planMinutes(p)}′</span></a>`).join('') : '<div class="empty">Noch keine Pläne. Lass dir oben einen vorschlagen oder füge Übungen aus dem Katalog hinzu.</div>'}</div>
    <h2>Verlauf</h2>
    <div class="card hist">${histRows ? `<ul>${histRows}</ul>` : '<p class="note" style="margin:0">Noch kein Training abgeschlossen.</p>'}</div>`;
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
  $('gen').addEventListener('click', () => {
    if (!store.goals.length) return toast('Wähle zuerst mindestens ein Ziel');
    const goals = store.goals;
    const p = newPlan(`${goals.map(g => CAT[g]).join(' + ')} · ${store.mins} min`, generate(goals, store.mins));
    location.hash = '#plan/' + p.id;
  });
  $('blank').addEventListener('click', () => { const p = newPlan('Neuer Plan'); location.hash = '#plan/' + p.id; });
  scrollTo(0, 0);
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
    <button class="btn danger wide" id="del" type="button" style="margin-top:28px">Plan löschen</button>`;
  const draw = () => {
    $('sum').innerHTML = `<div class="big">${planMinutes(plan)} min</div><div class="meta">${nU(plan.items.length)} · geschätzt inklusive Pausen</div>`;
    $('start').disabled = !plan.items.length;
    $('items').innerHTML = plan.items.length ? plan.items.map((it, i) => {
      const d = byId(it.id); if (!d) return '';
      return `<div class="item" data-i="${i}">
        <div><a href="#uebung/${d.id}">${i + 1}. ${esc(d.n)}</a><div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span></div></div>
        <div class="ctl"><button class="icon" type="button" data-act="up" aria-label="Nach oben" ${i ? '' : 'disabled'}>${ICON.up}</button><button class="icon" type="button" data-act="down" aria-label="Nach unten" ${i < plan.items.length - 1 ? '' : 'disabled'}>${ICON.down}</button><button class="icon" type="button" data-act="del" aria-label="Entfernen">${ICON.x}</button></div>
        <div class="step"><button class="pm" type="button" data-act="minus" aria-label="Weniger">−</button><b>${doseLabel(itemDose(d, it))} · ${estimate(d, it)} min</b><button class="pm" type="button" data-act="plus" aria-label="Mehr">+</button></div>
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
    if (act === 'minus' || act === 'plus') {
      const step = act === 'plus' ? 1 : -1;
      if (base.mode === 'free') it.min = Math.max(1, Math.min(60, base.min + step));
      else it.sets = Math.max(1, Math.min(20, base.sets + step));
    }
    save(); draw();
  });
  $('start').addEventListener('click', () => startTraining({ pid: plan.id, name: plan.name, items: plan.items.map(it => ({ ...it })) }));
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
      <div class="titlerow"><h3>${esc(d.n)}</h3><span class="min">${estimate(d)}′</span></div>
      <div class="meta">${lvl(d.l)}<span class="cat">${CAT[d.c]}</span><span>${doseLabel(parseDose(d))}</span></div>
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
    <div id="picks"></div>
    <div class="pickbar" id="pickbar">${bar()}</div>`;
  const draw = () => {
    unmountDiagrams($('picks'));
    const q = addQ.trim().toLowerCase();
    if (key) {
      const rows = D.filter(d => (isFav ? store.favs.includes(d.id) : d.c === key));
      $('picks').innerHTML = rows.length ? rows.map(card).join('') : '<div class="empty">Noch keine Favoriten.</div>';
    } else if (q) {
      const rows = searchHits(q);
      $('picks').innerHTML = `<p class="note">${rows.length} Treffer</p>` + (rows.length ? rows.map(card).join('') : '<div class="empty">Keine Übung gefunden.</div>');
    } else $('picks').innerHTML = catTiles(`#add/${pid}/`);
    mountDiagrams($('picks'), byId);
  };
  draw();
  if (!key) $('aq').addEventListener('input', e => { addQ = e.target.value; draw(); });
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
  const go = () => { store.session = S.createSession(spec); save(); location.hash = '#training'; };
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
function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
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
  unmountDiagrams(view);
  const ses = store.session;
  if (!ses) {
    view.innerHTML = `<div class="top"><h1>Training</h1></div><div class="empty"><p class="et">Gerade läuft kein Training.</p><p>Starte einen Plan oder übe eine einzelne Übung.</p><div class="btns"><a class="btn mint" href="#plaene">Zu den Plänen</a><a class="btn ghost" href="#uebungen">Zu den Übungen</a></div></div>`;
    return;
  }
  if (ses.finished) return summaryView(ses);

  const d = byId(ses.items[ses.di].id), it = ses.items[ses.di];
  view.innerHTML = `
    <div class="top"><span class="note" style="margin:0">${esc(ses.name)}</span><button class="icon" id="end" type="button" aria-label="Training beenden">${ICON.x}</button></div>
    <div class="prog">${ses.items.map((x, i) => `<i class="${i < ses.di ? 'done' : i === ses.di ? 'cur' : ''}"></i>`).join('')}</div>
    <div class="meta">Übung ${ses.di + 1} von ${ses.items.length}</div>
    <h1 style="margin-top:4px">${esc(d.n)}</h1>
    ${diagram(d)}
    <div class="timer" aria-live="polite"><div class="phase" id="ph"></div><div class="clock" id="clk"></div><div class="bar"><i id="br"></i></div><div class="note" id="sub" style="margin:8px 0 0"></div></div>
    <div class="ctrl"><button class="icon" id="prev" type="button" aria-label="Vorherige Übung" ${ses.di ? '' : 'disabled'}>${ICON.prev}</button><button class="btn mint" id="main" type="button"></button><button class="icon" id="next" type="button" aria-label="Nächste Übung" ${ses.di < ses.items.length - 1 ? '' : 'disabled'}>${ICON.next}</button></div>
    <button class="btn ghost wide" id="skip" type="button" style="margin-top:10px">Phase überspringen</button>
    ${goalCard(d)}
    <div class="card"><h3>So geht’s</h3><p style="margin:0 0 6px">${esc(d.d)}</p><p class="note" style="margin:0">Tipp: ${esc(d.tip)}</p></div>
    ${levelsCard(d)}`;

  let lastSec = null;
  const update = () => {
    const ph = S.phase(ses, byId), rem = S.remaining(ses, byId), dose = itemDose(d, it);
    const phEl = $('ph'), clk = $('clk'), br = $('br'), sub = $('sub'), main = $('main');
    phEl.classList.toggle('rest', ph.kind === 'rest');
    clk.classList.toggle('small', ses.ready || ph.kind === 'count');
    $('skip').hidden = ses.ready;
    if (ses.ready) {
      phEl.textContent = 'Bereit?';
      clk.textContent = doseLabel(dose);
      br.style.width = '0%';
      sub.textContent = estimate(d, it) + ' min geschätzt';
      main.textContent = 'Los';
      return;
    }
    if (ph.kind === 'count') {
      phEl.textContent = `Serie ${ph.set} von ${ph.sets}`;
      clk.textContent = `${ph.reps} ${ph.unit}`;
      br.style.width = `${((ph.set - 1) / ph.sets) * 100}%`;
      sub.textContent = 'Tippe, wenn die Serie geschafft ist.';
      main.textContent = 'Serie geschafft';
      return;
    }
    phEl.textContent = ph.kind === 'rest' ? 'Pause' : dose.mode === 'free' ? 'Läuft' : `Satz ${ph.set} von ${ph.sets}`;
    clk.textContent = mmss(rem);
    br.style.width = `${(1 - rem / (ph.dur * 1000)) * 100}%`;
    const nxt = ph.kind === 'rest' ? `Gleich: Satz ${ph.set + 1}` : (S.phaseCount(ses, byId) > ses.pi + 1 ? 'Danach Pause' : ses.di + 1 < ses.items.length ? `Danach: ${byId(ses.items[ses.di + 1].id).n}` : 'Letzter Abschnitt');
    sub.textContent = nxt;
    main.textContent = ses.running ? 'Anhalten' : 'Weiter';
    const sec = Math.ceil(rem / 1000);
    if (ses.running && sec !== lastSec && sec <= 3 && sec > 0) beep(660, 90);
    lastSec = sec;
  };

  const handle = r => {
    if (!r) return;
    save();
    if (r === 'phase') { beep(990, 220); update(); }
    if (r === 'drill') { beep(990, 160, 3); lockScreen(false); trainingView(); }
    if (r === 'done') { beep(1180, 200, 3); lockScreen(false); finish(ses); }
  };

  $('main').addEventListener('click', () => {
    unlockAudio();
    const ph = S.phase(ses, byId);
    if (ses.ready) { S.start(ses, byId); lockScreen(true); beep(990, 160); }
    else if (ph.kind === 'count') return handle(S.advance(ses, byId));
    else if (ses.running) { S.pause(ses, byId); lockScreen(false); }
    else { S.start(ses, byId); lockScreen(true); }
    save(); update();
  });
  $('skip').addEventListener('click', () => { unlockAudio(); handle(S.advance(ses, byId)); });
  $('prev').addEventListener('click', () => { S.gotoDrill(ses, ses.di - 1); save(); lockScreen(false); trainingView(); });
  $('next').addEventListener('click', () => { S.gotoDrill(ses, ses.di + 1); save(); lockScreen(false); trainingView(); });
  $('end').addEventListener('click', () => {
    S.pause(ses, byId); save(); update();
    openSheet('Training beenden?', `<button class="opt" type="button" data-c="save">Beenden und im Verlauf speichern</button><button class="opt" type="button" data-c="drop" style="color:var(--b)">Beenden ohne Speichern</button><button class="opt" type="button" data-c="no">Weiter trainieren</button>`, e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      closeSheet();
      if (b.dataset.c === 'save') finish(ses);
      if (b.dataset.c === 'drop') { store.session = null; save(); lockScreen(false); location.hash = '#plaene'; }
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
  return () => clearInterval(trainTimer);
}

function finish(ses) {
  ses.finished = true;
  ses.running = false;
  if (!ses.logged) {
    ses.logged = true;
    logSession({ name: ses.name, mins: Math.max(1, Math.round(ses.workedMs / 60000)), drills: ses.di + 1 });
  }
  save();
  if (location.hash === '#training') route(); else location.hash = '#training';
}

function summaryView(ses) {
  const mins = Math.max(1, Math.round(ses.workedMs / 60000));
  view.innerHTML = `
    <div class="top"><h1>Geschafft!</h1></div>
    <div class="card summary"><div class="done-big">${mins} min</div><p class="note">aktive Trainingszeit</p><p class="sname">${esc(ses.name)}</p><p class="note">${ses.di + 1} von ${nU(ses.items.length)}</p></div>
    <div class="btns"><button class="btn mint" id="fin" type="button">Fertig</button>${ses.pid && getPlan(ses.pid) ? `<button class="btn ghost" id="again" type="button">Plan nochmal</button>` : ''}</div>`;
  $('fin').addEventListener('click', () => { store.session = null; save(); location.hash = '#plaene'; });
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
  const r = key === 'uebung' ? drillView(arg) : key === 'kategorie' ? categoryView(arg) : key === 'plaene' ? plansView() : key === 'plan' ? planView(arg) : key === 'add' ? addView(arg, arg2) : key === 'training' ? trainingView() : categoriesView();
  if (typeof r === 'function') leave = r;
  mountDiagrams(view, byId);
}
addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
