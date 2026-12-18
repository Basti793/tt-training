// Alles, was die App sich merkt, liegt lokal im Browser (localStorage) auf dem Gerät.
import { D } from './data.js';
import { estimate } from './dose.js';

const KEY = 'tt-trainer-v1';
const blank = () => ({ favs: [], plans: [], history: [], session: null, goals: [], mins: 45 });

export const byId = id => D.find(d => d.id === id);

export const store = (() => {
  let s;
  try { s = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { s = blank(); }
  s.goals = []; // Ziele beim Öffnen der App nie vorauswählen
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

export function newPlan(name, ids = []) {
  const plan = { id: uid(), name, items: ids.map(id => ({ id })), created: Date.now() };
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

// Plan aus bis zu drei Zielen (Kategorien) und einer Zielzeit zusammenstellen
export function generate(goals, mins) {
  const cats = goals.length ? goals : ['vh', 'rh', 'bw'];
  const pools = cats.map(c => D.filter(d => d.c === c).sort(() => Math.random() - 0.5));
  const out = [];
  let tot = 0, k = 0, miss = 0;
  while (miss < cats.length) {
    const pool = pools[k % cats.length]; k++;
    const i = pool.findIndex(d => tot + estimate(d) <= mins + 2);
    if (i < 0) { miss++; continue; }
    miss = 0;
    const d = pool.splice(i, 1)[0];
    out.push(d.id); tot += estimate(d);
  }
  return out.sort((a, b) => 'EFL'.indexOf(byId(a).l) - 'EFL'.indexOf(byId(b).l));
}

export function logSession(entry) {
  store.history.unshift({ ...entry, at: Date.now() });
  store.history = store.history.slice(0, 100);
  save();
}
