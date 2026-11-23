// Scale drills: four groups of three notes for a scale in the chosen key, with note names
// lined up over plain text tab, a playable backing vamp and one short way to make it a lick.
import { OPEN, spell, nameIn } from './theory.js';

// last: scale-degree indexes for the 4th group when the default (3-4-5) isn't the best ending.
// backing: the vamp chords as [interval from the root, quality, beats].
export const DRILLS = [
  { id: 'minorPent', name: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10], steps: [0, 2, 3, 4, 6],
    backing: [[0, 'm7', 8]], backingName: (n) => `${n(0)}m7 vamp`,
    listen: (n) => `Listen for ${n(3)}, the minor 3rd: against ${n(0)}m7 it gives the dark, sad blues colour.` },
  { id: 'majorPent', name: 'Major pentatonic', intervals: [0, 2, 4, 7, 9], steps: [0, 1, 2, 4, 5],
    backing: [[0, '7', 8]], backingName: (n) => `${n(0)}7 vamp`,
    listen: (n) => `Listen for ${n(4)}, the major 3rd: it sounds sweet and bright, right on top of the chord.` },
  { id: 'blues', name: 'Blues scale', intervals: [0, 3, 5, 6, 7, 10], steps: [0, 2, 3, 4, 4, 6], last: [3, 4, 6],
    backing: [[0, '7', 16], [5, '7', 8], [0, '7', 8], [7, '7', 4], [5, '7', 4], [0, '7', 8]], backingName: (n) => `${n(0)} blues`,
    listen: (n) => `Listen for ${n(6)}, the blue note: against ${n(0)}7 it sounds tense and wants to move to ${n(7)} or ${n(5)}. The last group ends on the root for a strong finish.` },
  { id: 'dorian', name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10],
    backing: [[0, 'm7', 8], [5, '7', 8]], backingName: (n) => `${n(0)}m7–${n(5)}7 vamp`,
    listen: (n) => `Listen for ${n(9)}, the major 6th: it makes Dorian brighter and more hopeful than plain minor, and it is the 3rd of the ${n(5)}7.` },
  { id: 'mixolydian', name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10], last: [4, 5, 6],
    backing: [[0, '7', 8]], backingName: (n) => `${n(0)}7 vamp`,
    listen: (n) => `Listen for ${n(10)}, the flat 7th: against ${n(0)}7 it gives the bluesy sound that sets Mixolydian apart from major. The last group features it.` },
];

const LABEL = ['low E', 'A', 'D', 'G', 'B', 'high e'];

/** Fingering: each note on the lowest string that keeps it in a 5-fret box around the root. */
function fingerNotes(rootPc, intervals, count) {
  const rf = (rootPc - 4 + 12) % 12;
  const lo = Math.max(0, rf - 1), hi = rf + 3;
  const pitches = [];
  for (let oct = 0; pitches.length < count; oct += 12) intervals.forEach((i) => { if (pitches.length < count) pitches.push(40 + rf + i + oct); });
  let s = 0;
  return pitches.map((midi) => {
    let pick = null;
    for (let k = s; k < 6 && !pick; k++) { const f = midi - OPEN[k]; if (f >= lo && f <= hi) pick = { s: k, f, midi }; }
    for (let k = s; k < 6 && !pick; k++) { const f = midi - OPEN[k]; if (f >= 0 && f <= hi + 2) pick = { s: k, f, midi, shift: true }; }
    s = pick.s;
    return pick;
  });
}

/** One short, playable instruction that is right in every key (never slides from an open string). */
function lickTip(d, groups, all, nm) {
  const g4 = groups[3], last = g4[2];
  // A fretted note to hold with vibrato: the last note if fretted, else the last fretted one in the drill.
  const held = [...groups.flat()].reverse().find((x) => x.f > 0);
  const vib = held === last ? 'hold it with vibrato' : `hold ${nm(held)} (fret ${held.f}) with vibrato`;
  switch (d.id) {
    case 'minorPent':
      return last.f >= 3
        ? `Slide into the final ${nm(last)} from two frets below, then hold it with vibrato.`
        : `Leave a beat of space before the final ${nm(last)}, then ${vib}.`;
    case 'majorPent': {
      const t = groups[2][0];
      return t.s > 0
        ? `Rake into ${nm(t)}: drag the pick across the muted lower strings, land hard on it, and let the next two ring.`
        : `Accent ${nm(t)} hard, let the next two ring, then hold ${nm(held)} with vibrato.`;
    }
    case 'blues': {
      const [b5, five] = g4;
      return b5.s === five.s && b5.f >= 1 && five.f === b5.f + 1
        ? `Hit ${nm(b5)} hard, then slide it up one fret into ${nm(five)}.`
        : `Accent ${nm(b5)}, resolve to ${nm(five)}, then hold ${nm(held)} with vibrato.`;
    }
    case 'dorian':
      return `Play ${g4.map(nm).join('–')} short and clipped, starting on the "and" of beat 1.`;
    case 'mixolydian': {
      const root = all[7];
      return root && root.f > 0 && !root.shift
        ? `Stop on ${nm(last)}, leave a beat of space, then resolve up to ${nm(root)} with vibrato.`
        : `Stop on ${nm(last)}, leave a beat of space, then ${vib}.`;
    }
    default: return '';
  }
}

/** Build a drill in a key. sub: 'triplet' (three notes per beat) or 'beat' (one note per beat). */
export function buildDrill(d, rootPc, sub = 'triplet') {
  const sp = spell(rootPc, d.intervals, d.steps);
  const n = (iv) => nameIn(sp, rootPc + iv, rootPc);
  const nm = (x) => nameIn(sp, x.midi, rootPc);
  const all = fingerNotes(rootPc, d.intervals, 8);
  const groups = [[0, 1, 2], [1, 2, 3], [2, 3, 4], d.last || [3, 4, 5]].map((g) => g.map((i) => all[i]));
  const seq = groups.flat();
  // Text tab: only the strings used, high strings on top, names lined up over the frets.
  const used = [...new Set(seq.map((x) => x.s))].sort((a, b) => b - a);
  const slot = (txt, fill) => (fill + txt).padEnd(4, fill);
  const nameLine = ' '.repeat(7) + groups.map((g) => g.map((x) => slot(nm(x), ' ')).join('')).join(' ');
  const rows = used.map((s) => LABEL[s].padEnd(6) + '|' + groups.map((g) => g.map((x) => (x.s === s ? slot(String(x.f), '-') : '----')).join('')).join('|') + '|');
  // A fingering tip only when it is needed.
  let fingering = '';
  const shifted = seq.find((x) => x.shift);
  const fretted = seq.filter((x) => x.f > 0);
  const minF = Math.min(...fretted.map((x) => x.f)), maxF = Math.max(...fretted.map((x) => x.f));
  const rf = (rootPc - 4 + 12) % 12;
  if (shifted && shifted.f <= rf + 4) fingering = `Stretch: reach up with your 4th finger for ${nm(shifted)} at fret ${shifted.f}.`;
  else if (shifted) fingering = `Shift up the neck for ${nm(shifted)} (fret ${shifted.f}), then come straight back.`;
  else if (maxF - minF >= 4) {
    const low = fretted.find((x) => x.f === minF);
    fingering = `Stretch: this drill spans frets ${minF}–${maxF}. Reach back with your 1st finger for ${nm(low)} at fret ${minF}.`;
  }
  const dur = sub === 'beat' ? 2 : 0.667;
  const tab = seq.map((x) => `${6 - x.s}:${x.f}_${dur}`).join(' ') + (sub === 'beat' ? ' r_4' : ' r_2');
  return {
    id: 'drill-' + d.id, drill: true, name: `${sp.root} ${d.name.toLowerCase()} drill`, style: 'Scale drill',
    scale: '4 groups of 3', key: rootPc, bpm: 60, tab, tip: '', intervals: d.intervals, steps: d.steps,
    text: [nameLine, ...rows].join('\n'),
    info: {
      fingering, lick: lickTip(d, groups, all, nm), listen: d.listen(n),
      backingName: d.backingName(n),
      backing: d.backing.map(([iv, q, beats]) => ({ pc: (rootPc + iv) % 12, quality: q, beats, name: n(iv) + q, roman: '' })),
    },
  };
}
