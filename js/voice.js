// Ansagen aus fertigen Sprachaufnahmen (audio/stimme.bin, erzeugt mit tools/stimme.py).
// stimme.json nennt für jede Ansage Anfang und Länge in der Datei. Läuft auch offline.
let files = null, src = [], timer = null, turn = 0;
const clips = new Map();

export function loadVoice() {
  files = files || Promise.all([
    fetch('audio/stimme.json').then(r => r.json()),
    fetch('audio/stimme.bin').then(r => r.arrayBuffer()),
  ]).catch(() => { files = null; return null; });
  return files;
}

async function clip(ac, key) {
  if (clips.has(key)) return clips.get(key);
  const f = await loadVoice();
  if (!f || !f[0][key]) return null; // z. B. neue Übung ohne Aufnahme: wird ausgelassen
  const [from, len] = f[0][key];
  const buf = await ac.decodeAudioData(f[1].slice(from, from + len));
  clips.set(key, buf);
  return buf;
}

export function hush() {
  turn++; clearTimeout(timer);
  src.forEach(s => { try { s.stop(); } catch { /* schon zu Ende */ } });
  src = [];
}

// spielt die Ansagen nacheinander ab, wait ms nach dem Signalton
export function say(ac, keys, wait = 450) {
  if (!ac) return;
  hush();
  const mine = turn, ready = Promise.all(keys.map(k => clip(ac, k).catch(() => null)));
  timer = setTimeout(async () => {
    const list = (await ready).filter(Boolean);
    if (mine !== turn) return;
    let at = ac.currentTime + 0.02;
    for (const buf of list) {
      const s = ac.createBufferSource();
      s.buffer = buf; s.connect(ac.destination); s.start(at);
      at += buf.duration + 0.12; src.push(s);
    }
  }, wait);
}
