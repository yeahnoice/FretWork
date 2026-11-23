// Chord shapes across the neck (the CAGED idea), worked out by the app.
//
// For a key, the I chord can be played in five areas of the neck, named after the
// open-chord shape you are really moving up: E, D, C, A and G. For every chord in a
// progression we search that same area for the best playable grip:
//   - the lowest note is the chord's root
//   - it contains the notes that make the chord what it is
//   - strings are next to each other (no muted string in the middle)
//   - no more than four fingers, stretching at most four frets
import { OPEN } from './theory.js';
import { QUALITY } from './progressions.js';

// Where each shape sits, measured from the I chord's root on the low E string.
const SHAPES = [
  { name: 'E', offset: 0 },
  { name: 'D', offset: 2 },
  { name: 'C', offset: 4 },
  { name: 'A', offset: 7 },
  { name: 'G', offset: 9 },
];

/** Five neck areas for a key, ordered up the neck: [{ n, shape, from, to }] */
export function neckPositions(keyPc) {
  const e = (keyPc - 4 + 12) % 12; // root fret on the low E string
  return SHAPES.map((s) => {
    let from = e + s.offset;
    if (from > 12) from -= 12;
    return { shape: s.name, from, to: from + 3 };
  }).sort((a, b) => a.from - b.from).map((p, i) => ({ ...p, n: i + 1 }));
}

// Notes a grip must contain. The 5th is optional on richer chords (guitarists drop it).
function needed(quality) {
  const ints = QUALITY[quality].map((i) => i % 12);
  const must = new Set(ints);
  if (ints.length >= 4) must.delete(7);
  return must;
}

const cache = new Map();
/**
 * Best grip for a chord inside a fret window.
 * Returns { frets: [6 values, -1 = muted, low E first], base, midis } or null.
 */
export function findGrip(rootPc, quality, from, to) {
  const key = rootPc + quality + from;
  if (cache.has(key)) return cache.get(key);
  const tones = new Set(QUALITY[quality].map((i) => (rootPc + i) % 12));
  const must = new Set([...needed(quality)].map((i) => (rootPc + i) % 12));
  const lo = Math.max(0, from - 1), hi = to + 1;
  // Options per string: muted, or any chord tone in the window (open strings near the nut).
  const opts = OPEN.map((open) => {
    const o = [-1];
    if (from <= 2 && tones.has(open % 12)) o.push(0);
    for (let f = Math.max(1, lo); f <= hi; f++) if (tones.has((open + f) % 12)) o.push(f);
    return o;
  });
  let best = null;
  const cur = new Array(6);
  const consider = () => {
    const played = cur.map((f, s) => (f >= 0 ? s : -1)).filter((s) => s >= 0);
    if (played.length < 4) return;
    // Contiguous strings only.
    if (played[played.length - 1] - played[0] + 1 !== played.length) return;
    const notes = played.map((s) => OPEN[s] + cur[s]);
    if (notes[0] % 12 !== rootPc) return; // root in the bass
    const pcs = new Set(notes.map((n) => n % 12));
    for (const m of must) if (!pcs.has(m)) return;
    const fretted = played.map((s) => cur[s]).filter((f) => f > 0);
    const minF = fretted.length ? Math.min(...fretted) : 0;
    const maxF = fretted.length ? Math.max(...fretted) : 0;
    if (maxF - minF > 3) return;
    // Fingers: notes on the lowest fret can be one barre, the rest need a finger each.
    const atMin = fretted.filter((f) => f === minF).length;
    const fingers = fretted.length - (atMin > 1 ? atMin - 1 : 0);
    if (fingers > 4) return;
    // A barre can't have an open string underneath it.
    if (atMin > 1) {
      const onMin = played.filter((s) => cur[s] === minF);
      for (let s = onMin[0]; s <= onMin[onMin.length - 1]; s++) if (cur[s] === 0) return;
    }
    const centre = (from + to) / 2;
    const dist = fretted.reduce((a, f) => a + Math.abs(f - centre), 0) / Math.max(1, fretted.length);
    // Prefer more strings, all chord notes, root also on top, staying in the window, fewer fingers.
    const opens = played.filter((s) => cur[s] === 0).length;
    const nearNut = from <= 2;
    let score = played.length * 3 + pcs.size * 2 - dist * (nearNut ? 1.2 : 2.5) - fingers * 0.5 - (maxF - minF);
    if (nearNut) score += opens * 1.5; // classic open chords ring nicely
    if (opens && maxF >= 4) score -= 4; // open strings mixed with high frets are awkward
    if (notes[notes.length - 1] % 12 === rootPc) score += 0.5;
    if (fretted.some((f) => f < from - 1 || f > to + 1)) score -= 5;
    if (!best || score > best.score) best = { score, frets: cur.slice(), notes };
  };
  const walk = (s) => {
    if (s === 6) { consider(); return; }
    for (const f of opts[s]) { cur[s] = f; walk(s + 1); }
  };
  walk(0);
  let out = null;
  if (best) {
    const fretted = best.frets.filter((f) => f > 0);
    const minF = fretted.length ? Math.min(...fretted) : 1;
    const maxF = fretted.length ? Math.max(...fretted) : 1;
    const base = maxF <= 4 ? 1 : minF;
    out = { frets: best.frets, base, midis: best.notes };
  }
  cache.set(key, out);
  return out;
}

/* ---------- Drawing a chord box ---------- */
const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs, text) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}
/** A standard chord diagram: strings vertical (low E on the left), nut at the top. */
export function chordBox(grip, open = OPEN) {
  const W = 96, H = 118, left = 18, top = 22, gap = 13, fh = 18, frets = 5;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chord-diagram', width: W, height: H });
  const showNut = grip.base === 1;
  for (let s = 0; s < 6; s++) svg.appendChild(el('line', { x1: left + s * gap, x2: left + s * gap, y1: top, y2: top + fh * frets, class: 'cd-string' }));
  for (let f = 0; f <= frets; f++) svg.appendChild(el('line', { x1: left, x2: left + gap * 5, y1: top + f * fh, y2: top + f * fh, class: f === 0 && showNut ? 'cd-nut' : 'cd-fret' }));
  if (!showNut) svg.appendChild(el('text', { x: left - 6, y: top + fh * 0.7, class: 'cd-base', 'text-anchor': 'end' }, String(grip.base)));
  // Barre: the lowest fret used on 3+ strings, drawn as a bar.
  const fretted = grip.frets.map((f, s) => ({ f, s })).filter((x) => x.f > 0);
  const minF = Math.min(...fretted.map((x) => x.f));
  const atMin = fretted.filter((x) => x.f === minF);
  if (atMin.length >= 2 && atMin[atMin.length - 1].s - atMin[0].s >= 2) {
    const s0 = atMin[0].s, s1 = atMin[atMin.length - 1].s;
    const y = top + (minF - grip.base + 0.5) * fh;
    svg.appendChild(el('rect', { x: left + s0 * gap - 5, y: y - 5, width: (s1 - s0) * gap + 10, height: 10, rx: 5, class: 'cd-barre' }));
  }
  grip.frets.forEach((f, s) => {
    const x = left + s * gap;
    if (f < 0) svg.appendChild(el('text', { x, y: top - 7, class: 'cd-mark', 'text-anchor': 'middle' }, '×'));
    else if (f === 0) svg.appendChild(el('circle', { cx: x, cy: top - 10, r: 3.5, class: 'cd-open' }));
    else {
      const y = top + (f - grip.base + 0.5) * fh;
      const isRoot = (open[s] + f) % 12 === (grip.rootPc ?? grip.midis[0] % 12);
      svg.appendChild(el('circle', { cx: x, cy: y, r: 5.2, class: isRoot ? 'cd-dot root' : 'cd-dot' }));
    }
  });
  return svg;
}

/* ---------- Alternate shapes ----------
   Compact grips on the top 3-4 strings (the root doesn't have to be in the bass),
   with colour chords swapped in: the other way to play a progression in each neck area. */

// The colour each chord gets in the alternate set, varied across the five positions.
const ALT = {
  I: ['', 'sus2', '', 'sus2', 'add9'],
  major: ['sus4', 'sus2', 'maj9', 'add9', ''],
  minor: ['m7', 'm', 'm7', 'm11', 'm'],
};
/** Which chord type to use for chord c in neck position n (1-5) in the alternate set. */
export function altQuality(c, n) {
  const i = (n - 1) % 5;
  if (c.quality === '' && c.degree === 0) return ALT.I[i];
  if (c.quality === '') return ALT.major[(i + (c.degree || 0)) % 5];
  if (c.quality === 'm') return ALT.minor[i];
  return c.quality; // 7ths, diminished and the like stay as written
}
const SUFFIX = { '': '', m: 'm', sus2: 'sus2', sus4: 'sus4', add9: 'add9', maj7: 'maj7', maj9: 'maj9', m7: 'm7', m11: 'm11' };
export const altSuffix = (q) => (q in SUFFIX ? SUFFIX[q] : q);

const SETS = [[2, 3, 4, 5], [3, 4, 5], [1, 2, 3, 4], [2, 3, 4]];
const upperCache = new Map();
/** Best compact grip on the upper strings inside a fret window, or null. */
export function findUpperGrip(rootPc, quality, from, to) {
  const key = rootPc + quality + from + ':' + to;
  if (upperCache.has(key)) return upperCache.get(key);
  const ints = QUALITY[quality].map((i) => i % 12);
  const tones = new Set(ints.map((i) => (rootPc + i) % 12));
  const must = new Set(ints.length >= 4 ? ints.filter((i) => i !== 7) : ints);
  const mustPcs = new Set([...must].map((i) => (rootPc + i) % 12));
  const lo = Math.max(1, from - 1), hi = to + 1;
  let best = null;
  for (const set of SETS) {
    const opts = set.map((s) => {
      const o = [];
      if (from <= 2 && tones.has(OPEN[s] % 12)) o.push(0);
      for (let f = lo; f <= hi; f++) if (tones.has((OPEN[s] + f) % 12)) o.push(f);
      return o;
    });
    const cur = new Array(set.length);
    const walk = (k) => {
      if (k === set.length) {
        const pcs = new Set(cur.map((f, j) => (OPEN[set[j]] + f) % 12));
        for (const m of mustPcs) if (!pcs.has(m)) return;
        const fretted = cur.filter((f) => f > 0);
        const minF = fretted.length ? Math.min(...fretted) : 0, maxF = fretted.length ? Math.max(...fretted) : 0;
        if (maxF - minF > 3) return;
        const atMin = fretted.filter((f) => f === minF).length;
        if (fretted.length - (atMin > 1 ? atMin - 1 : 0) > 4) return;
        if (cur.some((f) => f === 0) && maxF >= 5) return;
        const notes = cur.map((f, j) => OPEN[set[j]] + f);
        const centre = (from + to) / 2;
        const dist = fretted.reduce((a, f) => a + Math.abs(f - centre), 0) / Math.max(1, fretted.length);
        let score = set.length * 3 + pcs.size * 2 - dist * 2 - (maxF - minF);
        if (notes[notes.length - 1] % 12 === rootPc) score += 1; // root on top sings
        if (notes[0] % 12 === rootPc) score += 0.5;
        if (!best || score > best.score) {
          const frets = [-1, -1, -1, -1, -1, -1];
          set.forEach((s, j) => { frets[s] = cur[j]; });
          best = { score, frets, notes };
        }
        return;
      }
      for (const f of opts[k]) { cur[k] = f; walk(k + 1); }
    };
    walk(0);
  }
  let out = null;
  if (best) {
    const fretted = best.frets.filter((f) => f > 0);
    const minF = fretted.length ? Math.min(...fretted) : 1, maxF = fretted.length ? Math.max(...fretted) : 1;
    out = { frets: best.frets, base: maxF <= 4 ? 1 : minF, midis: best.notes, rootPc };
  }
  upperCache.set(key, out);
  return out;
}
