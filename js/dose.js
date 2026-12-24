// Macht aus dem Dosierungstext einer Übung einen Ablauf für den Trainings-Timer.
// mode 'time':  sets × work Sekunden, dazwischen rest Sekunden Pause
// mode 'count': sets Serien à reps (unit), weiter per Tippen, optional Pause
// swap: danach Rollen tauschen und dasselbe noch einmal (Übung mit swap:1, je Eintrag abschaltbar)
// mode 'free':  ein Block von min Minuten (Spielformen, Ziele ohne feste Zeit)

const DEFAULT_REST = 30;
export const SWAP_TIME = 30;

export function parseDose(drill) {
  const t = drill.dose.replace(/\u00a0/g, ' ');
  const restM = t.match(/(\d+)\s*min Pause/);
  const restS = t.match(/(\d+)\s*s Pause/);
  const rest = restM ? +restM[1] * 60 : restS ? +restS[1] : null;
  let m;

  if ((m = t.match(/(\d+)\s*Formen\s*×\s*je\s*(\d+)\s*min/)))
    return { mode: 'time', sets: +m[1], work: +m[2] * 60, rest: rest ?? DEFAULT_REST };
  if ((m = t.match(/(\d+)\s*×\s*(\d+)\s*min/)))
    return { mode: 'time', sets: +m[1], work: +m[2] * 60, rest: rest ?? DEFAULT_REST };
  if ((m = t.match(/(\d+)\s*×\s*(\d+)\s*s\b/)))
    return { mode: 'time', sets: +m[1], work: +m[2], rest: rest ?? DEFAULT_REST };
  if ((m = t.match(/(\d+)\s*s Belastung/)) && (m = [m[0], m[1], (t.match(/(\d+)\s*Durchgänge/) || [])[1]]) && m[2])
    return { mode: 'time', sets: +m[2], work: +m[1], rest: rest ?? 60 };
  if ((m = t.match(/(\d+)\s*(?:Serien\s*)?×\s*(\d+)\s*(Bälle|Aufschläge)/)))
    return { mode: 'count', sets: +m[1], reps: +m[2], unit: m[3], rest: rest ?? 0 };
  if ((m = t.match(/(\d+)\s*Serien\s*à\s*(?:max\.\s*)?(\d+)\s*([^\s,·]+)/)))
    return { mode: 'count', sets: +m[1], reps: +m[2], unit: m[3], rest: rest ?? 0 };
  if ((m = t.match(/Serien?\s*à\s*(\d+)\s*([^\s,·]+)\s*·\s*(\d+)\s*Serien/)))
    return { mode: 'count', sets: +m[3], reps: +m[1], unit: m[2], rest: rest ?? 0 };
  if ((m = t.match(/(\d+)\s*Durchgänge/)))
    return { mode: 'count', sets: +m[1], reps: 1, unit: 'Durchgang', rest: rest ?? 0 };
  if ((m = t.match(/^(\d+)\s*min\b/)))
    return { mode: 'free', min: +m[1] };
  return { mode: 'free', min: drill.dur };
}

// Ablauf mit vom Nutzer gewählter Satzzahl bzw. Minutenzahl
export function itemDose(drill, item = {}) {
  const d = parseDose(drill);
  d.swap = !!drill.swap && d.mode !== 'free' && item.swap !== false;
  if (d.mode === 'free') return { ...d, min: item.min ?? d.min };
  return { ...d, sets: item.sets ?? d.sets };
}

// geschätzte Minuten inkl. kurzer Wechselzeit
export function estimate(drill, item = {}) {
  const d = itemDose(drill, item);
  if (d.mode === 'free') return d.min;
  if (d.mode === 'time') {
    const block = d.sets * d.work + (d.sets - 1) * d.rest;
    return Math.ceil((d.swap ? 2 * block + SWAP_TIME : block) / 60) + 1;
  }
  const base = parseDose(drill).sets;
  return Math.max(1, Math.round(drill.dur * d.sets / base * (d.swap ? 2 : 1)));
}

export function doseLabel(d) {
  const mmss = s => (s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : s >= 60 ? `${s / 60} min` : `${s} s`);
  if (d.mode === 'free') return `${d.min} min am Stück`;
  const pause = d.rest ? `, ${d.rest < 60 ? d.rest + ' s' : mmss(d.rest)} Pause` : '';
  const both = d.swap ? ' · beide Rollen' : '';
  if (d.mode === 'time') return `${d.sets} × ${d.work < 60 ? d.work + ' s' : mmss(d.work)}${d.sets > 1 ? pause : ''}${both}`;
  return `${d.unit === 'Durchgang' ? `${d.sets} Durchgänge` : `${d.sets} × ${d.reps} ${d.unit}`}${pause}${both}`;
}
