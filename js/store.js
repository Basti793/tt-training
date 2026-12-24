// Alles, was die App sich merkt, liegt lokal im Browser (localStorage) auf dem Gerät.
import { D } from './data.js';
import { estimate, itemDose } from './dose.js';

const KEY = 'tt-trainer-v1';
const blank = () => ({ favs: [], plans: [], history: [], session: null, goals: [], mins: 45, lvl: '', mit: '', voice: true, people: [], who: 'ich', res: [], steps: {} });

export const byId = id => D.find(d => d.id === id);

export const store = (() => {
  let s;
  try { s = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { s = blank(); }
  s.goals = []; s.lvl = ''; s.mit = ''; // Auswahl beim Öffnen der App nie vorbelegen
  return s;
})();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* Speicher voll oder gesperrt: App läuft trotzdem weiter */ }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function toggleFav(id) {
  store.favs = store.favs.includes(id) ? store.favs.filter(x => x !== id) : store.favs.concat(id);
  save();
}

export const planMinutes = plan => plan.items.reduce((a, it) => a + (byId(it.id) ? estimate(byId(it.id), it) : 0), 0);

export function newPlan(name, items = [], extra = {}) {
  const plan = { id: uid(), name, items, ...extra, created: Date.now() };
  store.plans.unshift(plan);
  save();
  return plan;
}

export const getPlan = pid => store.plans.find(p => p.id === pid);

export function deletePlan(pid) {
  store.plans = store.plans.filter(p => p.id !== pid);
  if (store.session && store.session.pid === pid) store.session = null;
  save();
}

// Passt die Übung zu Niveau (genau) und Trainingspartner? Leer = egal.
export const fits = (d, lvl, mit) => (!lvl || d.l === lvl) && (!mit || d.t.includes(mit));

// Plan aus Zielen (Kategorien), Dauer, höchstem Niveau und Trainingspartner:
// Einspielen, Hauptteil von leicht nach schwer, ab 45 min zum Schluss ein Spiel.
export function generate(goals, mins, lvl = '', mit = '') {
  const RANK = 'EFL', rank = d => RANK.indexOf(d.l);
  const ok = d => (!lvl || rank(d) <= RANK.indexOf(lvl)) && fits(d, '', mit);
  const alone = mit && mit !== 'P' && mit !== 'G';
  const item = (d, x = {}) => ({ id: d.id, ...(d.swap && alone ? { swap: false } : {}), ...x });
  const cost = it => estimate(byId(it.id), it);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const kids = goals.every(g => g === 'ki');

  let warm;
  if (kids) warm = [item(byId('ki2'))];
  else {
    warm = ['vh1', 'rh1'].map(byId).filter(d => fits(d, '', mit)).map(d => item(d, { sets: mins >= 60 ? 2 : 1 }));
    if (!warm.length) warm = [item(byId('bw10'), { sets: 4 })];
  }
  let end = [];
  if (mins >= 45 && !goals.includes('sf')) {
    const games = kids ? (!mit || mit === 'G' ? [byId('ki15')] : []) : D.filter(d => d.c === 'sf' && ok(d) && d.t.includes(mit || 'P') && estimate(d) <= 11);
    if (games.length) end = [item(pick(games))];
  }

  const used = new Set([...warm, ...end].map(it => it.id));
  const pools = goals.map(c => D.filter(d => d.c === c && ok(d) && !used.has(d.id)).sort(() => Math.random() - 0.5));
  const main = [];
  let tot = [...warm, ...end].reduce((a, it) => a + cost(it), 0), k = 0, miss = 0;
  while (miss < pools.length) {
    const pool = pools[k++ % pools.length];
    const i = pool.findIndex(d => tot + cost(item(d)) <= mins + 2);
    if (i < 0) { miss++; continue; }
    miss = 0;
    const it = item(pool.splice(i, 1)[0]);
    main.push(it); tot += cost(it);
  }
  if (!main.length) return null;

  // Reichen die passenden Übungen nicht für die Zeit, bekommen sie mehr Sätze (höchstens doppelt so viele und 20 min je Übung)
  for (let grew = true; grew && tot < mins - 2;) {
    grew = false;
    for (const it of main) {
      const d = byId(it.id), base = itemDose(d), cur = itemDose(d, it), before = cost(it);
      const more = base.mode === 'free' ? { ...it, min: cur.min + 1 } : { ...it, sets: cur.sets + 1 };
      if (base.mode === 'free' ? more.min > base.min * 1.5 : more.sets > base.sets * 2) continue;
      if (tot - before + cost(more) > mins + 2 || cost(more) > 20) continue;
      Object.assign(it, more); tot += cost(it) - before; grew = true;
      if (tot >= mins - 2) break;
    }
  }
  main.sort((a, b) => rank(byId(a.id)) - rank(byId(b.id)));
  return { items: [...warm, ...main, ...end], tot };
}

export function logSession(entry) {
  store.history.unshift({ ...entry, at: Date.now() });
  store.history = store.history.slice(0, 500);
  save();
}

// ---------- Personen und Fortschritt ----------
export const people = () => [{ id: 'ich', name: 'Ich' }, ...store.people];
export const who = () => people().find(p => p.id === store.who) || people()[0];

export function addPerson(name) {
  const p = { id: uid(), name };
  store.people.push(p); store.who = p.id; save();
  return p;
}

export function removePerson(id) {
  store.people = store.people.filter(p => p.id !== id);
  store.res = store.res.filter(r => r.p !== id);
  delete store.steps[id];
  if (store.who === id) store.who = 'ich';
  save();
}

// Ergebnisse, neuestes zuerst. v = Zahl bzw. 1/0 bei „geschafft / noch nicht“
export function addResult(d, v, p = store.who) {
  store.res.unshift({ id: uid(), p, d, v, at: Date.now() });
  store.res = store.res.slice(0, 3000);
  save();
}
export function removeResult(id) { store.res = store.res.filter(r => r.id !== id); save(); }
export const results = (d, p = store.who) => store.res.filter(r => r.p === p && r.d === d);
export const passed = (drill, v) => (drill.g === 1 ? v === 1 : v >= drill.g[0]);

export const stepsOf = (d, p = store.who) => (store.steps[p] || {})[d] || [];
export function toggleStep(d, i, p = store.who) {
  const mine = (store.steps[p] = store.steps[p] || {}), cur = mine[d] || [];
  mine[d] = cur.includes(i) ? cur.filter(x => x !== i) : cur.concat(i);
  if (!mine[d].length) delete mine[d];
  save();
}

// ---------- Pläne teilen: kurzer Text-Code, enthält nur Name und Übungen ----------
const CODE = 'TT1:';
export function planCode(plan) {
  const items = plan.items.map(({ id, sets, min, swap }) => ({ id, sets, min, swap: swap === false ? false : undefined }));
  const bytes = new TextEncoder().encode(JSON.stringify({ n: plan.name, i: items }));
  return CODE + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const clamp = (v, max) => (Number.isFinite(v) ? Math.max(1, Math.min(max, Math.round(v))) : undefined);
// liest einen Code auch aus einer ganzen Nachricht heraus; null, wenn er nicht lesbar ist
export function readPlanCode(text) {
  try {
    const raw = /TT1:([\w-]+)/.exec(text)[1].replace(/-/g, '+').replace(/_/g, '/');
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw), c => c.charCodeAt(0))));
    const all = o.i.slice(0, 60), items = all.filter(it => byId(it.id)).map(it => {
      const x = { id: it.id };
      if (clamp(it.sets, 20)) x.sets = clamp(it.sets, 20);
      if (clamp(it.min, 60)) x.min = clamp(it.min, 60);
      if (it.swap === false) x.swap = false;
      return x;
    });
    return items.length ? { name: String(o.n || 'Plan').slice(0, 60), items, missing: all.length - items.length } : null;
  } catch { return null; }
}
