// Fold-out chord charts: a "Show chord charts" link wherever chords are mentioned.
// The diagrams are only drawn when you open it.
import { findGrip, chordBox } from '../chords.js';
import { audio, playChord } from '../audio.js';
import { pretty } from '../progressions.js';
import { h } from '../core.js';

const isMinor = (q) => /^m(?!aj)/.test(q);
/** The easiest grip for a chord: open position first, then the lowest place up the neck. */
export function easyGrip(pc, quality) {
  const tries = [...new Set([quality, isMinor(quality) ? 'm' : quality === 'dim' ? 'dim' : ''])];
  for (const q of tries) {
    let g = findGrip(pc, q, 0, 3);
    for (let from = 1; !g && from <= 10; from++) g = findGrip(pc, q, from, from + 3);
    if (g) return { ...g, plain: q !== quality };
  }
  return null;
}

/** chords: [{ pc, quality, name, roman? }] */
export function chordCharts(chords, label = 'Show chord charts') {
  const uniq = [];
  chords.forEach((c) => { if (c && !uniq.some((u) => u.name === c.name)) uniq.push(c); });
  const grid = h('div', { class: 'shape-grid' });
  const box = h('details', { class: 'more charts' }, h('summary', {}, label), grid);
  box.addEventListener('toggle', () => {
    if (!box.open || grid.childElementCount) return;
    grid.append(...uniq.map((c) => {
      const g = easyGrip(c.pc, c.quality);
      return h('button', { class: 'shape-card', type: 'button', onclick: () => { if (g) playChord(g.midis, audio().currentTime, { gain: 0.5, length: 1.8 }); } },
        c.roman ? h('span', { class: 'numeral' }, pretty(c.roman)) : null,
        h('b', {}, pretty(c.name)),
        g ? chordBox(g) : h('span', { class: 'muted small no-grip' }, 'No easy shape'),
        g && g.plain ? h('span', { class: 'muted small' }, 'simple version') : null);
    }));
  });
  return box;
}
