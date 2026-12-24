// Darstellung einer Übung als Folge kleiner Tischplatten (ein Schlagwechsel pro Platte)
// und die Animation: Linie zeichnet sich mit dem Ball, Nummern erscheinen mit ihrem Schlag.

const X = { A: { fh: 118, mid: 75, bh: 32, out: 158 }, B: { fh: 32, mid: 75, bh: 118, out: 158 } };
const Y = { A: { k: 162, h: 200, l: 240, e: 262, o: 294 }, B: { k: 108, h: 70, l: 30, e: 8, o: -7 } };
export const COL = { A: '#4fe3c1', B: '#ff8a65' };
const R = 11;
const r1 = v => Math.round(v * 10) / 10;
const same = (a, b) => a.x === b.x && a.y === b.y;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const P = s => {
  const m = /^(A|B)(fh|mid|bh|out)(?:-([khleo]))?$/.exec(s);
  return { p: m[1], x: X[m[1]][m[2]], y: Y[m[1]][m[3] || 'l'] };
};

// Schlagseite für Rechtshänder: '' = unbestimmt (Aufschlag, Ball rollen …), 'VR' = VH oder RH
function handOf(dr, s, d) {
  const m = /^(VH|RH)\b(?! oder)/.exec(s.txt);
  if (m) return m[1];
  if (dr.c === 'ki' || s.a.y === Y.A.e) return '';
  if (s.a.x === X.A.mid) return d || /oder (VH|RH)/.test(s.txt) ? 'VR' : 'VH';
  return s.a.x > X.A.mid ? 'VH' : 'RH';
}
// Standposition: VH-Ball rechts neben dem Körper, RH-Ball links davor
const STAND = { VH: -16, RH: 13, VR: -8, '': 0 };
const FY = 288;

// Geometrie einer Übung. pick[i] wählt bei unregelmäßigen Schlägen das Ziel (0 = das erste)
export function layout(dr, pick = []) {
  let prev = P(dr.st), n = 0;
  const out = dr.s.map(([to, txt, f = {}], i) => {
    const a = f.f ? P(f.f) : prev, opts = [to, ...(f.alt || [])];
    let z = opts[pick[i] || 0];
    if (f.dep) z = to.replace(/-k$/, '') + (prev.y === Y.A.k ? '-k' : ''); // Antwort so kurz oder lang wie der Ball davor
    const b = P(z);
    prev = b;
    return { a, b, txt, p: f.m ? 'A' : a.p, m: !!f.m, d: !!f.d, alt: opts.length > 1 ? opts.map(P) : [] };
  });
  if (!out.length) return out; // Übung mit Zeichnung statt Tisch
  out.forEach(s => { if (!s.m) s.num = ++n; });
  let pan = 0, cnt = 0;
  out.forEach((s, i) => {
    const prev = out[i - 1];
    if (i && (s.m !== prev.m || (!s.m && (cnt === 2 || (cnt === 1 && same(prev.a, s.a)))))) { pan++; cnt = 0; }
    s.pan = pan; if (!s.m) cnt++;
  });
  out.forEach(s => {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, ox = -uy * 3, oy = ux * 3;
    const g0 = s.num ? R + 3 : 3;
    const onCone = (dr.cones || []).some(c => same(P(c), s.b));
    const g1 = out.some(q => q.pan === s.pan && q.num && same(q.a, s.b)) ? R + 5 : onCone ? 13 : 5;
    s.s0 = { x: s.a.x + ox + ux * g0, y: s.a.y + oy + uy * g0 };
    s.s1 = { x: s.b.x + ox - ux * g1, y: s.b.y + oy - uy * g1 };
  });
  // Laufweg: von der Position beim letzten eigenen Schlag zu diesem
  const mine = out.filter(s => s.p === 'A' && !s.m);
  mine.forEach(s => { s.hand = handOf(dr, s, s.d); s.x1 = s.a.x + STAND[s.hand]; });
  const loops = out[0].p === 'B' && !out.at(-1).d && !out.some(s => /aufschlag/i.test(s.txt));
  mine.forEach((s, k) => { s.x0 = k ? mine[k - 1].x1 : loops ? mine.at(-1).x1 : s.x1; });
  return out;
}

const cache = new Map();
export function strokes(dr) {
  if (!cache.has(dr.id)) cache.set(dr.id, layout(dr));
  return cache.get(dr.id);
}
const random = dr => dr.s.some(s => s[2] && s[2].alt);

export const strokeCount = dr => strokes(dr).filter(s => !s.m).length;

const TBL_NONET = `<rect x="0" y="0" width="150" height="270" rx="3" fill="var(--tab)" stroke="var(--line)" stroke-width="2.5"/><line x1="75" y1="0" x2="75" y2="270" stroke="var(--line)" stroke-width="1" opacity=".45"/><line x1="0" y1="135" x2="150" y2="135" stroke="var(--line)" stroke-width="1" opacity=".45"/>`;
const TBL = `<rect x="0" y="0" width="150" height="270" rx="3" fill="var(--tab)" stroke="var(--line)" stroke-width="2.5"/><line x1="75" y1="0" x2="75" y2="270" stroke="var(--line)" stroke-width="1" opacity=".45"/><line x1="-8" y1="135" x2="158" y2="135" stroke="#93a8cf" stroke-width="3" stroke-dasharray="7 5"/>`;

function badge(s) {
  if (!s.num) return `<circle data-n="${s.i}" cx="${s.a.x}" cy="${s.a.y}" r="5" fill="${COL[s.p]}"/>`;
  return `<g class="nm" data-n="${s.i}"><circle cx="${s.a.x}" cy="${s.a.y}" r="${R}" fill="${COL[s.p]}" stroke="#0a1631" stroke-width="2.5"/><text x="${s.a.x}" y="${s.a.y + 5}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#081a33" font-family="Barlow,sans-serif">${s.num}</text></g>`;
}

// Du von oben: Körper mit Schläger auf der Schlagseite
function player(hand) {
  const rh = hand === 'RH', r = rh ? -13 : 15;
  return `<line x1="${rh ? -4 : 5}" y1="-3" x2="${r}" y2="-8" stroke="#d9b382" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="${r}" cy="-10" rx="5" ry="6" fill="#e0574b" stroke="#0a1631" stroke-width="1"/><circle r="8" fill="${COL.A}" stroke="#0a1631" stroke-width="1.5"/>`;
}
function figure(s) {
  const right = s.x1 < 75, tx = right ? (s.hand === 'RH' ? 12 : 24) : (s.hand === 'RH' ? -22 : -12);
  const tag = s.hand ? `<text x="${tx}" y="7" text-anchor="${right ? 'start' : 'end'}" font-size="18" font-weight="700" fill="#eef3ff" font-family="Barlow Condensed,Barlow,sans-serif">${s.hand === 'VR' ? 'VH/RH' : s.hand}</text>` : '';
  const way = Math.abs(s.x1 - s.x0) > 12 ? `<line class="way" x1="${s.x0}" y1="304" x2="${s.x1}" y2="304" stroke="${COL.A}" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round" marker-end="url(#arA)"/>` : '';
  return `<g class="me" data-f="${s.i}">${way}<g class="body" transform="translate(${s.x1} ${FY})">${player(s.hand)}${tag}</g></g>`;
}

// HTML der Platten. opts.first: nur die erste Platte (Vorschau in Listen), opts.labels: Schlagnamen anzeigen
export function panelsHTML(dr, opts = {}) {
  const S = (opts.S || strokes(dr)).map((s, i) => ({ ...s, i }));
  const np = opts.first ? 1 : S[S.length - 1].pan + 1;
  let html = '';
  for (let p = 0; p < np; p++) {
    const ss = S.filter(s => s.pan === p);
    const tops = ss.filter(s => s.p === 'B' && !s.m).map(s => s.txt), bots = ss.filter(s => s.p === 'A' && s.txt).map(s => s.txt);
    const cones = (dr.cones || []).map(c => { const q = P(c); return `<path d="M${q.x - 7} ${q.y + 6}L${q.x} ${q.y - 8}L${q.x + 7} ${q.y + 6}Z" fill="var(--cone)"/>`; }).join('');
    const lines = ss.map(s => {
      const col = COL[s.p], mk = ` marker-end="url(#ar${s.p})"`, dash = s.m ? ' stroke-dasharray="2 6"' : s.d ? ' stroke-dasharray="7 5"' : '';
      const alt = s.alt.map(z => `<line x1="${s.a.x}" y1="${s.a.y}" x2="${z.x}" y2="${z.y}" stroke="${col}" stroke-width="2.2" stroke-dasharray="5 5" opacity=".7"/>`).join('');
      return `<g class="st" data-i="${s.i}">${alt}<line class="ln" x1="${r1(s.s0.x)}" y1="${r1(s.s0.y)}" x2="${r1(s.s1.x)}" y2="${r1(s.s1.y)}" stroke="${col}" stroke-width="3" stroke-linecap="round"${dash}${mk}/></g>`;
    }).join('');
    const walk = ss.some(s => s.m);
    const me = opts.first ? '' : ss.filter(s => s.hand !== undefined).map(figure).join('');
    const mover = walk ? `<g class="ball" style="display:none">${player('VH')}</g>` : '<g class="ball" style="display:none"><circle r="5" fill="#fff" stroke="#081a33" stroke-width="1.2"/></g>';
    const svg = `<svg viewBox="-12 -12 174 ${opts.first ? 294 : 324}" role="img" aria-label="${esc(dr.n)}, Schlagwechsel ${p + 1}">${dr.nonet ? TBL_NONET : TBL}${cones}${lines}${ss.map(badge).join('')}${me}${mover}</svg>`;
    html += opts.labels === false ? `<figure class="pn">${svg}</figure>` : `<figure class="pn"><figcaption class="t"><span>${esc(tops.join(' / '))}</span></figcaption>${svg}<figcaption class="u"><span>${esc(bots.join(' / '))}</span></figcaption></figure>`;
  }
  return html;
}

export const panelCols = dr => { const n = strokes(dr).at(-1).pan + 1; return n > 4 ? 3 : n; };

// ---------- Zeichnungen für Übungen abseits des Tisches (Kinder & Einsteiger) ----------
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BG = '<rect x="0" y="0" width="174" height="294" rx="10" fill="var(--tab)"/>';
const FLOOR = '<line x1="10" y1="272" x2="164" y2="272" stroke="#93a8cf" stroke-width="3" stroke-linecap="round"/>';
// Schläger von der Seite: Belag rot, Griff hell; (x,y) = Mitte des Blatts
const racketSide = (x, y) => `<rect x="${x + 34}" y="${y - 5}" width="38" height="10" rx="4" fill="#d9b382"/><rect x="${x - 36}" y="${y - 4}" width="72" height="8" rx="4" fill="#e0574b" stroke="#0a1631" stroke-width="1.5"/>`;
const ball = (cx, cy, cls = '') => `<circle class="${cls}" cx="${cx}" cy="${cy}" r="7" fill="#fff" stroke="#081a33" stroke-width="1.2"/>`;
const motion = (path, dur) => (still ? '' : `<animateMotion dur="${dur}s" repeatCount="indefinite" path="${path}"/>`);

const ILL = {
  tippen: () => `${BG}${FLOOR}<line x1="40" y1="110" x2="40" y2="186" stroke="var(--mute)" stroke-dasharray="4 4"/><text x="34" y="152" text-anchor="end" font-size="13" fill="var(--mute)" font-family="Barlow,sans-serif" transform="rotate(-90 34 152)">ca. 20 cm</text>${racketSide(87, 200)}<g class="${still ? '' : 'ib-tip'}">${ball(87, 189)}</g>`,
  hoch: () => `${BG}${FLOOR}<path d="M87 60 v120" stroke="var(--mute)" stroke-dasharray="4 5"/><text x="98" y="74" font-size="15" fill="var(--cone)" font-family="Barlow,sans-serif" font-weight="700">klatsch!</text>${racketSide(87, 200)}<g class="${still ? '' : 'ib-hoch'}">${ball(87, 189)}</g>`,
  prellen: () => `${BG}${FLOOR}${racketSide(87, 110)}<g class="${still ? '' : 'ib-prell'}">${ball(87, 125)}</g>`,
  timing: () => {
    // Seitenansicht: Hand lässt Ball fallen, er springt auf dem Tisch auf und wird am höchsten Punkt getroffen
    const path = 'M84 86 L84 222 Q87 175 92 152 L172 104';
    return `${BG}<rect x="10" y="229" width="154" height="8" rx="2" fill="#2a63c9" stroke="var(--line)" stroke-width="2"/><rect x="22" y="237" width="6" height="35" fill="#56709d"/><rect x="146" y="237" width="6" height="35" fill="#56709d"/>${FLOOR}
      <rect x="66" y="48" width="36" height="20" rx="9" fill="#f2c7a5"/>${[69, 77, 85, 93].map(x => `<rect x="${x}" y="60" width="7" height="17" rx="3.5" fill="#f2c7a5" stroke="#d9a989" stroke-width="1"/>`).join('')}
      <path d="M84 96 V220" stroke="var(--mute)" stroke-dasharray="3 5"/><path d="M86 220 Q88 178 92 154" fill="none" stroke="var(--mute)" stroke-dasharray="3 5"/>
      <text x="96" y="220" font-size="15" font-weight="700" fill="var(--b)" font-family="Barlow,sans-serif">Tick</text>
      <circle cx="92" cy="152" r="13" fill="none" stroke="var(--cone)" stroke-width="2.5" stroke-dasharray="4 3"/>
      <text x="110" y="132" font-size="16" font-weight="700" fill="var(--cone)" font-family="Barlow,sans-serif">Jetzt!</text>
      <text x="110" y="150" font-size="15" font-weight="700" fill="var(--cone)" font-family="Barlow,sans-serif">Tack</text>
      <g transform="rotate(90 70 150)">${racketSide(70, 150)}</g>
      <circle r="6" fill="#fff" stroke="#081a33" cx="${still ? 92 : 0}" cy="${still ? 152 : 0}">${motion(path, 2.2)}</circle>`;
  },
  slalom: () => {
    const cones = [60, 110, 160, 210].map((y, i) => `<path d="M${87 - 8} ${y + 7}L87 ${y - 9}L${87 + 8} ${y + 7}Z" fill="var(--cone)"/>`).join('');
    const path = 'M87 268 C 140 250 140 230 87 210 S 34 180 87 160 S 140 130 87 110 S 34 80 87 60 S 140 25 120 18';
    return `${BG}<path d="${path}" fill="none" stroke="var(--a)" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>${cones}
      <g><circle r="12" fill="#e0574b" stroke="#0a1631" stroke-width="1.5" cx="${still ? 87 : 0}" cy="${still ? 268 : 0}">${motion(path, 6)}</circle><circle r="5" fill="#fff" cx="${still ? 87 : 0}" cy="${still ? 268 : 0}">${motion(path, 6)}</circle></g>`;
  },
  ziele: () => {
    const hoops = [[70, '1 m'], [108, '2 m'], [146, '3 m']].map(([x, l]) => `<ellipse cx="${x}" cy="266" rx="14" ry="4.5" fill="none" stroke="var(--cone)" stroke-width="3"/><text x="${x}" y="289" text-anchor="middle" font-size="12" fill="var(--mute)" font-family="Barlow,sans-serif">${l}</text>`).join('');
    const arcs = [70, 108, 146].map(x => `M38 186 Q ${(38 + x) / 2} ${150 - (x - 38) * 0.9} ${x} 262`);
    return `${BG}${FLOOR}<g transform="rotate(90 26 186)">${racketSide(26, 186)}</g>${arcs.map(a => `<path d="${a}" fill="none" stroke="var(--b)" stroke-width="2" stroke-dasharray="5 5" opacity=".75"/>`).join('')}${hoops}
      <circle r="6" fill="#fff" stroke="#081a33" cx="${still ? 108 : 0}" cy="${still ? 262 : 0}">${motion(arcs[1], 1.6)}</circle>`;
  },
};

export function illHTML(dr) {
  const f = ILL[dr.ill] || ILL.tippen;
  return `<figure class="pn"><svg viewBox="0 0 174 294" role="img" aria-label="${esc(dr.n)}">${f()}</svg></figure>`;
}

// Vorschau für Listen: Zeichnung oder erste Platte
export const previewHTML = dr => (dr.ill ? illHTML(dr) : panelsHTML(dr, { first: true, labels: false }));

// ---------- Animation ----------
const T = 1.25, F = 0.95, END = 1.8;
export class Dia {
  constructor(root, dr) { this.root = root; this.dr = dr; this.pick = []; this.t = 0; this.load(strokes(dr)); }
  load(S) {
    const q = s => this.root.querySelector(s);
    this.S = S; this.cur = -2;
    this.gs = S.map((s, i) => q(`.st[data-i="${i}"]`));
    this.ns = S.map((s, i) => q(`[data-n="${i}"]`));
    this.me = S.map((s, i) => q(`[data-f="${i}"]`));
    this.ln = this.gs.map(g => g.querySelector('.ln'));
    this.balls = [...this.root.querySelectorAll('.ball')];
  }
  // unregelmäßige Bälle: in jeder Runde andere Ziele, nie zweimal dieselbe Runde nacheinander
  shuffle() {
    if (!random(this.dr)) return;
    const old = this.pick.join();
    do this.pick = this.dr.s.map(s => (s[2] && s[2].alt ? Math.floor(Math.random() * (s[2].alt.length + 1)) : 0));
    while (this.pick.join() === (old || this.dr.s.map(() => 0).join()));
    const S = layout(this.dr, this.pick);
    this.root.innerHTML = panelsHTML(this.dr, { S });
    this.load(S);
  }
  total() { return this.S.length * T + END; }
  tick(dt) {
    this.t += dt;
    if (this.t >= this.total()) { this.t = 0; this.shuffle(); }
    this.render();
  }
  render() {
    const n = this.S.length, i = Math.min(n, Math.floor(this.t / T));
    if (i !== this.cur) {
      this.cur = i;
      this.ns.forEach((g, k) => g.classList.toggle('hid', k > i));
      this.gs.forEach((g, k) => { g.classList.toggle('fut', k > i); const s = this.S[k]; this.ln[k].setAttribute('x2', r1(s.s1.x)); this.ln[k].setAttribute('y2', r1(s.s1.y)); });
      if (i < n || !this.S[n - 1].m) this.balls.forEach(b => (b.style.display = 'none'));
    }
    // Du läufst schon los, während der Ball noch zu dir unterwegs ist
    this.me.forEach((g, k) => {
      if (!g) return;
      const s = this.S[k], q = k ? (this.t - (k - 1) * T) / F : 1, e = Math.max(0, Math.min(1, q));
      g.classList.toggle('fut', q < 0);
      g.querySelector('.body').setAttribute('transform', `translate(${r1(s.x0 + (s.x1 - s.x0) * e * e * (3 - 2 * e))} ${FY})`);
    });
    if (i >= n) return;
    const s = this.S[i], p = Math.min(1, (this.t - i * T) / F), ball = this.balls[s.pan];
    const x = s.s0.x + (s.s1.x - s.s0.x) * p, y = s.s0.y + (s.s1.y - s.s0.y) * p;
    this.ln[i].setAttribute('x2', r1(x)); this.ln[i].setAttribute('y2', r1(y));
    if (p < 1 || s.m) { ball.style.display = ''; ball.setAttribute('transform', `translate(${r1(x)} ${r1(y)}) scale(${s.m ? 1 : r1(1 + Math.sin(Math.PI * p) * 0.44)})`); }
    else ball.style.display = 'none';
  }
  reset() { this.t = 0; this.cur = -2; this.render(); }
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = new Set(), dias = new Map();
const io = reduce ? null : new IntersectionObserver(es => es.forEach(e => {
  const d = dias.get(e.target); if (!d) return;
  if (e.isIntersecting) live.add(d); else live.delete(d);
}));
let last = 0, running = false;
function loop(ts) {
  const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
  live.forEach(d => d.tick(dt));
  requestAnimationFrame(loop);
}

// alle animierbaren Platten-Container in box starten; drills: id -> Übung
export function mountDiagrams(box, byId) {
  box.querySelectorAll('.panels[data-anim]:not([data-m])').forEach(el => {
    el.dataset.m = 1;
    const d = new Dia(el, byId(el.dataset.id));
    dias.set(el, d);
    if (io) io.observe(el);
  });
  if (!reduce && !running) { running = true; requestAnimationFrame(loop); }
}

export function unmountDiagrams(box) {
  box.querySelectorAll('.panels[data-m]').forEach(el => {
    const d = dias.get(el); if (d) live.delete(d);
    if (io) io.unobserve(el);
    dias.delete(el);
  });
}

export function restart(el) { const d = dias.get(el); if (d) { d.reset(); live.add(d); } }
