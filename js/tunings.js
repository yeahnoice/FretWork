// Alternate tunings: five popular ones, each with chord shapes and progressions.
// Shapes are frets low string to high string (-1 = don't play). `tones` are the chord's notes
// as pitch classes (C = 0), used by the test to check every shape against its tuning.

const PC = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const tones = (...names) => names.map((n) => PC[n]);

export const TUNINGS = [
  {
    id: 'dropd', name: 'Drop D', notes: 'D A D G B E', open: [38, 45, 50, 55, 59, 64], home: 'D major',
    homePc: 2, changes: 'Lower the low E string a whole step to D (match it to the open D string, an octave lower). Everything else stays standard.',
    about: 'The easiest alternate tuning: only one string changes, so all your usual shapes still work on the top five strings. The low D gives a big, deep root for songs in D.',
    chords: [
      { name: 'D', roman: 'I', frets: [0, 0, 0, 2, 3, 2], root: 'D', tones: tones('D', 'F#', 'A') },
      { name: 'G', roman: 'IV', frets: [5, -1, 5, 4, 3, 3], root: 'G', tones: tones('G', 'B', 'D') },
      { name: 'A', roman: 'V', frets: [-1, 0, 2, 2, 2, 0], root: 'A', tones: tones('A', 'C#', 'E') },
      { name: 'Bm', roman: 'vi', frets: [-1, 2, 4, 4, 3, 2], root: 'B', tones: tones('B', 'D', 'F#') },
      { name: 'C', roman: '♭VII', frets: [-1, 3, 2, 0, 1, 0], root: 'C', tones: tones('C', 'E', 'G') },
      { name: 'D5', roman: 'I', frets: [0, 0, 0, -1, -1, -1], root: 'D', tones: tones('D', 'A') },
    ],
    progressions: [
      { name: 'Three-chord rock', chords: ['D', 'G', 'A', 'D'] },
      { name: 'Pop four', chords: ['D', 'Bm', 'G', 'A'] },
      { name: 'Mixolydian rock', chords: ['D', 'C', 'G', 'D'] },
    ],
  },
  {
    id: 'dadgad', name: 'DADGAD', notes: 'D A D G A D', open: [38, 45, 50, 55, 57, 62], home: 'D (modal, Celtic)',
    homePc: 2, changes: 'From standard: low E down a whole step to D, B down a whole step to A, high E down a whole step to D.',
    about: 'The open strings make a D sus4 chord: neither major nor minor, which gives the airy Celtic and folk sound. Many chords are just one or two fretted notes with open strings ringing.',
    chords: [
      { name: 'Dsus4', roman: 'I', frets: [0, 0, 0, 0, 0, 0], root: 'D', tones: tones('D', 'G', 'A') },
      { name: 'D5', roman: 'I', frets: [0, 0, 0, 2, 0, 0], root: 'D', tones: tones('D', 'A') },
      { name: 'D', roman: 'I', frets: [0, 0, 4, 2, 0, 0], root: 'D', tones: tones('D', 'F#', 'A') },
      { name: 'Gsus2', roman: 'IV', frets: [-1, 5, 5, 0, 0, 0], root: 'G', tones: tones('G', 'A', 'D') },
      { name: 'Asus4', roman: 'V', frets: [-1, 0, 2, 2, 0, 0], root: 'A', tones: tones('A', 'D', 'E') },
      { name: 'Bm7', roman: 'vi', frets: [-1, 2, 0, 2, 0, 0], root: 'B', tones: tones('B', 'D', 'F#', 'A') },
      { name: 'Cadd9', roman: '♭VII', frets: [-1, 3, 2, 0, -1, 0], root: 'C', tones: tones('C', 'E', 'G', 'D') },
    ],
    progressions: [
      { name: 'Celtic drone', chords: ['Dsus4', 'Gsus2', 'D5', 'Asus4'] },
      { name: 'Folk ballad', chords: ['Bm7', 'Gsus2', 'D5', 'Asus4'] },
      { name: 'Highland', chords: ['D5', 'Cadd9', 'Gsus2', 'D5'] },
    ],
  },
  {
    id: 'opend', name: 'Open D', notes: 'D A D F# A D', open: [38, 45, 50, 54, 57, 62], home: 'D major',
    homePc: 2, changes: 'From standard: low E down to D, G down a half step to F#, B down to A, high E down to D.',
    about: 'Strum the open strings and you get a D major chord. A single finger flat across any fret (a barre) gives you a major chord, which makes it a favourite for slide and fingerstyle blues.',
    chords: [
      { name: 'D', roman: 'I', frets: [0, 0, 0, 0, 0, 0], root: 'D', tones: tones('D', 'F#', 'A') },
      { name: 'Dsus4', roman: 'I', frets: [0, 0, 0, 1, 0, 0], root: 'D', tones: tones('D', 'G', 'A') },
      { name: 'G', roman: 'IV', frets: [5, 5, 5, 5, 5, 5], root: 'G', tones: tones('G', 'B', 'D') },
      { name: 'A', roman: 'V', frets: [7, 7, 7, 7, 7, 7], root: 'A', tones: tones('A', 'C#', 'E') },
      { name: 'Bm/D', roman: 'vi', frets: [-1, -1, 0, 0, 2, 0], root: 'B', tones: tones('B', 'D', 'F#') },
      { name: 'C', roman: '♭VII', frets: [10, 10, 10, 10, 10, 10], root: 'C', tones: tones('C', 'E', 'G') },
    ],
    progressions: [
      { name: 'One-finger I-IV-V', chords: ['D', 'G', 'A', 'D'] },
      { name: 'Pop four', chords: ['D', 'Bm/D', 'G', 'A'] },
      { name: 'Slide blues', chords: ['D', 'G', 'D', 'A', 'G', 'D'] },
    ],
  },
  {
    id: 'openg', name: 'Open G', notes: 'D G D G B D', open: [38, 43, 50, 55, 59, 62], home: 'G major',
    homePc: 7, changes: 'From standard: low E down a whole step to D, A down a whole step to G, high E down a whole step to D.',
    about: 'The open strings make a G major chord. Famous in rock and blues (and with the low string left off, the Keith Richards five-string sound). A barre at any fret gives a major chord.',
    chords: [
      { name: 'G', roman: 'I', frets: [0, 0, 0, 0, 0, 0], root: 'G', tones: tones('G', 'B', 'D') },
      { name: 'G7', roman: 'I7', frets: [0, 0, 0, 0, 0, 3], root: 'G', tones: tones('G', 'B', 'D', 'F') },
      { name: 'C', roman: 'IV', frets: [-1, 5, 5, 5, 5, 5], root: 'C', tones: tones('C', 'E', 'G') },
      { name: 'D', roman: 'V', frets: [-1, 7, 7, 7, 7, 7], root: 'D', tones: tones('D', 'F#', 'A') },
      { name: 'Em', roman: 'vi', frets: [-1, -1, 2, 0, 0, 2], root: 'E', tones: tones('E', 'G', 'B') },
      { name: 'F', roman: '♭VII', frets: [-1, 10, 10, 10, 10, 10], root: 'F', tones: tones('F', 'A', 'C') },
    ],
    progressions: [
      { name: 'Rock and roll', chords: ['G', 'C', 'D', 'G'] },
      { name: 'Pop four', chords: ['G', 'Em', 'C', 'D'] },
      { name: 'Open G blues', chords: ['G7', 'C', 'G7', 'D'] },
    ],
  },
  {
    id: 'openc', name: 'Open C', notes: 'C G C G C E', open: [36, 43, 48, 55, 60, 64], home: 'C major',
    homePc: 0, changes: 'From standard: low E down two whole steps to C, A down a whole step to G, D down a whole step to C, B up a half step to C.',
    about: 'A deep, rich open C major chord, loved by acoustic songwriters. Take it slowly when tuning: the low string goes down a long way and feels loose.',
    chords: [
      { name: 'C', roman: 'I', frets: [0, 0, 0, 0, 0, 0], root: 'C', tones: tones('C', 'E', 'G') },
      { name: 'Cadd9', roman: 'I', frets: [0, 0, 0, 0, 2, 0], root: 'C', tones: tones('C', 'D', 'G', 'E') },
      { name: 'F', roman: 'IV', frets: [5, 5, 5, 5, 5, 5], root: 'F', tones: tones('F', 'A', 'C') },
      { name: 'G', roman: 'V', frets: [7, 7, 7, 7, 7, 7], root: 'G', tones: tones('G', 'B', 'D') },
      { name: 'Am', roman: 'vi', frets: [-1, 2, 0, 2, 0, 0], root: 'A', tones: tones('A', 'C', 'E') },
    ],
    progressions: [
      { name: 'Songwriter I-IV-V', chords: ['C', 'F', 'G', 'C'] },
      { name: 'Pop four', chords: ['C', 'G', 'Am', 'F'] },
      { name: 'Ballad', chords: ['C', 'Am', 'F', 'G'] },
    ],
  },
];

/** A chord shape in a tuning, ready for chordBox and playback. */
export function gripIn(tuning, chord) {
  const fretted = chord.frets.filter((f) => f > 0);
  const maxF = fretted.length ? Math.max(...fretted) : 0;
  const minF = fretted.length ? Math.min(...fretted) : 1;
  return {
    frets: chord.frets,
    base: maxF <= 4 ? 1 : minF,
    midis: chord.frets.map((f, s) => (f < 0 ? null : tuning.open[s] + f)).filter((m) => m != null),
    rootPc: PC[chord.root],
  };
}
