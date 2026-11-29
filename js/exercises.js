// Scale exercises, generated from the scale position you pick, in the app's key.
// Because they are built from the scale itself, every note is always right, in every key.
// Each exercise returns tab tokens (same format as licks.js: "string:fret_duration").

export const EX_GROUPS = ['Dexterity', 'Memory', 'Making music'];

const tok = (n, dur = 1, tech = '', extra = '') => `${tech}${6 - n.s}:${n.f}${extra}${dur !== 1 ? '_' + dur : ''}`;
const isRoot = (n, rootPc) => ((n.midi - rootPc) % 12 + 12) % 12 === 0;

// Finish on the root nearest to note index i, held with vibrato.
function endOnRoot(N, i, rootPc, dur = 4) {
  let best = -1;
  N.forEach((n, k) => { if (isRoot(n, rootPc) && (best < 0 || Math.abs(k - i) < Math.abs(best - i))) best = k; });
  return best < 0 ? [] : [tok(N[best], dur, '', '~')];
}
const rootIdx = (N, rootPc) => N.map((n, k) => (isRoot(n, rootPc) ? k : -1)).filter((k) => k >= 0);
function chordToneIdx(N, rootPc, intervals) {
  const third = intervals.includes(4) ? 4 : 3;
  const seventh = intervals.includes(10) ? 10 : intervals.includes(11) ? 11 : null;
  const want = new Set([0, third, 7, seventh].filter((x) => x != null));
  return N.map((n, k) => (want.has(((n.midi - rootPc) % 12 + 12) % 12) ? k : -1)).filter((k) => k >= 0);
}
// Hammer-ons going up a string, pull-offs coming down it.
function legatoSeq(seq) {
  return seq.map((n, k) => {
    const p = seq[k - 1];
    // Big gaps on one string (on a diagonal) are slides, not hammer-ons.
    const tech = p && p.s === n.s ? (Math.abs(n.f - p.f) >= 3 ? (n.f > p.f ? '/' : '\\') : (n.midi > p.midi ? 'h' : 'p')) : '';
    return tok(n, 1, tech);
  });
}
function groups(N, size, dur) {
  const out = [];
  for (let i = 0; i + size <= N.length; i++) for (let k = 0; k < size; k++) out.push(tok(N[i + k], dur));
  for (let i = N.length - 1; i - size + 1 >= 0; i--) for (let k = 0; k < size; k++) out.push(tok(N[i - k], dur));
  return out;
}

/**
 * ctx: { N (notes of the position, low to high), next (notes of the next position), rootPc, intervals, rand() }
 */
export const EXERCISES = [
  /* ---------- Dexterity ---------- */
  { id: 'groups3', group: 'Dexterity', name: 'Groups of three', bpm: 70,
    tip: 'Notes 1-2-3, 2-3-4, 3-4-5… up the position, then the same coming down. Played as triplets. Builds even picking and breaks the habit of always running straight up and down.',
    build: ({ N, rootPc }) => [...groups(N, 3, 0.667), ...endOnRoot(N, 0, rootPc)] },
  { id: 'groups4', group: 'Dexterity', name: 'Groups of four', bpm: 60,
    tip: 'Notes 1-2-3-4, 2-3-4-5… in sixteenth notes. The classic speed builder: start slowly and only speed up when every note is clean.',
    build: ({ N, rootPc }) => [...groups(N, 4, 0.5), ...endOnRoot(N, 0, rootPc)] },
  { id: 'thirds', group: 'Dexterity', name: 'Skipping in thirds', bpm: 70,
    tip: 'Skip a note each time: 1-3, 2-4, 3-5… Your fingers have to jump across strings, which trains accuracy. It also sounds far more melodic than running the scale.',
    build: ({ N, rootPc }) => {
      const out = [];
      for (let i = 0; i + 2 < N.length; i++) out.push(tok(N[i]), tok(N[i + 2]));
      for (let i = N.length - 1; i - 2 >= 0; i--) out.push(tok(N[i]), tok(N[i - 2]));
      return [...out, ...endOnRoot(N, 0, rootPc)];
    } },
  { id: 'turns', group: 'Dexterity', name: 'Four-note turns', bpm: 60,
    tip: 'Up two and back one: 1-2-3-2, 2-3-4-3… A finger-twister that strengthens your weaker fingers and gives you a classic soloing shape.',
    build: ({ N, rootPc }) => {
      const out = [];
      for (let i = 0; i + 2 < N.length; i++) out.push(tok(N[i], 0.5), tok(N[i + 1], 0.5), tok(N[i + 2], 0.5), tok(N[i + 1], 0.5));
      for (let i = N.length - 1; i - 2 >= 0; i--) out.push(tok(N[i], 0.5), tok(N[i - 1], 0.5), tok(N[i - 2], 0.5), tok(N[i - 1], 0.5));
      return [...out, ...endOnRoot(N, 0, rootPc)];
    } },
  { id: 'legato', group: 'Dexterity', name: 'Hammer-ons and pull-offs', bpm: 70,
    tip: 'Pick only the first note on each string. Hammer on going up, pull off coming down. Builds finger strength and a smooth, flowing sound.',
    build: ({ N, rootPc }) => [...legatoSeq([...N, ...[...N].reverse().slice(1)]), ...endOnRoot(N, 0, rootPc)] },

  /* ---------- Memory ---------- */
  { id: 'roots', group: 'Memory', name: 'Roots and fifths', bpm: 70,
    tip: 'Only the roots and fifths of the position, low to high and back. Say the note name out loud as you play. These are your landmarks: knowing where they are is what stops you getting lost.',
    build: ({ N, rootPc }) => {
      const idx = N.map((n, k) => { const iv = ((n.midi - rootPc) % 12 + 12) % 12; return iv === 0 || iv === 7 ? k : -1; }).filter((k) => k >= 0);
      const seq = [...idx, ...[...idx].reverse().slice(1)];
      return [...seq.map((k) => tok(N[k], 2, '', isRoot(N[k], rootPc) ? '~' : '')), ...endOnRoot(N, 0, rootPc)];
    } },
  { id: 'chordtones', group: 'Memory', name: 'Chord tones', bpm: 70,
    tip: 'Only the notes of the key chord (root, 3rd, 5th and 7th) inside the position. These are the "safe" notes to land on in a solo, so learn where they sit.',
    build: ({ N, rootPc, intervals }) => {
      const idx = chordToneIdx(N, rootPc, intervals);
      return [...[...idx, ...[...idx].reverse().slice(1)].map((k) => tok(N[k])), ...endOnRoot(N, 0, rootPc)];
    } },
  { id: 'topdown', group: 'Memory', name: 'From the top down', bpm: 70,
    tip: 'Start on the highest note and come down, then go back up. We usually learn shapes from the bottom only. This makes you know the position from both ends.',
    build: ({ N, rootPc }) => [...[...N].reverse().map((n) => tok(n)), ...N.slice(1).map((n) => tok(n)), ...endOnRoot(N, N.length - 1, rootPc)] },
  { id: 'connect', group: 'Memory', name: 'Join two positions', bpm: 70,
    tip: 'Up through this position, then down through the next one. This is how you stop being stuck in one box: the positions overlap, and this links them in your head.',
    build: ({ N, next, rootPc }) => {
      const M = [...next].reverse();
      const out = N.map((n) => tok(n));
      M.forEach((n, k) => {
        const p = k === 0 ? N[N.length - 1] : M[k - 1];
        const slide = k === 0 && p.s === n.s && p.f !== n.f ? (n.f > p.f ? '/' : '\\') : '';
        out.push(tok(n, 1, slide));
      });
      return [...out, ...endOnRoot(M, M.length - 1, rootPc)];
    } },
  { id: 'walk', group: 'Memory', name: 'Random walk', bpm: 70, short: 'A new wander through the shape each time',
    tip: 'A different wander around the position every time you open it. You can\'t play it from habit, so you have to read and know the notes. Go back and open it again for a new one.',
    build: ({ N, rootPc, rand }) => {
      const roots = rootIdx(N, rootPc);
      let i = roots[Math.floor(rand() * roots.length)] ?? 0;
      const out = [];
      const durs = [1, 1, 1, 2];
      for (let k = 0; k < 18; k++) {
        out.push(tok(N[i], durs[Math.floor(rand() * durs.length)]));
        const step = [-2, -1, -1, 1, 1, 2][Math.floor(rand() * 6)];
        i = Math.max(0, Math.min(N.length - 1, i + step));
      }
      return [...out, ...endOnRoot(N, i, rootPc)];
    } },

  /* ---------- Making music ---------- */
  { id: 'motif', group: 'Making music', name: 'Motif and sequence', bpm: 80, short: 'One short idea moved up the scale',
    tip: 'One short idea (up a step, down one) moved up the scale. Repeating an idea at different heights is how real solos are built. Then try making up your own motif.',
    build: ({ N, rootPc }) => {
      const out = [];
      const start = rootIdx(N, rootPc)[0] ?? 0;
      for (let i = start, c = 0; i + 2 < N.length && c < 6; i++, c++) out.push(tok(N[i]), tok(N[i + 2]), tok(N[i + 1], 2));
      return [...out, ...endOnRoot(N, start, rootPc)];
    } },
  { id: 'question', group: 'Making music', name: 'Question and answer', bpm: 80, short: 'A phrase that asks, a rest, then one that comes home',
    tip: 'A phrase that climbs and stops in the air (the question), a rest, then a phrase that comes home to the root (the answer). Solos are conversations, so leave space between phrases.',
    build: ({ N, rootPc }) => {
      const out = [];
      rootIdx(N, rootPc).filter((r) => r + 4 < N.length).slice(0, 2).forEach((r) => {
        out.push(tok(N[r]), tok(N[r + 1]), tok(N[r + 2]), tok(N[r + 3], 2), 'r_2');
        out.push(tok(N[r + 4]), tok(N[r + 3]), tok(N[r + 1]), tok(N[r], 3, '', '~'), 'r_2');
      });
      return out.length ? out : endOnRoot(N, 0, rootPc);
    } },
  { id: 'rhythm', group: 'Making music', name: 'Same notes, new rhythm', bpm: 80, short: 'Four notes played four different ways',
    tip: 'Four notes, played four ways: even, long-short, slow, and off the beat. Rhythm is what makes a few notes sound like music. Try inventing a fifth rhythm of your own.',
    build: ({ N, rootPc }) => {
      const r = rootIdx(N, rootPc).find((k) => k + 3 < N.length) ?? 0;
      const a = N.slice(r, r + 4);
      if (a.length < 4) return endOnRoot(N, 0, rootPc);
      return [
        ...a.map((n) => tok(n, 1)), 'r_4',
        tok(a[0], 1.5), tok(a[1], 0.5), tok(a[2], 1.5), tok(a[3], 0.5), 'r_4',
        ...a.map((n) => tok(n, 2)),
        'r_1', tok(a[0], 1), tok(a[1], 2), tok(a[2], 1), tok(a[3], 3),
        ...endOnRoot(N, r, rootPc),
      ];
    } },
  { id: 'land', group: 'Making music', name: 'Land on chord tones', bpm: 80,
    tip: 'Short runs that step down and land on a chord tone (root, 3rd, 5th or 7th), held with vibrato. Ending phrases on these notes is what makes a solo sound "right".',
    build: ({ N, rootPc, intervals }) => {
      const out = [];
      chordToneIdx(N, rootPc, intervals).filter((c) => c + 2 < N.length).slice(0, 6).forEach((c) => {
        out.push(tok(N[c + 2]), tok(N[c + 1]), tok(N[c], 3, '', '~'), 'r');
      });
      return out;
    } },
  { id: 'bends', group: 'Making music', name: 'Bend into the next note', bpm: 70,
    tip: 'On the top three strings, bend each note up to the pitch of the next scale note, then play that note to check. This trains bending in tune, which is half of sounding good.',
    build: ({ N, rootPc }) => {
      const out = [];
      for (let i = 0; i + 1 < N.length; i++) {
        const a = N[i], b = N[i + 1];
        if (a.s < 3 || a.s !== b.s) continue;
        const d = b.midi - a.midi;
        if (d < 1 || d > 3) continue;
        out.push(tok(a, 2, '', 'b' + d), tok(b, 1), 'r');
      }
      return out.length ? [...out, ...endOnRoot(N, N.length - 1, rootPc)] : endOnRoot(N, 0, rootPc);
    } },
];

/** Build one exercise as a lick-like object the Licks screen can show and play. */
export function buildExercise(ex, { N, next, rootPc, intervals, steps, key, scaleName, posName, seed }) {
  let s = seed || 1;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const tab = ex.build({ N, next, rootPc, intervals, rand }).join(' ');
  return {
    id: 'ex-' + ex.id, exercise: true, name: ex.name, style: ex.group, scale: `${scaleName} · ${posName}`,
    key, bpm: ex.bpm, tab, tip: ex.tip, intervals, steps,
  };
}
