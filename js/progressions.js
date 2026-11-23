// Chord progressions written in Roman numerals, so they work in every key.
//   Upper case = major chord (IV), lower case = minor (vi), ° = diminished, ø7 = half-diminished.
//   b in front = a flat degree (bVII). A suffix adds a chord type (V7, Imaj7, ii9).
//   :4 after a chord = how many beats it lasts.
import { spell } from './theory.js';
import { playChord, Scheduler, atTime, audio } from './audio.js';

export const QUALITY = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14],
  '7b9': [0, 4, 7, 10, 13], add9: [0, 4, 7, 14], 6: [0, 4, 7, 9], sus4: [0, 5, 7],
  sus2: [0, 2, 7], m11: [0, 3, 7, 10, 17], m6: [0, 3, 7, 9],
};

/* ---------- Colour variations ----------
   The same numbers, played with richer chords. The root (and the number) stays the same,
   so a band calling "go to the IV" still works; you just choose a prettier version of it.
   Only plain major/minor chords are recoloured; 7th chords, blues and borrowed chords stay as written. */
export const COLOURS = {
  plain: { label: 'Plain', blurb: 'Basic major and minor chords, as written.' },
  sus: {
    label: 'Sus & add',
    blurb: 'Open, ringing acoustic sound: sus2 and add9 on the major chords, sus4 on the V, minor 7ths on the minor chords.',
    major: { I: 'add9', IV: 'sus2', V: 'sus4', ii: 'm7', iii: 'm7', vi: 'm7' },
    minor: { i: 'm7', iv: 'm7', bIII: 'add9', bVI: 'add9', bVII: 'sus2', v: 'm7' },
  },
  lush: {
    label: 'Lush sevenths',
    blurb: 'Smooth, jazzy sound: major 7ths and 9ths on the major chords, minor 9ths and 11ths on the minor chords.',
    major: { I: 'maj7', IV: 'maj9', V: '7', ii: 'm11', iii: 'm7', vi: 'm9' },
    minor: { i: 'm9', iv: 'm7', bIII: 'maj7', bVI: 'maj7', bVII: '7', v: 'm7' },
  },
};
const SUFFIX = { add9: 'add9', sus2: 'sus2', sus4: 'sus4', maj7: 'maj7', maj9: 'maj9', 7: '7', m7: 'm7', m9: 'm9', m11: 'm11' };
export function colourize(chords, colour, minor) {
  const c = COLOURS[colour];
  if (!c || !c.major) return chords;
  const map = minor ? c.minor : c.major;
  return chords.map((ch) => {
    if (!(ch.quality === '' || ch.quality === 'm')) return ch;
    const base = ch.roman.replace(/(maj|m|sus|add|°|ø|\d).*$/, '');
    const q = map[base];
    if (!q) return ch;
    return { ...ch, quality: q, name: ch.root + SUFFIX[q], coloured: true };
  });
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const ROMAN_RE = /^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/;
const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function applyAcc(name, d) {
  let cur = 0;
  for (const ch of name.slice(1)) cur += ch === '#' ? 1 : -1;
  const n = cur + d;
  return name[0] + (n > 0 ? '#'.repeat(n) : 'b'.repeat(-n));
}
// Nicer printing: b -> ♭, # -> ♯
export const pretty = (s) => s.replace(/b/g, '♭').replace(/#/g, '♯');

/** "bVII7:4" -> { pc, name, quality, beats, roman, degree } spelled correctly for the key. */
export function parseChords(text, keyPc, minor) {
  const baseInts = minor ? MINOR : MAJOR;
  const sp = spell(keyPc, baseInts);
  const baseNames = baseInts.map((i) => sp.names.get((keyPc + i) % 12));
  return text.trim().split(/\s+/).map((tok) => {
    const [sym, beats] = tok.split(':');
    const m = ROMAN_RE.exec(sym);
    if (!m) throw new Error('Bad chord ' + tok);
    const acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
    const deg = ROMANS.indexOf(m[2].toUpperCase());
    const lower = m[2] === m[2].toLowerCase();
    let q = m[3];
    if (lower) {
      if (q === '') q = 'm';
      else if (q === 'ø7') q = 'm7b5';
      else if (q === '°') q = 'dim';
      else if (!q.startsWith('m')) q = 'm' + q; // ii7 -> m7, ii9 -> m9
    } else if (q === '°') q = 'dim';
    if (!QUALITY[q]) throw new Error('Unknown chord type ' + q);
    const target = MAJOR[deg] + acc;
    const pc = (keyPc + target + 12) % 12;
    const root = applyAcc(baseNames[deg], target - baseInts[deg]);
    const suffix = q === 'dim' ? '°' : q;
    return { pc, name: root + suffix, root, quality: q, beats: parseFloat(beats || '4'), roman: sym, degree: deg };
  });
}

// The seven chords that belong to a key.
export function keyChords(keyPc, minor) {
  return parseChords(minor ? 'i ii° bIII iv v bVI bVII' : 'I ii iii IV V vi vii°', keyPc, minor);
}

// A guitar-like voicing: root low, the rest stacked above (E2 .. about E4).
export function voicing(pc, quality) {
  const ints = QUALITY[quality];
  const r = 40 + ((pc - 4 + 12) % 12);
  const notes = [r];
  if (ints.includes(7)) notes.push(r + 7);
  notes.push(r + 12);
  const rest = [...new Set(ints.filter((i) => i % 12 !== 0 && i !== 7).map((i) => i % 12))].sort((a, b) => a - b);
  rest.forEach((i) => {
    let n = r + 12 + i;
    while (n <= notes[notes.length - 1]) n += 12;
    notes.push(n);
  });
  return notes.slice(0, 6);
}
export function chordTones(c) { return new Set(QUALITY[c.quality].map((i) => (c.pc + i) % 12)); }

export function playOneChord(c, when) {
  playChord(voicing(c.pc, c.quality), when ?? audio().currentTime, { gain: 0.5, length: 1.8 });
}

/**
 * Loop a list of chords: a big strum on beat 1 and lighter ones after.
 * opts: { chords, getBpm(), onChord(i, chord), onBeat(beatInChord, beatsInChord, i), loop (default true) }
 */
export function chordLoop(opts) {
  const { chords } = opts;
  const v = opts.voicings || chords.map((c) => voicing(c.pc, c.quality));
  const timeline = []; // one entry per eighth note
  chords.forEach((c, i) => { for (let k = 0; k < c.beats * 2; k++) timeline.push([i, k]); });
  const timers = [];
  const sched = new Scheduler(() => 60 / opts.getBpm() / 2, (time, n) => {
    if (opts.loop === false && n >= timeline.length) { timers.push(atTime(time, () => opts.onEnd && opts.onEnd())); return false; }
    const [i, k] = timeline[n % timeline.length];
    const notes = v[i];
    if (k === 0) {
      playChord(notes, time, { gain: 0.5, length: 2.2 });
      timers.push(atTime(time, () => opts.onChord && opts.onChord(i, chords[i])));
    } else if (k % 4 === 0) playChord(notes.slice(1), time, { gain: 0.3, length: 1.2 });
    else if (k % 4 === 3) playChord(notes.slice(1), time, { gain: 0.2, length: 0.6, up: true });
    if (k % 2 === 0 && opts.onBeat) { const b = k / 2; timers.push(atTime(time, () => opts.onBeat(b, chords[i].beats, i))); }
    if (timers.length > 200) timers.splice(0, 150);
    return true;
  });
  return {
    start() { audio(); sched.start(0.1); },
    stop() { sched.stop(); timers.forEach(clearTimeout); timers.length = 0; },
  };
}

/* ---------------- The progression library ----------------
   fits: scales and modes that suit it (scale ids from theory.js, or mode index). */
export const GROUPS = ['Classics', 'Essentials', 'Pop & acoustic', 'Weddings', 'Blues', 'Minor', 'Jazz', 'Modal'];
export const PROGRESSIONS = [
  { id: 'i-iv-v', also: ['Classics'], name: 'One–four–five', group: 'Essentials', chords: 'I:4 IV:4 V:4 I:4', bpm: 90,
    where: 'Country, folk, early rock \'n\' roll, campfire songs.', fits: [{ scale: 'majorPent' }, { scale: 'major' }, { mode: 4 }],
    why: 'The I, IV and V are the three major chords of a key. Between them they hold every note of the major scale.' },
  { id: 'i-v-vi-iv', also: ['Classics'], name: 'Four-chord pop', group: 'Essentials', chords: 'I:4 V:4 vi:4 IV:4', bpm: 80,
    where: 'A huge number of pop hits and acoustic covers.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'vi is the minor chord that shares two notes with I, so it adds emotion without leaving the key.' },
  { id: 'i-vi-ii-v', also: ['Classics'], name: 'One–six–two–five', group: 'Essentials', chords: 'I:4 vi:4 ii:4 V:4', bpm: 84,
    where: 'Doo-wop, old standards, and the "turnaround" at the end of countless songs.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'Each chord falls naturally into the next: vi, ii and V are each a 5th above the chord that follows. Try the Lush colour for a jazz-ballad sound.' },
  { id: 'blues12', name: '12-bar blues', group: 'Blues', chords: 'I7:4 IV7:4 I7:8 IV7:8 I7:8 V7:4 IV7:4 I7:4 V7:4', bpm: 96,
    where: 'Blues, rock \'n\' roll, boogie, a jam-session favourite.', fits: [{ scale: 'minorPent' }, { scale: 'blues' }, { scale: 'majorPent' }, { mode: 4 }],
    why: 'Still I, IV and V, but all dominant 7ths. That bluesy tension is why the minor pentatonic works on top.' },
  { id: 'quickblues', name: 'Quick-change blues', group: 'Blues', chords: 'I7:4 IV7:4 I7:4 I7:4 IV7:8 I7:8 V7:4 IV7:4 I7:4 V7:4', bpm: 100,
    where: 'Same as the 12-bar, but it visits the IV in bar 2.', fits: [{ scale: 'minorPent' }, { scale: 'blues' }, { mode: 4 }],
    why: 'Listen for the early move to the IV in bar 2. Bandleaders often call it.' },
  { id: 'minorblues', minor: true, name: 'Minor blues', group: 'Blues', chords: 'i7:16 iv7:8 i7:8 bVI7:4 V7:4 i7:4 V7:4', bpm: 66,
    where: 'Slow, moody blues.', fits: [{ scale: 'minorPent' }, { scale: 'blues' }, { scale: 'naturalMinor' }],
    why: 'A 12-bar built on minor chords. The ♭VI7 to V7 near the end is the dramatic bit.' },
  { id: 'sensitive', name: 'Minor-first pop', group: 'Pop & acoustic', chords: 'vi:4 IV:4 I:4 V:4', bpm: 78,
    where: 'Emotional pop and singer-songwriter songs.', fits: [{ scale: 'majorPent' }, { scale: 'major' }, { scale: 'minorPent' }],
    why: 'The same four chords as four-chord pop, started on vi, so it feels sadder.' },
  { id: 'folk-i-iv-vi-v', also: ['Classics'], name: 'Folk lift', group: 'Pop & acoustic', chords: 'I:4 IV:4 vi:4 V:4', bpm: 92,
    where: 'Folk-pop and uplifting choruses.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'The V at the end pulls you back to I every time round.' },
  { id: 'i-iv-i-v', also: ['Classics'], name: 'Back-and-forth', group: 'Pop & acoustic', chords: 'I:4 IV:4 I:4 V:4', bpm: 96,
    where: 'Simple songs and sing-alongs.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'Always returns to the I: easy to follow, good for practising quick IV and V changes.' },
  { id: 'i-v-vi-iii', also: ['Classics'], name: 'One–five–six–three', group: 'Pop & acoustic', chords: 'I:4 V:4 vi:4 iii:4', bpm: 74,
    where: 'Ballads and worship-style songs; it is the first half of the canon progression.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'The bass walks down by step (I, then the V a 4th below, the vi, the iii). Two minor chords in a row give it a gentle, wistful feel.' },
  { id: 'i-iv-ii-v', also: ['Classics'], name: 'One–four–two–five', group: 'Pop & acoustic', chords: 'I:4 IV:4 ii:4 V:4', bpm: 88,
    where: 'Pop, soul and gospel-tinged songs.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'The ii is the minor cousin of the IV (they share two notes), so IV to ii is a smooth darkening before the V pulls home.' },
  { id: 'fifties', also: ['Classics'], name: '50s slow dance', group: 'Weddings', chords: 'I:4 vi:4 IV:4 V:4', bpm: 70,
    where: 'Doo-wop ballads and first-dance songs.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'I to vi to IV to V: a smooth, nostalgic circle.' },
  { id: 'canon', name: 'Canon progression', group: 'Weddings', chords: 'I:4 V:4 vi:4 iii:4 IV:4 I:4 IV:4 V:4', bpm: 66,
    where: 'The classic walk-down-the-aisle progression, and many ballads.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'The bass steps down nearly every chord. Listen for the iii, the one chord people forget.' },
  { id: 'romantic', also: ['Classics'], name: 'Romantic climb', group: 'Weddings', chords: 'I:4 iii:4 IV:4 V:4', bpm: 72,
    where: 'Love songs that build to a chorus.', fits: [{ scale: 'majorPent' }, { scale: 'major' }],
    why: 'Each chord climbs a step from the iii: I, iii, IV, V.' },
  { id: 'gentle-turn', name: 'Gentle turnaround', group: 'Weddings', chords: 'Imaj7:4 vi7:4 ii7:4 V7:4', bpm: 76,
    where: 'Jazzy ballads and cocktail-hour standards.', fits: [{ scale: 'major' }, { scale: 'majorPent' }],
    why: 'I, vi, ii, V: each chord root is a 4th below the last one, which feels like coming home.' },
  { id: 'epic', minor: true, name: 'Epic minor', group: 'Minor', chords: 'i:4 bVI:4 bIII:4 bVII:4', bpm: 88,
    where: 'Big rock and pop ballads in minor keys.', fits: [{ scale: 'naturalMinor' }, { scale: 'minorPent' }, { mode: 5 }],
    why: 'In a minor key the ♭III, ♭VI and ♭VII are major chords, borrowed from the relative major.' },
  { id: 'minor-rock', minor: true, name: 'Minor rock', group: 'Minor', chords: 'i:4 bVII:4 bVI:4 bVII:4', bpm: 100,
    where: 'Rock riffs and anthems.', fits: [{ scale: 'minorPent' }, { scale: 'naturalMinor' }, { mode: 5 }],
    why: 'i down to ♭VII and ♭VI, then back up. Very guitar-friendly.' },
  { id: 'andalusian', minor: true, name: 'Andalusian cadence', group: 'Minor', chords: 'i:4 bVII:4 bVI:4 V7:4', bpm: 100,
    where: 'Flamenco, Spanish guitar, surf and many pop songs.', fits: [{ scale: 'harmonicMinor' }, { mode: 2 }],
    why: 'It walks down to a major V7. The V7 contains the raised 7th, so switch to harmonic minor there.' },
  { id: 'minor-i-iv-v', minor: true, name: 'Minor one–four–five', group: 'Minor', chords: 'i:4 iv:4 V7:4 i:4', bpm: 84,
    where: 'Classical, tango, gypsy jazz and dramatic ballads.', fits: [{ scale: 'harmonicMinor' }, { scale: 'naturalMinor' }],
    why: 'Like I–IV–V, but minor. The V is made major (V7) for a stronger pull home.' },
  { id: 'ii-v-i', name: 'ii–V–I', group: 'Jazz', chords: 'ii7:4 V7:4 Imaj7:8', bpm: 110,
    where: 'The core move of jazz standards.', fits: [{ scale: 'major' }, { mode: 1 }],
    why: 'ii to V to I: each root falls a 5th. Jazz players call it "two-five-one".' },
  { id: 'minor-ii-v-i', minor: true, name: 'Minor ii–V–i', group: 'Jazz', chords: 'iiø7:4 V7b9:4 i7:8', bpm: 110,
    where: 'Minor-key jazz standards and bossa novas.', fits: [{ scale: 'harmonicMinor' }, { scale: 'naturalMinor' }],
    why: 'The minor version: a half-diminished ii, an altered V, and a minor i.' },
  { id: 'rhythm-turn', name: 'I–vi–ii–V turnaround', group: 'Jazz', chords: 'Imaj7:4 vi7:4 ii7:4 V7:4', bpm: 120,
    where: 'Ends of jazz tunes and swing songs, round and round.', fits: [{ scale: 'major' }, { scale: 'majorPent' }],
    why: 'The classic turnaround. Every chord is from the key.' },
  { id: 'mixo-rock', name: 'Mixolydian rock', group: 'Modal', chords: 'I:4 bVII:4 IV:4 I:4', bpm: 110,
    where: 'Classic rock and jam bands.', fits: [{ mode: 4 }, { scale: 'majorPent' }, { scale: 'minorPent' }],
    why: 'The ♭VII is a major chord a whole step below I. It comes from Mixolydian.' },
  { id: 'dorian-vamp', minor: true, name: 'Dorian vamp', group: 'Modal', chords: 'i7:8 IV7:8', bpm: 96,
    where: 'Funk, soul and Latin rock jams.', fits: [{ mode: 1 }, { scale: 'minorPent' }],
    why: 'A minor i with a major IV: the IV contains the Dorian 6th.' },
  { id: 'lydian-float', name: 'Lydian float', group: 'Modal', chords: 'Imaj7:8 II:8', bpm: 84,
    where: 'Film music and dreamy pop.', fits: [{ mode: 3 }],
    why: 'A major II chord in a major key: its 3rd is the Lydian ♯4.' },
  { id: 'phrygian-vamp', minor: true, name: 'Phrygian vamp', group: 'Modal', chords: 'i:8 bII:8', bpm: 100,
    where: 'Flamenco and metal.', fits: [{ mode: 2 }, { scale: 'harmonicMinor' }],
    why: 'The ♭II is a major chord one fret above the i. That half-step is the Phrygian sound.' },
];
