// Tab tools shared by exercises and your own licks: the tab token format, playback parsing,
// moving a lick to another key, and reading ordinary text tab you paste in.
//
// Tab tokens (one per moment in time):
//   3:7        string 3 (1 = high e, 6 = low E), fret 7, one eighth note
//   3:7_2      two eighths long (_0.5 = a sixteenth, _0.667 = a triplet)
//   h3:7 p3:5  hammer-on / pull-off to it (same string as the note before)
//   /3:9 \3:5  slide up / down into it
//   3:7b2      bend up 2 frets (a whole step); b1 = half step, b0.5 = a little curl
//   3:7br2     bend and release        2:8pb2  pre-bend, then let it down
//   1:5~       vibrato                 1:5+2:5 two notes together      r = rest


/* ---------- Tab parsing (shared by playback and the tab display) ---------- */
// Tab tokens: 3:7 (string:fret; 1 = high e), _2 duration in eighths, h/p/ / prefixes,
// b2 bend (semitones), br2 bend+release, pb2 pre-bend, ~ vibrato, + for double-stops, r rest.
const NOTE_RE = /^(\d):(\d+)(pb|br|b)?(\d+(?:\.\d+)?)?(~)?$/;

export function parseTab(tab) {
  const events = [];
  let t = 0;
  for (const raw of tab.trim().split(/\s+/)) {
    let tok = raw;
    let dur = 1;
    const u = tok.lastIndexOf('_');
    if (u >= 0) { dur = parseFloat(tok.slice(u + 1)); tok = tok.slice(0, u); }
    if (tok === 'r') { events.push({ t, dur, rest: true, notes: [] }); t += dur; continue; }
    let tech = '';
    if ('hp/\\'.includes(tok[0])) { tech = tok[0]; tok = tok.slice(1); }
    const notes = tok.split('+').map((n) => {
      const m = NOTE_RE.exec(n);
      if (!m) throw new Error('Bad tab token: ' + raw);
      const str = parseInt(m[1], 10);
      return {
        s: 6 - str, // internal: 0 = low E
        str,
        f: parseInt(m[2], 10),
        bend: m[3] ? parseFloat(m[4] || '2') : 0,
        bendType: m[3] || '',
        vib: !!m[5],
      };
    });
    events.push({ t, dur, tech, notes });
    t += dur;
  }
  return { events, length: t };
}

// Choose how many frets to shift a lick to reach a new key, keeping it playable.
export function transposeOffset(lick, keyPc, events) {
  let off = ((keyPc - lick.key) % 12 + 12) % 12;
  const frets = events.flatMap((e) => e.notes.map((n) => n.f));
  if (!frets.length) return 0;
  const min = Math.min(...frets), max = Math.max(...frets);
  // Prefer the lower option as long as nothing goes below the nut.
  if (off > 6 && min + off - 12 >= 0) off -= 12;
  if (max + off > 20 && min + off - 12 >= 0) off -= 12;
  return off;
}

/* ---------- Your own licks: read ordinary text tab ---------- */
/**
 * Turn ordinary guitar tab (six lines, high e on top) into the app's tab tokens.
 *   e|-----5-8b10r8-|
 *   B|--5h8---------|  ...
 * Understands h, p, / or s (slide), \ (slide down), b (bend to a fret), r (release),
 * ~ (vibrato) and notes stacked on top of each other. Tab has no rhythm, so every note
 * gets an eighth and the last one rings. Throws an Error with a plain message if it can't.
 */
export function parseTextTab(text) {
  const tabLines = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, ''))
    .filter((l) => /-/.test(l) && /^[\s]*[A-Ga-g]?[#b]?\s*[|:]?[-0-9hpbr/\\s~|x()]+/.test(l));
  if (tabLines.length < 6) throw new Error('I need six tab lines (high e on top, low E at the bottom), each with dashes.');
  // Join systems of six lines side by side.
  const rows = ['', '', '', '', '', ''];
  for (let i = 0; i + 5 < tabLines.length; i += 6) {
    const block = tabLines.slice(i, i + 6).map((l) => l.replace(/^\s*[A-Ga-g]?[#b]?\s*[|:]?/, '').replace(/\|/g, '-'));
    const w = Math.max(...block.map((l) => l.length));
    block.forEach((l, k) => { rows[k] += l.padEnd(w, '-') + '-'; });
  }
  const width = Math.max(...rows.map((r) => r.length));
  const byCol = new Map(); // column -> notes starting there
  const last = [null, null, null, null, null, null];
  for (let str = 0; str < 6; str++) {
    const row = rows[str].padEnd(width, '-');
    let c = 0;
    while (c < row.length) {
      if (!/\d/.test(row[c])) { c++; continue; }
      let e = c;
      while (e < row.length && /\d/.test(row[e])) e++;
      const fret = parseInt(row.slice(c, e), 10);
      const before = row[c - 1] || '-';
      const vib = row[e] === '~';
      if (fret > 24) throw new Error(`Fret ${fret} on string ${str + 1} is too high.`);
      if (before === 'b' && last[str]) { // bend target
        last[str].bend = Math.max(0.5, fret - last[str].f);
        last[str].bendType = 'b';
        if (vib) last[str].vib = true;
      } else if (before === 'r' && last[str] && last[str].bendType) { // release
        last[str].bendType = 'br';
      } else {
        const note = { str: str + 1, f: fret, bend: 0, bendType: '', vib,
          tech: before === 'h' ? 'h' : before === 'p' ? 'p' : (before === '/' || before === 's') ? '/' : before === '\\' ? '\\' : '' };
        if (!byCol.has(c)) byCol.set(c, []);
        byCol.get(c).push(note);
        last[str] = note;
      }
      c = e;
    }
  }
  const cols = [...byCol.keys()].sort((a, b) => a - b);
  if (cols.length < 2) throw new Error('I could only find one note. Check the tab has fret numbers on the lines.');
  return cols.map((col, i) => {
    const notes = byCol.get(col);
    const tech = (notes.find((n) => n.tech) || {}).tech || '';
    const toks = notes.map((n) => `${n.str}:${n.f}${n.bendType ? n.bendType + n.bend : ''}${n.vib ? '~' : ''}`);
    return tech + toks.join('+') + (i === cols.length - 1 ? '_4' : '');
  }).join(' ');
}
