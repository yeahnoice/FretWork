// Draws a guitar neck as SVG. Horizontal in landscape, vertical (nut at top) in portrait.
import { OPEN, STRING_NAMES } from './theory.js';

const NS = 'http://www.w3.org/2000/svg';
const MARKERS = [3, 5, 7, 9, 15, 17, 19, 21];

function el(name, attrs = {}, text) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}

/**
 * notes: [{ s (0 = low E), f, label, kind: 'root'|'char'|'blue'|'in'|'dim'|'hot' }]
 * opts: { from, to, vertical, lefty, onTap(note) }
 * Returns { svg, highlight(s, f, on) }
 */
export function drawFretboard(container, notes, opts) {
  const from = Math.max(0, opts.from ?? 0);
  const to = opts.to ?? 15;
  const vertical = !!opts.vertical;
  const lefty = !!opts.lefty;
  const showNut = from === 0;
  const frets = to - from + 1; // number of fret "cells" including open/first
  const cell = vertical ? 46 : 54; // size of one fret cell along the neck
  const gap = vertical ? 44 : 30; // space between strings
  const pad = 26; // room for fret numbers
  const openRoom = showNut ? (vertical ? 34 : 40) : 0;
  const along = openRoom + (showNut ? frets - 1 : frets) * cell;
  const across = gap * 5;
  const W = vertical ? across + pad * 2 : along + pad + 16;
  const H = vertical ? along + pad + 16 : across + pad * 2;

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`, class: 'fretboard ' + (vertical ? 'vertical' : 'horizontal'),
    role: 'img', 'aria-label': 'Fretboard',
  });
  if (vertical) {
    svg.setAttribute('width', '100%');
    svg.style.maxWidth = Math.round(W * 1.35) + 'px';
  } else if (opts.fit) {
    // Fit the screen width (a single position), so there is no sideways scrolling.
    svg.setAttribute("width", "100%");
    svg.style.maxWidth = Math.round(W * 1.5) + "px";
  } else {
    // Slightly smaller on a sideways phone so the whole neck fits the screen height.
    const k = window.innerHeight < 500 ? 0.95 : 1.15;
    svg.setAttribute('height', Math.round(H * k));
    svg.setAttribute('width', Math.round(W * k));
  }

  // Position helpers. "a" = along neck, "c" = across strings.
  const firstLineA = pad + openRoom;
  // Centre of the cell for fret f (fret 0 sits in the open area before the nut).
  const fretCentreA = (f) => {
    if (showNut && f === 0) return pad + openRoom / 2;
    const idx = showNut ? f : f - from + 1; // cell index (1-based)
    return firstLineA + (idx - 0.5) * cell;
  };
  const stringC = (s) => {
    // Horizontal: high e at top. Vertical: low E on the left. Lefty mirrors.
    let i = vertical ? s : 5 - s;
    if (lefty && vertical) i = 5 - i;
    return pad + i * gap;
  };
  const xy = (a, c) => (vertical ? [c, a] : [a, c]);

  // Wood
  const [bx, by] = xy(firstLineA, pad - 10);
  const woodAlong = (showNut ? frets - 1 : frets) * cell;
  const [bw, bh] = vertical ? [across + 20, woodAlong] : [woodAlong, across + 20];
  svg.appendChild(el('rect', { x: bx, y: by, width: bw, height: bh, rx: 4, class: 'wood' }));

  // Inlay markers
  for (let f = Math.max(1, from); f <= to; f++) {
    const a = fretCentreA(f);
    if (MARKERS.includes(f)) {
      const [x, y] = xy(a, pad + across / 2);
      svg.appendChild(el('circle', { cx: x, cy: y, r: 6, class: 'inlay' }));
    } else if (f === 12 || f === 24) {
      [1.5, 3.5].forEach((k) => {
        const [x, y] = xy(a, pad + gap * k);
        svg.appendChild(el('circle', { cx: x, cy: y, r: 6, class: 'inlay' }));
      });
    }
  }

  // Frets
  const cells = showNut ? frets - 1 : frets;
  for (let i = 0; i <= cells; i++) {
    const a = firstLineA + i * cell;
    const [x1, y1] = xy(a, pad - 10);
    const [x2, y2] = xy(a, pad + across + 10);
    svg.appendChild(el('line', { x1, y1, x2, y2, class: i === 0 && showNut ? 'nut' : 'fret' }));
  }
  // Fret numbers
  for (let f = Math.max(1, from); f <= to; f++) {
    if (!(MARKERS.includes(f) || f === 12 || f === 1 || f === from)) continue;
    const a = fretCentreA(f);
    const [x, y] = vertical ? [pad - 16, a + 4] : [a, pad + across + 24];
    svg.appendChild(el('text', { x, y, class: 'fretnum', 'text-anchor': 'middle' }, String(f)));
  }

  // Strings
  for (let s = 0; s < 6; s++) {
    const c = stringC(s);
    const [x1, y1] = xy(showNut ? pad + 4 : firstLineA, c);
    const [x2, y2] = xy(firstLineA + cells * cell, c);
    svg.appendChild(el('line', { x1, y1, x2, y2, class: 'string', 'stroke-width': 1 + (5 - s) * 0.35 }));
    // string name
    const [tx, ty] = vertical ? [c, H - 4] : [W - 8, c + 4];
    svg.appendChild(el('text', { x: tx, y: ty, class: 'strname', 'text-anchor': 'middle' }, STRING_NAMES[s]));
  }

  // Notes
  const dots = new Map();
  const g = el('g', { class: 'notes' });
  notes.forEach((n) => {
    if (n.f < from || n.f > to) return;
    const [x, y] = xy(fretCentreA(n.f), stringC(n.s));
    const grp = el('g', { class: 'note ' + (n.kind || 'in'), tabindex: '-1' });
    grp.appendChild(el('circle', { cx: x, cy: y, r: 13 }));
    if (n.label) {
      grp.appendChild(el('text', { x, y: y + 4, 'text-anchor': 'middle', class: n.label.length > 2 ? 'long' : '' }, n.label));
    }
    if (opts.onTap) {
      grp.addEventListener('pointerdown', (e) => { e.preventDefault(); opts.onTap(n); });
    }
    g.appendChild(grp);
    dots.set(n.s + ':' + n.f, grp);
  });
  svg.appendChild(g);

  container.replaceChildren(svg);
  return {
    svg,
    highlight(s, f, on) {
      const d = dots.get(s + ':' + f);
      if (d) d.classList.toggle('hot', on);
    },
    clear() { dots.forEach((d) => d.classList.remove('hot')); },
  };
}

export function midiAt(s, f) { return OPEN[s] + f; }
