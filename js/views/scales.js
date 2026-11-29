// Scales and Modes screens, plus the neck explorer they share.
import {
  SCALES, MODES, OPEN, INTERVAL_LABELS, shapes, wholeNeck, spell, nameIn, intervalOf,
  diatonicChord, parentMajorPc, formula,
} from '../theory.js';
import { drawFretboard } from '../fretboard.js';
import { playNote, playChord, Scheduler, atTime } from '../audio.js';
import { PROGRESSIONS, parseChords, pretty } from '../progressions.js';
import { chordCharts } from './charts.js';
import {
  state, save, $, h, more, toggle, segmented, isVertical, labelFor, lowRoot, nav,
  setPlayer, stopPlayer, setSource, updateSource, logActivity, logView,
} from '../core.js';
import { fill, add } from '../core.js';

/* ---------- Neck explorer ---------- */
// cfg: { rootPc, scale (intervals, nps, extra?), charInterval, st (state slot), name, sp }
function neckExplorer(host, cfg) {
  const { rootPc, scale, st } = cfg;
  const pos = shapes(rootPc, scale); // positions first, then diagonal patterns
  const nPos = pos.filter((p) => !p.diagonal).length;
  if (st.pos > pos.length) st.pos = 0;
  const shapeName = (i) => (pos[i].diagonal ? `Diagonal ${i - nPos + 1}` : `Position ${i + 1}`);

  const chipRow = h('div', { class: 'chips', role: 'tablist', 'aria-label': 'Positions' });
  const neck = h('div', { class: 'neck-wrap' });
  const restToggle = toggle(st, 'showRest', 'Show the rest of the neck', () => draw());

  let board = null;
  const kindOf = (midi) => {
    const iv = intervalOf(midi, rootPc);
    if (iv === 0) return 'root';
    if (cfg.charInterval != null && iv === cfg.charInterval) return 'char';
    if (scale.extra != null && iv === scale.extra) return 'blue';
    return 'in';
  };
  const posLabel = () => (st.pos === 0 ? 'Whole neck · one octave' : `${shapeName(st.pos - 1)} · up and back down`);

  function draw() {
    chipRow.replaceChildren(
      ...pos.map((p, i) => h('button', {
        class: 'chip' + (st.pos === i + 1 ? ' active' : ''), type: 'button',
        onclick: () => { stopPlayer(); st.pos = i + 1; save(); draw(); },
      }, p.diagonal ? `Diagonal ${i - nPos + 1}` : `Pos ${i + 1}`, h('small', {}, `fr ${p.minF}–${p.maxF}`))),
      h('button', { class: 'chip' + (st.pos === 0 ? ' active' : ''), type: 'button', onclick: () => { stopPlayer(); st.pos = 0; save(); draw(); } }, 'Whole neck'),
    );
    restToggle.hidden = st.pos === 0;
    const vertical = isVertical();
    neck.classList.toggle('vertical', vertical);
    let notes, from, to;
    if (st.pos === 0) {
      notes = wholeNeck(rootPc, scale.intervals, 17).map((n) => ({ ...n, kind: kindOf(n.midi) }));
      from = 0; to = 17;
    } else {
      const p = pos[st.pos - 1];
      const inPos = new Set(p.notes.map((n) => n.s + ':' + n.f));
      notes = p.notes.map((n) => ({ ...n, kind: kindOf(n.midi) }));
      if (st.showRest) {
        wholeNeck(rootPc, scale.intervals, 20).forEach((n) => {
          if (!inPos.has(n.s + ':' + n.f)) notes.push({ ...n, kind: kindOf(n.midi) + ' dim' });
        });
        from = 0; to = Math.max(15, p.maxF + 2);
      } else {
        from = Math.max(0, p.minF - 1);
        to = p.maxF + 1;
        if (from <= 1) from = 0;
      }
    }
    const fit = !vertical && st.pos > 0 && !st.showRest && pos[st.pos - 1].maxF - pos[st.pos - 1].minF <= 8;
    neck.classList.toggle('fit', fit);
    notes.forEach((n) => { n.label = labelFor(n.midi, rootPc, cfg.sp); });
    board = drawFretboard(neck, notes, {
      from, to, vertical, fit, lefty: state.settings.lefty,
      onTap: (n) => { playNote(n.midi, { string: n.s, length: 1.5 }); board.highlight(n.s, n.f, true); setTimeout(() => board && board.highlight(n.s, n.f, false), 300); },
    });
    if (!vertical && st.pos > 0 && st.showRest) {
      const p = pos[st.pos - 1];
      requestAnimationFrame(() => { neck.scrollLeft = Math.max(0, (p.minF - 1) * 62); });
    }
    if (cfg.onDraw) cfg.onDraw(posLabel());
  }

  // Play the current position up and back down (or one octave on the whole-neck view).
  function sequence() {
    let seq;
    if (st.pos === 0) {
      const base = lowRoot(rootPc) + (lowRoot(rootPc) < 45 ? 12 : 0);
      seq = [...scale.intervals, 12].map((i) => {
        const midi = base + i;
        for (let s = 5; s >= 0; s--) { const f = midi - OPEN[s]; if (f >= 0 && f <= 17) return { s, f, midi }; }
        return { s: 0, f: midi - 40, midi };
      });
    } else {
      seq = pos[st.pos - 1].notes.slice();
    }
    return seq.concat(seq.slice(0, -1).reverse());
  }
  function start() {
    const seq = sequence();
    const timers = [];
    const sched = new Scheduler(() => 60 / st.bpm / 2, (time, i) => {
      if (i >= seq.length) { timers.push(atTime(time, () => stopPlayer())); return false; }
      const n = seq[i];
      // Diagonals shift position with a slide along the string.
      const prev = seq[i - 1];
      const slideFrom = prev && prev.s === n.s && Math.abs(prev.f - n.f) >= 3 ? prev.midi : undefined;
      playNote(n.midi, { when: time, string: n.s, length: 0.9, slideFrom });
      timers.push(atTime(time, () => { board.clear(); board.highlight(n.s, n.f, true); }));
      return true;
    });
    setPlayer({
      label: cfg.name, sub: posLabel(),
      stop: () => { sched.stop(); timers.forEach(clearTimeout); board && board.clear(); },
    });
    sched.start();
    logActivity(cfg.name);
  }

  host.append(chipRow, neck, h('div', { class: 'row spread' }, legend(cfg), restToggle));
  draw();
  return {
    redraw: draw,
    source: () => ({
      title: cfg.name, sub: posLabel(), start,
      getBpm: () => st.bpm, setBpm: (v) => { st.bpm = v; }, min: 30, max: 220,
    }),
  };
}

function legend(cfg) {
  return h('div', { class: 'legend' },
    h('span', {}, h('i', { class: 'l-root' }), 'Root'),
    cfg.charInterval != null ? h('span', {}, h('i', { class: 'l-char' }), 'Character note') : null,
    cfg.scale.extra != null ? h('span', {}, h('i', { class: 'l-char' }), 'Blue note') : null,
    h('span', {}, 'Tap a note to hear it'),
  );
}

function notePills(rootPc, intervals, { charInterval, blue, sp } = {}) {
  return h('div', { class: 'notes-row' }, intervals.map((iv) => {
    let cls = 'pill';
    if (iv === 0) cls += ' root';
    else if (iv === charInterval) cls += ' char';
    else if (iv === blue) cls += ' blue';
    return h('span', { class: cls }, nameIn(sp, rootPc + iv, rootPc), h('small', {}, INTERVAL_LABELS[iv].replace('R', '1')));
  }));
}

// "Progressions to play this over": links into the Chords tab.
function suitsCard(match, keyPc, title) {
  const list = PROGRESSIONS.filter((p) => p.fits.some(match));
  if (!list.length) return '';
  return h('section', { class: 'card' },
    h('h3', {}, 'Progressions to play this over'),
    h('div', { class: 'suit-list' }, list.map((p) => {
      const chords = parseChords(p.chords, keyPc, p.minor);
      const uniq = [];
      chords.forEach((c) => { if (!uniq.some((u) => u.roman === c.roman)) uniq.push(c); });
      return h('button', { class: 'suit-item', type: 'button', onclick: () => openProgression(p.id) },
        h('strong', {}, p.name),
        h('span', { class: 'mini-chart' }, uniq.map((c) => h('span', {}, h('i', {}, pretty(c.roman)), h('b', {}, pretty(c.name))))));
    })),
    h('p', { class: 'muted small', style: 'margin-top:8px' }, `Tap one to hear it and solo over it with ${title}.`));
}
function openProgression(id) {
  stopPlayer();
  Object.assign(state.progs, { view: 'library', open: id });
  save();
  nav.show('progs');
  window.scrollTo(0, 0);
}

/* ---------- Scales ---------- */
let scalesExplorer = null;
export function renderScales() {
  const v = $('#scaleHost');
  const st = state.scales;
  const sc = SCALES[st.type];
  const key = state.key;
  const sp = spell(key, sc.intervals, sc.steps);
  const title = `${sp.root} ${sc.name.toLowerCase()}`;
  const nps = sc.nps === 2
    ? 'Each position is a "box" with two notes per string (the blue note is added inside the box).'
    : 'Each position has three notes per string, which makes fast runs easier.';
  const typeChips = h('div', { class: 'chips' }, Object.entries(SCALES).map(([id, s]) => h('button', {
    class: 'chip' + (st.type === id ? ' active' : ''), type: 'button',
    onclick: () => { stopPlayer(); st.type = id; st.pos = 1; save(); renderScales(); },
  }, s.name)));
  const body = h('div', {});
  fill(v, 
    typeChips,
    h('section', { class: 'card' },
      h('h2', {}, title),
      h('p', { class: 'lede' }, sc.blurb),
      notePills(key, sc.intervals, { blue: sc.extra, sp }),
      body,
      more(h('p', {}, nps, ' Position 1 starts on the root on the low E string; the others climb the neck from there.'),
        h('p', {}, h('b', {}, 'Diagonals'), ' climb the neck as they cross the strings, from a low root to a root two or three octaves higher. They join the positions together, so you can travel while you solo instead of staying in one box. Shift position with a slide on the same string (Play does this too).'),
        h('p', { class: 'muted' }, 'Press Play in the bar below to hear the position, and use − and + to change the speed. Turn on the drone to hear every note against the root.'))),
    suitsCard((f) => f.scale === st.type, key, title),
  );
  scalesExplorer = neckExplorer(body, {
    rootPc: key, scale: sc, st, name: title, sp, onDraw: (sub) => updateSource({ sub }),
  });
  setSource(scalesExplorer.source());
  logView(title);
}
renderScales.redraw = () => scalesExplorer && scalesExplorer.redraw();

/* ---------- Modes ---------- */
let modesExplorer = null;
export function renderModes() {
  const v = $('#scaleHost');
  const st = state.modes;
  const mode = MODES[st.mode];
  const root = state.key;
  const parent = parentMajorPc(root, mode);
  const scale = { intervals: mode.intervals, nps: 3 };
  const charName = INTERVAL_LABELS[mode.char];
  const sp = spell(root, mode.intervals);
  const vamp = mode.vamp.degrees.map((d) => diatonicChord(root, mode.intervals, d, mode.vamp.sevenths, sp));
  const title = `${sp.root} ${mode.name}`;
  const vampText = vamp.map((c) => `${c.name} (${c.roman})`).join(' → ');

  // Vamp: the mode's chords, one bar each.
  const vampSource = {
    title: `${title} vamp`, sub: vamp.map((c) => c.name).join(' → '),
    getBpm: () => st.bpm, setBpm: (b) => { st.bpm = b; }, min: 40, max: 200,
    start() {
      const voicings = vamp.map((c) => {
        const r = lowRoot(c.rootPc);
        return [r, r + 12, ...c.tones.slice(1).map((t) => r + 12 + t)];
      });
      // Eighth-note steps: a full chord on beat 1, lighter touches after.
      const sched = new Scheduler(() => 60 / st.bpm / 2, (time, i) => {
        const notes = voicings[Math.floor(i / 8) % vamp.length];
        const step = i % 8;
        if (step === 0) playChord(notes, time, { gain: 0.5, length: 2.2 });
        else if (step === 3) playChord(notes.slice(1), time, { gain: 0.22, length: 0.8, up: true });
        else if (step === 4) playChord(notes.slice(1), time, { gain: 0.32, length: 1.2 });
        else if (step === 6) playChord(notes.slice(1), time, { gain: 0.2, length: 0.6, up: true });
        return true;
      });
      setPlayer({ label: `${title} vamp`, sub: vampSource.sub, stop: () => sched.stop() });
      sched.start();
      logActivity(title + ' (vamp)');
    },
  };

  const modeChips = h('div', { class: 'chips' }, MODES.map((m, i) => h('button', {
    class: 'chip' + (i === st.mode ? ' active' : ''), type: 'button',
    onclick: () => { stopPlayer(); st.mode = i; st.pos = 1; save(); renderModes(); },
  }, m.name)));
  const useSource = () => setSource(st.play === 'vamp' ? vampSource : modesExplorer.source());
  const playPick = segmented([['scale', 'Play the scale'], ['vamp', 'Play the vamp']], st.play,
    (id) => { stopPlayer(); st.play = id; save(); [...playPick.children].forEach((b, k) => b.classList.toggle('active', k === (id === 'vamp' ? 1 : 0))); useSource(); }, 'What Play plays');

  const body = h('div', {});
  fill(v, 
    modeChips,
    h('section', { class: 'card' },
      h('div', { class: 'row spread' },
        h('h2', {}, title),
        h('div', { style: 'min-width:110px', title: 'Brightness, from darkest (Locrian) to brightest (Lydian)' },
          h('span', { class: 'muted small' }, 'Dark → bright'),
          h('div', { class: 'bright-meter' }, Array.from({ length: 7 }, (_, i) => h('i', { class: i <= mode.bright ? 'on' : '' }))))),
      h('p', { class: 'lede' }, mode.feel),
      notePills(root, mode.intervals, { charInterval: mode.char, sp }),
      body,
      h('div', { class: 'row gap-top' }, playPick),
      more(
        h('dl', { class: 'kv' },
          h('dt', {}, 'Formula'), h('dd', {}, formula(mode.intervals).join('  ')),
          h('dt', {}, 'Character note'), h('dd', {}, h('b', { style: 'color:var(--char)' }, `${nameIn(sp, root + mode.char, root)} (${charName})`), ' – ', mode.charWhy),
          h('dt', {}, 'Same notes as'), h('dd', {}, `${spell(parent, MODES[0].intervals).root} major, but centred on ${sp.root}. It is ${mode.role}.`),
          h('dt', {}, 'Fits over'), h('dd', {}, mode.fits.map((q) => sp.root + q).join(', ')),
          h('dt', {}, 'The vamp'), h('dd', {}, vampText)),
        chordCharts(vamp.map((c) => ({ ...c, pc: c.rootPc })), 'Show the vamp chords'),
        h('p', { class: 'muted', style: 'margin-top:10px' }, 'Tip: play the vamp or turn on the drone, then play the mode and land on the purple character note. That note is what makes this mode sound different from its neighbours.'),
        h('p', { class: 'muted' }, 'The Diagonal patterns climb the neck across the strings, shifting with slides: great for soloing over the vamp.'))),
    suitsCard((f) => f.mode === st.mode, root, title),
  );
  modesExplorer = neckExplorer(body, {
    rootPc: root, scale, charInterval: mode.char, st, name: title, sp,
    onDraw: (sub) => { if (st.play !== 'vamp') updateSource({ sub }); },
  });
  useSource();
  logView(title);
}
renderModes.redraw = () => modesExplorer && modesExplorer.redraw();
