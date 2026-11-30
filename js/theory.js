// Music theory helpers: note names, scales, modes, positions on the neck.

export const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// The 12 keys offered in pickers (pitch class -> label).
export const KEYS = [
  { pc: 0, label: 'C' }, { pc: 1, label: 'C#/Db' }, { pc: 2, label: 'D' }, { pc: 3, label: 'Eb' },
  { pc: 4, label: 'E' }, { pc: 5, label: 'F' }, { pc: 6, label: 'F#/Gb' }, { pc: 7, label: 'G' },
  { pc: 8, label: 'Ab' }, { pc: 9, label: 'A' }, { pc: 10, label: 'Bb' }, { pc: 11, label: 'B' },
];

// Keys whose spelling normally uses flats.
const FLAT_ROOTS = new Set([1, 3, 5, 8, 10]);
export function noteName(pc, rootPc = 0) {
  return (FLAT_ROOTS.has(((rootPc % 12) + 12) % 12) ? FLATS : SHARPS)[((pc % 12) + 12) % 12];
}
export function keyName(pc) { return noteName(pc, pc); }

/**
 * Spell a scale properly, so each note gets the right letter name
 * (D minor has Bb, not A#; D harmonic minor has C#, not Db).
 * steps = which letter each scale note uses, counted from the root letter.
 * Tries the sharp and flat spelling of the root and keeps the one with fewer accidentals.
 * Returns { root, names: Map(pc -> name) }.
 */
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const spellCache = new Map();
export function spell(rootPc, intervals, steps) {
  steps = steps || intervals.map((_, i) => i);
  const ck = rootPc + '|' + intervals + '|' + steps;
  if (spellCache.has(ck)) return spellCache.get(ck);
  let best = null;
  // On a tie, flats win, except F# (guitarists think F# major, not Gb).
  const order = rootPc === 6 ? [SHARPS[6], FLATS[6]] : [FLATS[rootPc], SHARPS[rootPc]];
  for (const rootName of new Set(order)) {
    const li = LETTERS.indexOf(rootName[0]);
    let cost = 0;
    const names = new Map();
    intervals.forEach((iv, i) => {
      const letter = (li + steps[i]) % 7;
      const target = (rootPc + iv) % 12;
      const diff = ((target - LETTER_PC[letter] + 18) % 12) - 6;
      cost += Math.abs(diff) + (Math.abs(diff) > 1 ? 10 : 0);
      names.set(target, LETTERS[letter] + (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff)));
    });
    if (!best || cost < best.cost) best = { cost, root: names.get(rootPc), names };
  }
  spellCache.set(ck, best);
  return best;
}
// Name any note using a spelling, falling back to the key's usual sharps/flats.
export function nameIn(sp, pc, rootPc) {
  pc = ((pc % 12) + 12) % 12;
  if (sp && sp.names.has(pc)) return sp.names.get(pc);
  return noteName(pc, sp && sp.root.includes('b') ? 1 : (sp && sp.root.includes('#') ? 0 : rootPc));
}

export const INTERVAL_LABELS = ['R', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
export const INTERVAL_WORDS = ['root', 'flat 2nd', '2nd', 'flat 3rd (minor 3rd)', 'major 3rd', '4th',
  'flat 5th', '5th', 'flat 6th', '6th', 'flat 7th', 'major 7th'];

// Open strings, low E to high E, as MIDI note numbers (E2 = 40).
export const OPEN = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

export const SCALES = {
  minorPent: {
    name: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10], nps: 2, steps: [0, 2, 3, 4, 6],
    blurb: 'The five-note workhorse of blues, rock and pop soloing. No "wrong" notes over a minor or bluesy chord.',
  },
  majorPent: {
    name: 'Major pentatonic', intervals: [0, 2, 4, 7, 9], nps: 2, steps: [0, 1, 2, 4, 5],
    blurb: 'Sweet and open. Country, folk, soul and happy pop solos. Same shapes as the minor pentatonic three frets lower.',
  },
  blues: {
    name: 'Blues scale', intervals: [0, 3, 5, 6, 7, 10], nps: 2, steps: [0, 2, 3, 4, 4, 6], base: [0, 3, 5, 7, 10], extra: 6,
    blurb: 'Minor pentatonic plus the "blue note" (flat 5th, shown in purple). Use the blue note as a passing note, not somewhere to rest.',
  },
  naturalMinor: {
    name: 'Natural minor', intervals: [0, 2, 3, 5, 7, 8, 10], nps: 3,
    blurb: 'The full minor scale (same as the Aeolian mode). Adds the 2nd and flat 6th to the minor pentatonic for a more melodic, sadder sound.',
  },
  major: {
    name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11], nps: 3,
    blurb: 'Do-re-mi. The parent of all seven modes. Adds the 4th and 7th to the major pentatonic.',
  },
  harmonicMinor: {
    name: 'Harmonic minor', intervals: [0, 2, 3, 5, 7, 8, 11], nps: 3,
    blurb: 'Natural minor with a raised 7th. That gap between the flat 6th and 7th gives the exotic, classical or flamenco flavour. Great over the V7 chord in a minor key.',
  },
};

// Modes of the major scale, in order from the major scale (Ionian).
export const MODES = [
  {
    id: 'ionian', name: 'Ionian', degree: 1, intervals: [0, 2, 4, 5, 7, 9, 11], char: 5, bright: 6,
    feel: 'Bright, happy, settled. This is simply the major scale.',
    charWhy: 'The natural 4th is what separates Ionian from Lydian. It sounds tense against the major 3rd, so treat it as a passing note that falls to the 3rd.',
    fits: ['maj7', 'maj9', '6', 'add9', ''], role: 'the I chord of a major key',
    vamp: { degrees: [0, 3, 4, 0], sevenths: false },
  },
  {
    id: 'dorian', name: 'Dorian', degree: 2, intervals: [0, 2, 3, 5, 7, 9, 10], char: 9, bright: 4,
    feel: 'Minor but hopeful: soulful, jazzy, funky. Think smooth minor grooves and Santana-style rock.',
    charWhy: 'The natural 6th (instead of the flat 6th in natural minor) is the Dorian sound. Land on it over the minor chord and you hear it at once.',
    fits: ['m7', 'm9', 'm6', 'm11', 'm'], role: 'the ii chord of a major key',
    vamp: { degrees: [0, 3], sevenths: true },
  },
  {
    id: 'phrygian', name: 'Phrygian', degree: 3, intervals: [0, 1, 3, 5, 7, 8, 10], char: 1, bright: 1,
    feel: 'Dark and Spanish. Flamenco, metal, and dramatic film music.',
    charWhy: 'The flat 2nd, one fret above the root, gives the Spanish tension. Move between the root and flat 2nd to hear it.',
    fits: ['m', 'm7', 'sus4(b9)'], role: 'the iii chord of a major key',
    vamp: { degrees: [0, 1], sevenths: false },
  },
  {
    id: 'lydian', name: 'Lydian', degree: 4, intervals: [0, 2, 4, 6, 7, 9, 11], char: 6, bright: 7,
    feel: 'Dreamy, floating, magical. Very bright, the classic film-score "wonder" sound.',
    charWhy: 'The sharp 4th is the Lydian sound. Unlike the plain 4th it does not clash with the major 3rd, so you can rest on it.',
    fits: ['maj7#11', 'maj7', 'maj9', ''], role: 'the IV chord of a major key',
    vamp: { degrees: [0, 1], sevenths: false },
  },
  {
    id: 'mixolydian', name: 'Mixolydian', degree: 5, intervals: [0, 2, 4, 5, 7, 9, 10], char: 10, bright: 5,
    feel: 'Major but bluesy and laid-back. Classic rock, country, folk, jam bands.',
    charWhy: 'The flat 7th makes a major scale sound rootsy instead of sweet. It fits dominant 7th chords perfectly.',
    fits: ['7', '9', '13', '7sus4', ''], role: 'the V chord of a major key',
    vamp: { degrees: [0, 6], sevenths: false },
  },
  {
    id: 'aeolian', name: 'Aeolian', degree: 6, intervals: [0, 2, 3, 5, 7, 8, 10], char: 8, bright: 3,
    feel: 'Sad, serious, emotional. The natural minor scale, used in countless ballads and rock songs.',
    charWhy: 'The flat 6th is the note that makes Aeolian sadder than Dorian. It wants to fall to the 5th.',
    fits: ['m', 'm7', 'm(add9)'], role: 'the vi chord of a major key',
    vamp: { degrees: [0, 5, 6], sevenths: false },
  },
  {
    id: 'locrian', name: 'Locrian', degree: 7, intervals: [0, 1, 3, 5, 6, 8, 10], char: 6, bright: 0,
    feel: 'Unstable and tense, because even the root chord is diminished. Mostly used in jazz over half-diminished chords, and in metal.',
    charWhy: 'The flat 5th makes the root chord diminished, so nothing feels like home. Use it over m7b5 chords.',
    fits: ['m7b5'], role: 'the vii chord of a major key (or the ii chord in a minor key)',
    vamp: { degrees: [0, 1], sevenths: true },
  },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Build a chord on a scale degree by stacking scale notes in thirds.
export function diatonicChord(rootPc, intervals, degree, sevenths, sp) {
  const n = intervals.length;
  const pick = (k) => {
    const idx = degree + k;
    return intervals[idx % n] + 12 * Math.floor(idx / n);
  };
  const base = pick(0);
  const tones = [0, pick(2) - base, pick(4) - base];
  if (sevenths) tones.push(pick(6) - base);
  const third = tones[1], fifth = tones[2], sev = tones[3];
  let q = '';
  let minor = third === 3;
  if (third === 3 && fifth === 6) q = sevenths ? (sev === 10 ? 'm7b5' : 'dim7') : 'dim';
  else if (third === 4 && fifth === 8) q = 'aug';
  else if (third === 4) q = sevenths ? (sev === 11 ? 'maj7' : '7') : '';
  else q = sevenths ? (sev === 11 ? 'm(maj7)' : 'm7') : 'm';
  const chordRoot = (rootPc + base) % 12;
  let roman = ROMAN[degree];
  const flat = base < [0, 2, 4, 5, 7, 9, 11][degree] ? 'b' : base > [0, 2, 4, 5, 7, 9, 11][degree] ? '#' : '';
  roman = flat + (minor || q.startsWith('dim') || q === 'm7b5' ? roman.toLowerCase() : roman);
  if (q === 'dim' || q === 'm7b5') roman += q === 'dim' ? '°' : 'ø7';
  else if (sevenths) roman += q.startsWith('maj') ? q : q.replace(/^m/, '');
  return {
    rootPc: chordRoot,
    quality: q,
    name: nameIn(sp, chordRoot, rootPc) + q,
    roman,
    tones, // semitones above chord root
  };
}

// Find the major key whose notes a mode borrows (its "parent" scale).
export function parentMajorPc(rootPc, mode) {
  const offset = [0, 2, 4, 5, 7, 9, 11][mode.degree - 1];
  return (rootPc - offset + 12) % 12;
}

export function formula(intervals) {
  return intervals.map((i) => INTERVAL_LABELS[i].replace('R', '1'));
}

/**
 * Work out playable positions for a scale across the neck.
 * Each position starts on a different scale note on the low E string and
 * takes `nps` notes per string as it climbs. Two notes per string gives the
 * five classic pentatonic boxes; three gives the seven 3-notes-per-string shapes.
 */
export function positions(rootPc, scale) {
  const ints = scale.base || scale.intervals;
  const pcs = new Set(ints.map((i) => (rootPc + i) % 12));
  const out = [];
  ints.forEach((interval, d) => {
    const startPc = (rootPc + interval) % 12;
    const startFret = (startPc - 4 + 12) % 12; // low E string is pitch class 4
    let midi = 40 + startFret;
    const notes = [];
    for (let s = 0; s < 6; s++) {
      for (let k = 0; k < scale.nps; k++) {
        while (!pcs.has(midi % 12)) midi++;
        notes.push({ s, f: midi - OPEN[s], midi });
        midi++;
      }
    }
    if (notes.some((n) => n.f < 0)) notes.forEach((n) => { n.f += 12; n.midi += 12; });
    let minF = Math.min(...notes.map((n) => n.f));
    let maxF = Math.max(...notes.map((n) => n.f));
    // Blues: add the blue note anywhere inside this box.
    if (scale.extra != null) {
      const bluePc = (rootPc + scale.extra) % 12;
      for (let s = 0; s < 6; s++) {
        for (let f = minF; f <= maxF; f++) {
          if ((OPEN[s] + f) % 12 === bluePc) notes.push({ s, f, midi: OPEN[s] + f });
        }
      }
    }
    notes.sort((a, b) => a.midi - b.midi);
    out.push({ degree: d, notes, minF, maxF });
  });
  // Keep the positions climbing the neck from position 1 (move low ones up an octave if they fit).
  const first = out[0].minF;
  out.forEach((p) => {
    if (p.minF < first && p.maxF + 12 <= 20) {
      p.notes.forEach((n) => { n.f += 12; n.midi += 12; });
      p.minF += 12; p.maxF += 12;
    }
  });
  return out; // position 1 starts on the root
}

// All scale notes on every string between fret 0 and maxFret.
export function wholeNeck(rootPc, intervals, maxFret) {
  const pcs = new Set(intervals.map((i) => (rootPc + i) % 12));
  const notes = [];
  for (let s = 0; s < 6; s++) {
    for (let f = 0; f <= maxFret; f++) {
      if (pcs.has((OPEN[s] + f) % 12)) notes.push({ s, f, midi: OPEN[s] + f });
    }
  }
  return notes;
}

export function intervalOf(midi, rootPc) {
  return ((midi % 12) - rootPc + 12) % 12;
}

export function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

/* ---------- Diagonal patterns ----------
   A diagonal climbs the neck as it crosses the strings: it starts on a low root and ends
   on a root two or three octaves higher, further up the neck. Great for soloing, because
   it links the positions instead of keeping you in one box. Shifts are made with slides. */
const MAX_FRET = 20;
function diagonalPath(midis, sStart, sEnd, fStart, fEnd) {
  const N = midis.length, K = sEnd - sStart + 1;
  if (N < K) return null;
  const target = (m) => fStart + ((fEnd - fStart) * m) / (N - 1);
  const segCost = (s, i, j) => {
    let cost = 0, lo = 99, hi = -1;
    for (let m = i; m <= j; m++) {
      const f = midis[m] - OPEN[s];
      if (f < 0 || f > MAX_FRET) return Infinity;
      lo = Math.min(lo, f); hi = Math.max(hi, f);
      cost += Math.abs(f - target(m));
    }
    const count = j - i + 1;
    if (hi - lo > 6 || count > 5) return Infinity;
    return cost + (count > 4 ? 4 : 0) + (hi - lo) * 0.3 + (hi - lo > 5 ? 3 : 0);
  };
  // best[k][j]: cheapest way to place notes 0..j on the first k+1 strings.
  const best = Array.from({ length: K }, () => new Array(N).fill(Infinity));
  const from = Array.from({ length: K }, () => new Array(N).fill(-1));
  for (let j = 0; j < N; j++) best[0][j] = segCost(sStart, 0, j);
  for (let k = 1; k < K; k++) {
    for (let j = k; j < N; j++) {
      for (let i = k; i <= j; i++) {
        const c = best[k - 1][i - 1] + segCost(sStart + k, i, j);
        if (c < best[k][j]) { best[k][j] = c; from[k][j] = i; }
      }
    }
  }
  if (!Number.isFinite(best[K - 1][N - 1])) return null;
  const notes = new Array(N);
  let j = N - 1;
  for (let k = K - 1; k >= 0; k--) {
    const i = k === 0 ? 0 : from[k][j];
    for (let m = i; m <= j; m++) notes[m] = { s: sStart + k, f: midis[m] - OPEN[sStart + k], midi: midis[m] };
    j = i - 1;
  }
  return { notes, cost: best[K - 1][N - 1] / N };
}

/* The diagonal variations every scale gets: where the low root is, and how far it climbs. */
export const DIAGONAL_TYPES = [
  { id: 'e2', from: 0, ends: [3, 4], span: 24, short: '6th string', name: '6th string · 2 octaves' },
  { id: 'a2', from: 1, ends: [4, 5], span: 24, short: '5th string', name: '5th string · 2 octaves' },
  { id: 'e3', from: 0, ends: [5], span: 36, short: 'Long', name: '6th string · 3 octaves' },
];

/** The diagonal patterns for a scale, one per type in DIAGONAL_TYPES (when it fits on 20 frets). */
export function diagonals(rootPc, scale) {
  const pcs = new Set(scale.intervals.map((i) => (rootPc + i) % 12));
  const rootsOn = (s) => {
    const out = [];
    for (let f = 0; f <= MAX_FRET; f++) if ((OPEN[s] + f) % 12 === rootPc) out.push({ s, f, midi: OPEN[s] + f });
    return out;
  };
  const found = [];
  DIAGONAL_TYPES.forEach((type) => {
    const ends = type.ends.flatMap(rootsOn);
    let pick = null;
    rootsOn(type.from).forEach((a) => ends.forEach((b) => {
      if (b.midi - a.midi !== type.span) return;
      const climb = b.f - a.f;
      if (climb < 5) return; // it has to climb the neck to be a diagonal
      const midis = [];
      for (let m = a.midi; m <= b.midi; m++) if (pcs.has(m % 12)) midis.push(m);
      const path = diagonalPath(midis, type.from, b.s, a.f, b.f);
      if (!path) return;
      const score = path.cost + (climb < 7 ? 1.5 : 0) + (a.f === 0 ? 0.8 : 0) + Math.max(0, b.f - 17) * 0.4;
      if (!pick || score < pick.score) pick = { score, notes: path.notes };
    }));
    if (pick) {
      const frets = pick.notes.map((n) => n.f);
      found.push({
        diagonal: true, type: type.id, short: type.short, name: type.name, octaves: type.span / 12,
        notes: pick.notes, minF: Math.min(...frets), maxF: Math.max(...frets),
      });
    }
  });
  return found;
}

/** What to call shape i (positions come first, then diagonals). */
export function shapeLabel(shape, i) {
  return shape.diagonal ? shape.name : `Position ${i + 1}`;
}

/** Positions followed by diagonal patterns: the shapes you can pick for a scale. */
export function shapes(rootPc, scale) {
  return [...positions(rootPc, scale), ...diagonals(rootPc, scale)];
}
