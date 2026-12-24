// Ablauf eines Trainings: Übung für Übung, jede in Phasen (Arbeit / Pause / Serie).
// Zeiten laufen über Zeitstempel (endAt), damit der Timer auch nach Sperrbildschirm stimmt.
import { itemDose, SWAP_TIME } from './dose.js';

export function phasesFor(drill, item) {
  const d = itemDose(drill, item), out = [];
  if (d.mode === 'free') return [{ kind: 'work', dur: d.min * 60, set: 1, sets: 1 }];
  const halves = d.swap ? 2 : 1;
  for (let half = 1; half <= halves; half++) {
    if (half === 2) out.push({ kind: 'swap', dur: SWAP_TIME, half });
    for (let i = 1; i <= d.sets; i++) {
      const base = { set: i, sets: d.sets, half: d.swap ? half : 0 };
      out.push(d.mode === 'time' ? { ...base, kind: 'work', dur: d.work } : { ...base, kind: 'count', reps: d.reps, unit: d.unit });
      if (i < d.sets && d.rest) out.push({ ...base, kind: 'rest', dur: d.rest });
    }
  }
  return out;
}

export function createSession({ pid = null, name, items }) {
  return { pid, name, items, di: 0, pi: 0, running: false, endAt: null, left: null, ready: true, startedAt: Date.now(), workedMs: 0, segAt: null, done: [], finished: false };
}

export const phase = (ses, byId) => phasesFor(byId(ses.items[ses.di].id), ses.items[ses.di])[ses.pi];
export const phaseCount = (ses, byId) => phasesFor(byId(ses.items[ses.di].id), ses.items[ses.di]).length;

// verbleibende Millisekunden der aktuellen Zeit-Phase
export function remaining(ses, byId, now = Date.now()) {
  const ph = phase(ses, byId);
  if (!ph.dur) return null;
  if (ses.running) return Math.max(0, ses.endAt - now);
  return ses.left ?? ph.dur * 1000;
}

// Geübte Zeit gutschreiben: Sätze und Serien zählen, Pausen und Rollenwechsel nicht.
// Eine vergessene Serie zählt höchstens 10 Minuten.
const MAX_COUNT = 10 * 60000;
function book(ses, ph, now) {
  if (!ses.running || ses.segAt == null) return;
  if (ph.kind === 'work' || ph.kind === 'count') {
    const ms = Math.max(0, Math.min(now, ses.endAt ?? ses.segAt + MAX_COUNT) - ses.segAt);
    ses.workedMs += ms;
    ses.done = ses.done || [];
    if (ms > 0 && !ses.done.includes(ses.di)) ses.done.push(ses.di);
  }
  ses.segAt = null;
}

// Vorlauf, damit man vom Handy an den Tisch kommt; danach startet tick() die erste Phase
export const LEAD = 10000;
export function arm(ses, now = Date.now()) { ses.leadAt = now + LEAD; }

export function start(ses, byId, now = Date.now()) {
  const ph = phase(ses, byId);
  ses.ready = false;
  ses.leadAt = null;
  ses.running = true;
  ses.segAt = now;
  ses.endAt = ph.dur ? now + (ses.left ?? ph.dur * 1000) : null;
  ses.left = null;
}

export function pause(ses, byId, now = Date.now()) {
  ses.leadAt = null;
  if (!ses.running) return;
  const ph = phase(ses, byId);
  book(ses, ph, now);
  if (ph.dur) ses.left = Math.max(0, ses.endAt - now);
  ses.running = false;
  ses.endAt = null;
}

// zur nächsten Phase; am Ende einer Übung zur nächsten Übung (wartet dort auf "Los")
// gibt zurück: 'phase' | 'drill' | 'done'
export function advance(ses, byId, now = Date.now()) {
  const ph = phase(ses, byId);
  book(ses, ph, now);
  ses.left = null;
  if (ses.pi + 1 < phaseCount(ses, byId)) {
    ses.pi++;
    const next = phase(ses, byId);
    if (ses.running) { ses.segAt = now; ses.endAt = next.dur ? now + next.dur * 1000 : null; }
    return 'phase';
  }
  ses.running = false; ses.endAt = null;
  if (ses.di + 1 < ses.items.length) { ses.di++; ses.pi = 0; ses.ready = true; return 'drill'; }
  ses.finished = true;
  return 'done';
}

export function gotoDrill(ses, i, byId, now = Date.now()) {
  book(ses, phase(ses, byId), now);
  ses.leadAt = null;
  ses.di = Math.max(0, Math.min(ses.items.length - 1, i));
  ses.pi = 0; ses.running = false; ses.endAt = null; ses.left = null; ses.ready = true;
}

// prüft, ob die laufende Zeit-Phase abgelaufen ist, und schaltet ggf. weiter
export function tick(ses, byId, now = Date.now()) {
  if (ses.leadAt) {
    if (now < ses.leadAt) return null;
    start(ses, byId, ses.leadAt);
    return 'go';
  }
  if (!ses.running) return null;
  const ph = phase(ses, byId);
  if (!ph.dur || ses.endAt > now) return null;
  return advance(ses, byId, ses.endAt);
}
