// Scale drills: four groups of three notes for a scale in the chosen key, with note names
// lined up over plain text tab, a fingering note, a backing idea and one way to make it a lick.
import { OPEN, spell, nameIn } from './theory.js';

// last: scale-degree indexes for the 4th group when the default (3-4-5) isn't the best ending.
export const DRILLS = [
  { id: 'minorPent', name: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10], steps: [0, 2, 3, 4, 6],
    backing: (n) => `An ${n(0)} minor blues backing track, or a vamp on ${n(0)}m7.`,
    listen: (n) => `Listen for ${n(3)}, the minor 3rd: against ${n(0)}m7 it gives the dark, sad blues colour.`,
    lick: () => 'Melodic blues: slide into the first note of group 4 from two frets below, leave a beat of space, then hold the last note with slow vibrato.' },
  { id: 'majorPent', name: 'Major pentatonic', intervals: [0, 2, 4, 7, 9], steps: [0, 1, 2, 4, 5],
    backing: (n) => `A vamp on ${n(0)}7, or search "Texas shuffle in ${n(0)} backing track".`,
    listen: (n) => `Listen for ${n(4)}, the major 3rd: it sounds sweet and bright, right on top of the chord.`,
    lick: () => 'Texas blues: rake into group 3. Drag the pick across the muted lower strings, land hard on the first note and let the others ring.' },
  { id: 'blues', name: 'Blues scale', intervals: [0, 3, 5, 6, 7, 10], steps: [0, 2, 3, 4, 4, 6], last: [3, 4, 6],
    backing: (n) => `Search "slow blues in ${n(0)} backing track".`,
    listen: (n) => `Listen for ${n(6)}, the blue note (♭5): against ${n(0)}7 it sounds tense and wants to move to ${n(7)} or ${n(5)}.`,
    lick: (n) => `Texas blues: hit ${n(6)} with a hard accent, then slide it up one fret into ${n(7)} instead of fretting both notes.`,
    lastNote: 'The last group ends on the root instead of the ♭7, for a stronger ending.' },
  { id: 'dorian', name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10],
    backing: (n) => `A funk vamp from ${n(0)}m7 to ${n(5)}7.`,
    listen: (n) => `Listen for ${n(9)}, the major 6th: it makes Dorian sound brighter and more hopeful than plain minor, and it is the 3rd of the ${n(5)}7.`,
    lick: () => 'Funk: play group 4 as short, clipped notes that start on the "and" of beat 1, with a muted scratch just before.' },
  { id: 'mixolydian', name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10], last: [4, 5, 6],
    backing: (n) => `Search "${n(0)}7 one-chord funk vamp".`,
    listen: (n) => `Listen for ${n(10)}, the flat 7th: against ${n(0)}7 it gives the bluesy, dominant sound that sets Mixolydian apart from major.`,
    lick: (n) => `Melodic blues: stop on ${n(10)} and leave a full beat of space, then resolve up to ${n(0)} with wide vibrato.`,
    lastNote: 'The last group features the flat 7th, the note that gives Mixolydian its sound.' },
];

const LABEL = ['low E', 'A', 'D', 'G', 'B', 'high e'];

/** Fingering: one note per scale degree, each on the lowest string that keeps it in a 5-fret box. */
function fingerNotes(rootPc, intervals) {
  const rf = (rootPc - 4 + 12) % 12;
  const lo = Math.max(0, rf - 1), hi = rf + 3;
  const pitches = [];
  for (let oct = 0; pitches.length < 7; oct += 12) intervals.forEach((i) => { if (pitches.length < 7) pitches.push(40 + rf + i + oct); });
  let s = 0;
  return pitches.map((midi) => {
    let pick = null;
    for (let k = s; k < 6 && !pick; k++) { const f = midi - OPEN[k]; if (f >= lo && f <= hi) pick = { s: k, f, midi }; }
    if (!pick) { // a small shift: take the nearest fret on the next string
      for (let k = s; k < 6 && !pick; k++) { const f = midi - OPEN[k]; if (f >= 0 && f <= hi + 2) pick = { s: k, f, midi, shift: true }; }
    }
    s = pick.s;
    return pick;
  });
}

export function buildDrill(d, rootPc) {
  const sp = spell(rootPc, d.intervals, d.steps);
  const n = (iv) => nameIn(sp, rootPc + iv, rootPc);
  const notes = fingerNotes(rootPc, d.intervals);
  const groups = [[0, 1, 2], [1, 2, 3], [2, 3, 4], d.last || [3, 4, 5]].map((g) => g.map((i) => notes[i]));
  const seq = groups.flat();
  // Text tab: only the strings used, high strings on top, names lined up over the frets.
  const used = [...new Set(seq.map((x) => x.s))].sort((a, b) => b - a);
  const slot = (txt, fill) => (fill + txt).padEnd(4, fill);
  const nameLine = ' '.repeat(7) + groups.map((g) => g.map((x) => slot(nameIn(sp, x.midi, rootPc), ' ')).join('')).join(' ');
  const rows = used.map((s) => LABEL[s].padEnd(6) + '|' + groups.map((g) => g.map((x) => (x.s === s ? slot(String(x.f), '-') : '----')).join('')).join('|') + '|');
  const frets = seq.map((x) => x.f);
  const lo = Math.min(...frets), hi = Math.max(...frets);
  const fingering = `Frets ${lo}–${hi}. ${hi - lo <= 3 ? 'One finger per fret: your hand never moves.' : 'Keep your hand in place and stretch the 1st or 4th finger one fret for the outside note.'}`
    + (seq.some((x) => x.shift) ? ' One note needs a small shift up the neck.' : '');
  const tab = seq.map((x) => `${6 - x.s}:${x.f}_0.667`).join(' ') + ' r_2';
  return {
    id: 'drill-' + d.id, drill: true, name: `${sp.root} ${d.name.toLowerCase()} drill`, style: 'Scale drill',
    scale: 'Four groups of three', key: rootPc, bpm: 60, tab, tip: '', intervals: d.intervals, steps: d.steps,
    text: [nameLine, ...rows].join('\n'),
    info: { fingering, backing: d.backing(n), listen: d.listen(n), lick: d.lick(n), lastNote: d.lastNote },
  };
}
