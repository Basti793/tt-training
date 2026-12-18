// Ablauf eines Trainings: Übung für Übung, jede in Phasen (Arbeit / Pause / Serie).
// Zeiten laufen über Zeitstempel (endAt), damit der Timer auch nach Sperrbildschirm stimmt.
import { itemDose } from './dose.js';

export function phasesFor(drill, item) {
  const d = itemDose(drill, item), out = [];
  if (d.mode === 'free') return [{ kind: 'work', dur: d.min * 60, set: 1, sets: 1 }];
  for (let i = 1; i <= d.sets; i++) {
    out.push(d.mode === 'time'
      ? { kind: 'work', dur: d.work, set: i, sets: d.sets }
      : { kind: 'count', set: i, sets: d.sets, reps: d.reps, unit: d.unit });
    if (i < d.sets && d.rest) out.push({ kind: 'rest', dur: d.rest, set: i, sets: d.sets });
  }
  return out;
}

export function createSession({ pid = null, name, items }) {
  return { pid, name, items, di: 0, pi: 0, running: false, endAt: null, left: null, ready: true, startedAt: Date.now(), workedMs: 0, finished: false };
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

export function start(ses, byId, now = Date.now()) {
  const ph = phase(ses, byId);
  ses.ready = false;
  ses.running = true;
  ses.endAt = ph.dur ? now + (ses.left ?? ph.dur * 1000) : null;
  ses.left = null;
}

export function pause(ses, byId, now = Date.now()) {
  if (!ses.running) return;
  const ph = phase(ses, byId);
  if (ph.dur) ses.left = Math.max(0, ses.endAt - now);
  ses.running = false;
  ses.endAt = null;
}

// zur nächsten Phase; am Ende einer Übung zur nächsten Übung (wartet dort auf "Los")
// gibt zurück: 'phase' | 'drill' | 'done'
export function advance(ses, byId, now = Date.now()) {
  const ph = phase(ses, byId);
  if (ph.kind === 'work' && ph.dur) ses.workedMs += ph.dur * 1000 - (remaining(ses, byId, now) ?? 0);
  ses.left = null;
  if (ses.pi + 1 < phaseCount(ses, byId)) {
    ses.pi++;
    const next = phase(ses, byId);
    if (ses.running) ses.endAt = next.dur ? now + next.dur * 1000 : null;
    return 'phase';
  }
  ses.running = false; ses.endAt = null;
  if (ses.di + 1 < ses.items.length) { ses.di++; ses.pi = 0; ses.ready = true; return 'drill'; }
  ses.finished = true;
  return 'done';
}

export function gotoDrill(ses, i) {
  ses.di = Math.max(0, Math.min(ses.items.length - 1, i));
  ses.pi = 0; ses.running = false; ses.endAt = null; ses.left = null; ses.ready = true;
}

// prüft, ob die laufende Zeit-Phase abgelaufen ist, und schaltet ggf. weiter
export function tick(ses, byId, now = Date.now()) {
  if (!ses.running) return null;
  const ph = phase(ses, byId);
  if (!ph.dur || ses.endAt > now) return null;
  return advance(ses, byId, ses.endAt);
}
