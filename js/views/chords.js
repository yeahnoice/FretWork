// Chords tab: the chords of a key, the progression library (with shapes on the neck) and the trainer.
import { KEYS, SCALES, MODES, OPEN, spell } from '../theory.js';
import { drawFretboard } from '../fretboard.js';
import { audio, playChord, playNote } from '../audio.js';
import {
  PROGRESSIONS, GROUPS, parseChords, keyChords, pretty, chordLoop, playOneChord, COLOURS, colourize,
} from '../progressions.js';
import { neckPositions, findGrip, chordBox, findUpperGrip, altQuality, altSuffix } from '../chords.js';
import { TUNINGS, gripIn } from '../tunings.js';
import { chordCharts } from './charts.js';
import {
  state, save, $, h, more, toggle, segmented, isVertical, nav, keyLabel, ICON_PLAY,
  setPlayer, stopPlayer, setSource, logActivity, logView,
} from '../core.js';
import { fill, add, fold, foldKeep } from '../core.js';

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const randomKey = () => KEYS[Math.floor(Math.random() * 12)].pc;
const keyLabelFor = (pc, minor) => `${spell(pc, minor ? MODES[5].intervals : MODES[0].intervals).root} ${minor ? 'minor' : 'major'}`;
const miniChart = (chords) => {
  const uniq = [];
  chords.forEach((c) => { if (!uniq.some((u) => u.roman === c.roman && u.name === c.name)) uniq.push(c); });
  return h('span', { class: 'mini-chart' }, uniq.map((c) => h('span', {}, h('i', {}, pretty(c.roman)), h('b', {}, pretty(c.name)))));
};

// A grip for a chord in a neck position; if the colour version has no comfortable grip,
// fall back to the plain chord, then to a slightly wider search.
function gripFor(c, pos) {
  const g = findGrip(c.pc, c.quality, pos.from, pos.to)
    || findGrip(c.pc, c.quality, Math.max(0, pos.from - 1), pos.to + 1);
  if (g) return g;
  if (c.quality === '' || c.quality === 'm') return null;
  const plain = findGrip(c.pc, /^m(?!aj)/.test(c.quality) ? 'm' : '', pos.from, pos.to);
  return plain ? { ...plain, plain: true } : null;
}

export function renderProgs() {
  const v = $('#view-progs');
  const st = state.progs;
  renderProgs.redraw = null;
  const navSeg = segmented([['key', 'Key'], ['library', 'Progressions'], ['trainer', 'Game'], ['tunings', 'Tunings']], st.view,
    (id) => { stopPlayer(); st.view = id; save(); renderProgs(); }, 'Section', true);
  const body = h('div', { style: 'margin-top:14px' });
  fill(v, navSeg, body);
  if (st.view === 'library') renderProgLibrary(body);
  else if (st.view === 'trainer') renderTrainer(body);
  else if (st.view === 'tunings') renderTunings(body);
  else renderKeyChords(body);
}

/* ---------- 1. The chords of a key ---------- */
const STRING_WORD = ['low E', 'A'];
function renderKeyChords(body) {
  const st = state.progs;
  const key = state.key;
  const chords = keyChords(key, st.minor);
  const cards = chords.map((c) => h('button', {
    class: 'numeral-card' + (c.quality === 'm' ? ' minor' : c.quality === 'dim' ? ' dim' : ''), type: 'button',
    onclick: (e) => { playOneChord(c); const t = e.currentTarget; t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 300); },
  }, h('span', { class: 'numeral' }, pretty(c.roman)), h('span', { class: 'chord-name' }, pretty(c.name))));

  // Where each chord's root sits, measured from the I chord's root on the low E string.
  const fI = (key - 4 + 12) % 12;
  const notes = [];
  const rows = [];
  chords.forEach((c) => {
    const spots = [];
    [0, 1].forEach((s) => {
      for (let f = fI - 2; f <= fI + 4; f++) {
        if (f >= 0 && (OPEN[s] + f) % 12 === c.pc) {
          spots.push({ s, f });
          notes.push({ s, f, midi: OPEN[s] + f, label: pretty(c.roman), kind: c.degree === 0 ? 'root' : (c.degree === 3 || c.degree === 4 ? 'char' : 'in') });
        }
      }
    });
    const where = spots.map(({ s, f }) => {
      const d = f - fI;
      const rel = d === 0 ? 'same fret as the I' : `${Math.abs(d)} fret${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'higher' : 'lower'}`;
      return `${STRING_WORD[s]} string, ${rel}`;
    }).join(' · or ');
    rows.push(h('li', {}, h('b', {}, pretty(c.roman)), ` (${pretty(c.name)}): `, c.degree === 0
      ? `${fI === 0 ? 'the open' : `fret ${fI} on the`} low E string. Everything is measured from here.`
      : (where || 'below the nut in this key: use the same shape 12 frets higher.')));
  });
  const neck = h('div', { class: 'neck-wrap' });
  const drawNeck = () => {
    const vertical = isVertical();
    neck.classList.toggle('vertical', vertical);
    neck.classList.toggle('fit', !vertical);
    drawFretboard(neck, notes, {
      from: Math.max(0, fI - 3), to: fI + 5, vertical, fit: !vertical, lefty: state.settings.lefty,
      onTap: (n) => { const c = chords.find((x) => x.pc === n.midi % 12); if (c) playOneChord(c); },
    });
  };
  drawNeck();
  renderProgs.redraw = drawNeck;

  const explain = st.minor
    ? [h('p', {}, 'In a minor key the i, iv and v are minor, the ♭III, ♭VI and ♭VII are major, and the ii° is diminished.'),
      h('p', { class: 'muted' }, 'Most minor songs swap the minor v for a major V or V7: it pulls home more strongly. If someone shouts "go to the five" in a minor key, they usually mean that major V.')]
    : [h('p', {}, 'Upper-case numerals (I, IV, V) are major chords, lower-case (ii, iii, vi) are minor, and vii° is diminished.'),
      h('p', { class: 'muted' }, 'The I, IV and V are the three major chords of the key, and most songs lean on them. The vi is the relative minor: same notes as the I, but sadder.')];

  add(body, 
    h('section', { class: 'card' },
      h('div', { class: 'row spread' },
        h('h2', {}, `Chords of ${keyLabelFor(key, st.minor)}`),
        segmented([['major', 'Major'], ['minor', 'Minor']], st.minor ? 'minor' : 'major', (m) => { st.minor = m === 'minor'; save(); renderProgs(); }, 'Key type')),
      h('div', { class: 'numeral-grid' }, cards),
      h('p', { class: 'lede' }, 'Tap a chord to hear it. The number is what a bandleader calls out.'),
      chordCharts(chords),
      h('button', { class: 'btn primary big-start game-cta', type: 'button', html: ICON_PLAY + '<span>Play the "Go to the IV!" game</span>', onclick: () => { stopPlayer(); st.view = 'trainer'; state.trainer.mode = 'call'; save(); renderProgs(); window.scrollTo(0, 0); } }),
      more(...explain)),
    foldKeep('shape-trick', 'The shape trick: find any number fast',
      neck,
      h('p', { class: 'lede' }, st.minor
        ? 'The iv is the same fret one string up, and the v (or V) is two frets above that. The ♭VII is two frets below the iv.'
        : 'The IV is the same fret one string up, the V is two frets above that, and the vi is two frets above the I.'),
      more(h('p', {}, 'Every key has the same pattern on the neck. Find the I on the low E string, and the other roots are always in the same places around it. The IV and V are purple.'),
        h('ul', { class: 'shape-list' }, rows))),
  );
  setSource({ title: `Chords of ${keyLabelFor(key, st.minor)}`, sub: 'Tap a chord to hear it' });
}

/* ---------- 2. The progression library ---------- */
function renderProgLibrary(body) {
  const st = state.progs;
  const prog = st.open && PROGRESSIONS.find((p) => p.id === st.open);
  if (prog) return renderProgDetail(body, prog);
  const chips = h('div', { class: 'chips' }, ['All', ...GROUPS].map((g) => h('button', {
    class: 'chip' + (st.group === g ? ' active' : ''), type: 'button', onclick: () => { st.group = g; save(); renderProgs(); },
  }, g)));
  const list = PROGRESSIONS.filter((p) => st.group === 'All' || p.group === st.group || (p.also || []).includes(st.group));
  add(body, 
    chips,
    h('p', { class: 'lede', style: 'margin-top:6px' }, `In the key of ${keyLabel()}. The numbers stay the same in every key; only the chord names change.`),
    h('div', { class: 'lick-list' }, list.map((p) => h('button', {
      class: 'lick-item', type: 'button', onclick: () => { st.open = p.id; save(); renderProgs(); window.scrollTo(0, 0); },
    }, h('strong', {}, p.name), h('span', { class: 'meta' }, `${p.group} · ${keyLabelFor(state.key, p.minor)}`), miniChart(parseChords(p.chords, state.key, p.minor))))),
  );
  setSource({ title: 'Progressions', sub: 'Pick one to play it' });
}

function renderProgDetail(body, prog) {
  const st = state.progs;
  const key = state.key;
  const colour = st.colour || 'plain';
  const chords = colourize(parseChords(prog.chords, key, prog.minor), colour, prog.minor);
  if (!st.bpm[prog.id]) st.bpm[prog.id] = prog.bpm;
  const colourCanChange = colourize(parseChords(prog.chords, key, prog.minor), 'lush', prog.minor).some((c) => c.coloured);
  const boxes = chords.map((c) => {
    const box = h('button', {
      class: 'chord-box' + (st.hideNames ? ' hidden-name' : ''), type: 'button', style: `flex:${c.beats} 0 ${Math.max(64, c.beats * 14)}px`,
      onclick: () => { box.classList.remove('hidden-name'); playOneChord(c); },
    }, h('span', { class: 'numeral' }, pretty(c.roman)), h('b', { class: 'chord-name' }, pretty(c.name)));
    return box;
  });
  const nowEl = h('div', { class: 'now-chord' }, pretty(chords[0].roman));
  const nowName = h('div', { class: 'now-name' }, st.hideNames ? '?' : pretty(chords[0].name));
  const nextEl = h('div', { class: 'muted small' }, `next: ${pretty(chords[1 % chords.length].roman)}`);
  const show = (i) => {
    boxes.forEach((b, k) => b.classList.toggle('active', k === i));
    nowEl.textContent = pretty(chords[i].roman);
    nowName.textContent = pretty(chords[i].name);
    nextEl.textContent = `next: ${pretty(chords[(i + 1) % chords.length].roman)}`;
    if (st.hideNames) boxes[i].classList.remove('hidden-name');
  };
  const label = `${prog.name} in ${keyLabelFor(key, prog.minor)}`;
  function start() {
    // Play the grips from the chosen neck position, so it sounds like that part of the neck.
    const pos = positionsHere.find((p) => p.n === (st.shapePos || 1));
    const voicings = chords.map((c) => { const { g } = shapeFor(c, pos); return g ? g.midis : null; });
    const loop = chordLoop({
      chords, getBpm: () => st.bpm[prog.id], onChord: (i) => { show(i); markShape(i); },
      voicings: voicings.every(Boolean) ? voicings : undefined,
    });
    setPlayer({
      label, sub: `Position ${st.shapePos || 1} · ${st.shapeSet === 'alt' ? 'alternate' : 'standard'} shapes`,
      stop: () => { loop.stop(); boxes.forEach((b) => b.classList.remove('active')); markShape(-1); },
    });
    loop.start();
    logActivity('Progression: ' + prog.name);
  }

  // ---- Shapes on the neck ----
  const positionsHere = neckPositions(key);
  if (!positionsHere.some((p) => p.n === st.shapePos)) st.shapePos = 1;
  const shapeGrid = h('div', { class: 'shape-grid' });
  const uniqueChords = [];
  chords.forEach((c) => { if (!uniqueChords.some((u) => u.name === c.name)) uniqueChords.push(c); });
  const shapeEls = [];
  // Standard = full grips with the root in the bass. Alternate = compact grips on the top strings,
  // with colour chords (sus, add9, maj9, m7, m11) swapped in.
  function shapeFor(c, pos) {
    if (st.shapeSet !== 'alt') return { g: gripFor(c, pos), name: c.name };
    const plainQ = /^m(?!aj)/.test(c.quality) ? 'm' : c.quality === 'dim' ? 'dim' : c.quality === '' ? '' : c.quality;
    for (const q of [altQuality(c, pos.n), plainQ]) {
      const g = findUpperGrip(c.pc, q, pos.from, pos.to) || findUpperGrip(c.pc, q, Math.max(0, pos.from - 1), pos.to + 1);
      if (g) return { g, name: c.root + altSuffix(q) };
    }
    return { g: gripFor(c, pos), name: c.name };
  }
  function drawShapes() {
    const pos = positionsHere.find((p) => p.n === st.shapePos);
    shapeEls.length = 0;
    shapeGrid.replaceChildren(...uniqueChords.map((c) => {
      const { g, name } = shapeFor(c, pos);
      const card = h('button', { class: 'shape-card', type: 'button', onclick: () => { if (g) playChord(g.midis, audio().currentTime, { gain: 0.5, length: 1.8 }); } },
        h('span', { class: 'numeral' }, pretty(c.roman)),
        h('b', {}, pretty(name)),
        g ? chordBox(g) : h('span', { class: 'muted small no-grip' }, 'No comfortable grip here. Try another position.'),
        g && g.plain ? h('span', { class: 'muted small' }, 'plain shape here') : null);
      shapeEls.push({ name: c.name, card });
      return card;
    }));
  }
  function markShape(i) { shapeEls.forEach((s) => s.card.classList.toggle('active', i >= 0 && s.name === chords[i].name)); }
  const shapeChips = h('div', { class: 'chips' }, positionsHere.map((p) => h('button', {
    class: 'chip' + (st.shapePos === p.n ? ' active' : ''), type: 'button',
    onclick: (e) => { stopPlayer(); st.shapePos = p.n; save(); [...shapeChips.children].forEach((x) => x.classList.toggle('active', x === e.currentTarget)); drawShapes(); },
  }, `Position ${p.n}`, h('small', {}, `${p.shape} shape · fr ${p.from}–${p.to}`))));
  drawShapes();

  const fits = h('div', { class: 'chips wrap' }, prog.fits.map((f) => {
    const name = f.mode != null ? `${spell(key, MODES[f.mode].intervals).root} ${MODES[f.mode].name}` : `${spell(key, SCALES[f.scale].intervals, SCALES[f.scale].steps).root} ${SCALES[f.scale].name.toLowerCase()}`;
    return h('button', { class: 'chip', type: 'button', onclick: () => {
      stopPlayer();
      if (f.mode != null) { Object.assign(state.modes, { mode: f.mode, pos: 1 }); state.scales.tab = 'modes'; }
      else Object.assign(state.scales, { type: f.scale, pos: 1, tab: 'scales' });
      save(); nav.show(f.mode != null ? 'modes' : 'scales'); window.scrollTo(0, 0);
    } }, name);
  }));
  add(body, 
    h('button', { class: 'btn small back', type: 'button', onclick: () => { stopPlayer(); st.open = null; save(); renderProgs(); } }, '‹ All progressions'),
    h('section', { class: 'card' },
      h('h2', {}, prog.name),
      h('p', { class: 'lede' }, `${prog.group} · ${keyLabelFor(key, prog.minor)}`),
      h('div', { class: 'row spread' }, h('div', {}, nowEl, nowName), nextEl),
      h('div', { class: 'chord-chart' }, boxes),
      chordCharts(chords, 'Show chord charts (easiest shapes)'),
      colourCanChange ? h('div', { class: 'row' },
        segmented(Object.entries(COLOURS).map(([id, c]) => [id, c.label]), colour, (id) => { stopPlayer(); st.colour = id; save(); renderProgs(); }, 'Chord colour')) : null,
      toggle(st, 'hideNames', 'Test yourself: hide the chord names', () => renderProgs()),
      more(
        colourCanChange ? h('p', {}, COLOURS[colour].blurb, ' The numbers don\'t change: it\'s still the I, the IV and so on.') : null,
        h('dl', { class: 'kv' },
          h('dt', {}, 'Where you hear it'), h('dd', {}, prog.where),
          h('dt', {}, 'Why it works'), h('dd', {}, prog.why)))),
    h('section', { class: 'card' },
      h('div', { class: 'row spread' }, h('h3', { style: 'margin:0' }, 'Shapes on the neck'),
        segmented([['std', 'Standard'], ['alt', 'Alternate']], st.shapeSet === 'alt' ? 'alt' : 'std',
          (id) => { stopPlayer(); st.shapeSet = id; save(); renderProgs(); }, 'Shape set')),
      h('div', { style: 'margin-top:10px' }, shapeChips),
      shapeGrid,
      more(h('p', {}, 'The same progression can be played in five areas of the neck, each built around a different shape of the I chord (the CAGED system: E, D, C, A and G shapes). Tap a diagram to hear it; Play uses the grips of the position and set you pick.'),
        h('p', {}, 'Standard shapes are full chords with the root in the bass. Alternate shapes are compact grips on the top strings with colour swapped in (sus2, sus4, add9, maj9, m7, m11): the numbers stay the same, but they sound lighter and more modern, and they sit well over a bass player or a second guitar.'),
        h('p', { class: 'muted' }, 'Orange dots are the root. × = don\'t play that string, ○ = open string. A bar across the strings means one finger flat across them (a barre).'))),
    foldKeep('solo-scales', `Scales to solo with (${prog.fits.length})`,
      fits),
  );
  setSource({
    title: label, sub: 'Loops until you stop it', start,
    getBpm: () => st.bpm[prog.id], setBpm: (b) => { st.bpm[prog.id] = b; }, min: 40, max: 200,
  });
  logView('Progression: ' + prog.name);
}

/* ---------- 3. Trainer ---------- */
const TRAIN_SETS = {
  145: { label: 'I, IV, V', major: true, degrees: [0, 3, 4] },
  pop: { label: 'I, IV, V, vi', major: true, degrees: [0, 3, 4, 5] },
  all: { label: 'All seven (major key)', major: true, degrees: [0, 1, 2, 3, 4, 5, 6] },
  minor: { label: 'Minor key: i, iv, V, ♭VI, ♭VII', major: false, degrees: [0, 3, 4, 5, 6] },
};
// In a minor key, "the five" is normally played as a major V.
function trainerChords(keyPc, setId) {
  if (TRAIN_SETS[setId].major) return keyChords(keyPc, false);
  return parseChords('i ii° bIII iv V bVI bVII', keyPc, true);
}
const pickDegree = (set, last) => {
  let d;
  do { d = set.degrees[Math.floor(Math.random() * set.degrees.length)]; } while (d === last && set.degrees.length > 1);
  return d;
};

function renderTrainer(body) {
  const t = state.trainer;
  add(body, h('div', { class: 'chips' }, [['call', 'Call-out'], ['gig', 'Gig mode'], ['ear', 'Ear']].map(([id, l]) => h('button', {
    class: 'chip' + (t.mode === id ? ' active' : ''), type: 'button', onclick: () => { stopPlayer(); t.mode = id; save(); renderProgs(); },
  }, l))),
  h('p', { class: 'lede', style: 'margin-top:6px' }, {
    call: 'The app calls a number, like a bandleader shouting "go to the IV!". Tap the chord it means, before time runs out.',
    gig: 'A band loop that calls the next number just before each change. Switch chords in time on your guitar.',
    ear: 'You hear the I chord, then a mystery chord. Name its number by ear.',
  }[t.mode]));
  if (t.mode === 'gig') return renderGig(body);
  if (t.mode === 'ear') return renderEar(body);
  return renderCallout(body);
}

function setSelect() {
  const t = state.trainer;
  const s = h('select', { 'aria-label': 'Which chords' }, Object.entries(TRAIN_SETS).map(([id, x]) => h('option', { value: id }, x.label)));
  s.value = t.set;
  s.addEventListener('change', () => { t.set = s.value; save(); });
  return h('label', { class: 'field' }, h('span', {}, 'Chords'), s);
}
const gameHint = (title) => setSource({ title, sub: 'Press Start below' });

function renderCallout(body) {
  const t = state.trainer;
  let game = null;
  const keySel = h('select', { 'aria-label': 'Key' }, h('option', { value: 'app' }, `Key of ${keyLabel()}`), h('option', { value: 'random' }, 'Random key each time'));
  keySel.value = t.random ? 'random' : 'app';
  keySel.addEventListener('change', () => { t.random = keySel.value === 'random'; save(); });
  const timeSel = h('select', { 'aria-label': 'Time limit' }, [[0, 'No time limit'], [6, '6 seconds'], [4, '4 seconds'], [2, '2 seconds (gig speed)']].map(([v2, l]) => h('option', { value: v2 }, l)));
  timeSel.value = String(t.time);
  timeSel.addEventListener('change', () => { t.time = parseInt(timeSel.value, 10); save(); });

  const keyEl = h('div', { class: 'muted' });
  const callEl = h('div', { class: 'call' }, 'Ready?');
  const bar = h('div', { class: 'time-bar' }, h('i'));
  const answers = h('div', { class: 'answer-grid' });
  const score = h('div', { class: 'score-line' });
  const startBtn = h('button', { class: 'btn primary big-start', type: 'button' }, 'Start');
  const syncScore = () => { score.textContent = game ? `Score ${game.right}/${game.asked} · Streak ${game.streak} · Best streak ${t.best.call}` : `Best streak ${t.best.call}`; };
  const reveal = (target) => [...answers.children].find((b) => b.textContent === pretty(target.name)).classList.add('right');
  function next() {
    if (!game) return;
    clearTimeout(game.timer);
    const key = t.random ? randomKey() : state.key;
    const set = TRAIN_SETS[t.set];
    const chords = trainerChords(key, t.set);
    const deg = pickDegree(set, game.last);
    game.last = deg;
    const target = chords[deg];
    game.asked++;
    keyEl.textContent = `Key of ${keyLabelFor(key, !set.major)}`;
    callEl.textContent = `Go to the ${pretty(target.roman)}!`;
    let done = false;
    answers.replaceChildren(...shuffle(chords).map((c) => h('button', {
      class: 'answer', type: 'button',
      onclick: (e) => {
        if (done) return;
        done = true;
        clearTimeout(game.timer);
        bar.firstChild.style.transition = 'none';
        const ok = c === target;
        e.currentTarget.classList.add(ok ? 'right' : 'wrong');
        if (!ok) reveal(target);
        playOneChord(target);
        if (ok) { game.right++; game.streak++; } else game.streak = 0;
        if (game.streak > t.best.call) { t.best.call = game.streak; save(); }
        syncScore();
        game.timer = setTimeout(next, ok ? 800 : 1700);
      },
    }, pretty(c.name))));
    const fill = bar.firstChild;
    fill.style.transition = 'none';
    fill.style.width = '100%';
    if (t.time > 0) {
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.transition = `width ${t.time}s linear`; fill.style.width = '0%'; }));
      game.timer = setTimeout(() => {
        if (done) return;
        done = true;
        game.streak = 0;
        callEl.textContent = `Time! The ${pretty(target.roman)} is ${pretty(target.name)}`;
        reveal(target);
        playOneChord(target);
        syncScore();
        game.timer = setTimeout(next, 1700);
      }, t.time * 1000);
    }
    syncScore();
  }
  function stopGame() {
    if (game) clearTimeout(game.timer);
    game = null;
    startBtn.textContent = 'Start';
    callEl.textContent = 'Ready?';
    answers.replaceChildren();
    syncScore();
  }
  startBtn.addEventListener('click', () => {
    if (game) { stopPlayer(); return; }
    audio();
    game = { right: 0, asked: 0, streak: 0, last: -1, timer: null };
    startBtn.textContent = 'Stop';
    setPlayer({ label: 'Call-out trainer', sub: 'Tap the chord that was called', stop: stopGame });
    logActivity('Trainer: call-out');
    next();
  });
  syncScore();
  add(body, h('section', { class: 'card' },
    h('div', { class: 'row' }, setSelect(),
      h('label', { class: 'field' }, h('span', {}, 'Key'), keySel),
      h('label', { class: 'field' }, h('span', {}, 'Time'), timeSel)),
    h('div', { class: 'game' }, keyEl, callEl, bar, answers, score),
    chordCharts(trainerChords(state.key, t.set), `Show chord charts (key of ${keyLabel()})`),
    startBtn));
  gameHint('Call-out trainer');
}

function renderGig(body) {
  const t = state.trainer;
  const key = state.key;
  const progSel = h('select', { 'aria-label': 'Progression' },
    h('option', { value: 'random' }, 'Random calls (like a live band)'),
    PROGRESSIONS.map((p) => h('option', { value: p.id }, `${p.name} (${p.group})`)));
  progSel.value = t.gig;
  progSel.addEventListener('change', () => { stopPlayer(); t.gig = progSel.value; save(); });

  const nowEl = h('div', { class: 'call' }, '–');
  const nameEl = h('div', { class: 'now-name' }, '');
  const nextEl = h('div', { class: 'next-call' }, '');
  const beatDots = h('div', { class: 'beats' });
  function start() {
    let chords;
    if (t.gig === 'random') {
      const set = TRAIN_SETS[t.set];
      const all = trainerChords(key, t.set);
      chords = [all[0]];
      while (chords.length < 24) {
        const d = set.degrees[Math.floor(Math.random() * set.degrees.length)];
        if (all[d] !== chords[chords.length - 1]) chords.push(all[d]);
      }
      chords = chords.map((c) => ({ ...c, beats: 8 }));
    } else {
      const p = PROGRESSIONS.find((x) => x.id === t.gig);
      chords = parseChords(p.chords, key, p.minor);
    }
    let live = true;
    const loop = chordLoop({
      chords, getBpm: () => t.gigBpm,
      onChord: (i, c) => {
        nowEl.textContent = pretty(c.roman);
        nameEl.textContent = t.gigHide ? '' : pretty(c.name);
        if (t.gigHide) setTimeout(() => { if (live) nameEl.textContent = pretty(c.name); }, (60 / t.gigBpm) * 1000);
        nextEl.textContent = '';
        nextEl.classList.remove('soon');
      },
      onBeat: (b, beats, i) => {
        beatDots.replaceChildren(...Array.from({ length: Math.min(beats, 8) }, (_, k) => h('span', { class: k === b % 8 ? 'lit' : '' })));
        if (b === beats - 2 || beats <= 2) {
          const nx = chords[(i + 1) % chords.length];
          if (nx.roman !== chords[i].roman) {
            nextEl.textContent = `Go to the ${pretty(nx.roman)}!`;
            nextEl.classList.add('soon');
          }
        }
      },
    });
    setPlayer({
      label: 'Gig mode', sub: `Key of ${keyLabel()}`,
      stop: () => { live = false; loop.stop(); nextEl.textContent = ''; nextEl.classList.remove('soon'); },
    });
    loop.start();
    logActivity('Trainer: gig mode');
  }
  add(body, h('section', { class: 'card' },
    h('div', { class: 'row' },
      h('label', { class: 'field' }, h('span', {}, 'Progression'), progSel),
      setSelect()),
    toggle(t, 'gigHide', 'Hide the chord name until a beat after the change'),
    h('div', { class: 'game' }, h('div', { class: 'muted small' }, 'Now playing'), nowEl, nameEl, beatDots, nextEl),
    chordCharts(t.gig === 'random' ? trainerChords(key, t.set) : (() => { const p = PROGRESSIONS.find((x) => x.id === t.gig); return p ? parseChords(p.chords, key, p.minor) : []; })()),
    more(h('p', {}, 'Press Play in the bar below and play along on your guitar. When "Go to the …" appears, you have two beats to find that chord. The shape trick in Key chords helps a lot here.'))));
  setSource({
    title: 'Gig mode', sub: `Key of ${keyLabel()} · press Play to start the band`, start,
    getBpm: () => t.gigBpm, setBpm: (b) => { t.gigBpm = b; }, min: 50, max: 180,
  });
}

function renderEar(body) {
  const t = state.trainer;
  let game = null;
  const answers = h('div', { class: 'answer-grid' });
  const msg = h('div', { class: 'call' }, 'Ready?');
  const keyEl = h('div', { class: 'muted' });
  const score = h('div', { class: 'score-line' });
  const startBtn = h('button', { class: 'btn primary big-start', type: 'button' }, 'Start');
  const replay = h('button', { class: 'btn', type: 'button', disabled: true }, 'Hear it again');
  const syncScore = () => { score.textContent = game ? `Score ${game.right}/${game.asked} · Streak ${game.streak} · Best streak ${t.best.ear}` : `Best streak ${t.best.ear}`; };
  function playQuestion() {
    const c = audio();
    playOneChord(game.chords[0], c.currentTime + 0.05);
    playOneChord(game.target, c.currentTime + 1.3);
  }
  function next() {
    if (!game) return;
    const set = TRAIN_SETS[t.set];
    const key = randomKey();
    game.chords = trainerChords(key, t.set);
    const deg = pickDegree(set, game.last);
    game.last = deg;
    game.target = game.chords[deg];
    game.asked++;
    keyEl.textContent = 'First the I, then the mystery chord…';
    msg.textContent = 'Which number?';
    let done = false;
    answers.replaceChildren(...set.degrees.map((d) => {
      const c = game.chords[d];
      return h('button', {
        class: 'answer numeral-answer', type: 'button',
        onclick: (e) => {
          if (done) return;
          done = true;
          const ok = c === game.target;
          e.currentTarget.classList.add(ok ? 'right' : 'wrong');
          if (!ok) [...answers.children][set.degrees.indexOf(deg)].classList.add('right');
          if (ok) { game.right++; game.streak++; } else game.streak = 0;
          if (game.streak > t.best.ear) { t.best.ear = game.streak; save(); }
          msg.textContent = `${ok ? 'Yes!' : 'It was the'} ${pretty(game.target.roman)} (${pretty(game.target.name)} in ${keyLabelFor(key, !set.major)})`;
          syncScore();
          game.timer = setTimeout(next, ok ? 1400 : 2400);
          if (!ok) playOneChord(game.target);
        },
      }, pretty(c.roman));
    }));
    syncScore();
    playQuestion();
  }
  function stopGame() {
    if (game) clearTimeout(game.timer);
    game = null;
    startBtn.textContent = 'Start';
    replay.disabled = true;
    msg.textContent = 'Ready?';
    answers.replaceChildren();
    syncScore();
  }
  replay.addEventListener('click', () => { if (game) playQuestion(); });
  startBtn.addEventListener('click', () => {
    if (game) { stopPlayer(); return; }
    audio();
    game = { right: 0, asked: 0, streak: 0, last: -1 };
    startBtn.textContent = 'Stop';
    replay.disabled = false;
    setPlayer({ label: 'Ear trainer', sub: 'Name the number', stop: stopGame });
    logActivity('Trainer: ear');
    next();
  });
  syncScore();
  add(body, h('section', { class: 'card' },
    h('div', { class: 'row' }, setSelect()),
    h('div', { class: 'game' }, keyEl, msg, answers, score),
    h('div', { class: 'row' }, replay),
    startBtn,
    more(h('p', {}, 'Tip: start with I, IV, V. The V sounds like it wants to go home; the IV sounds like it is floating away from home.'))));
  gameHint('Ear trainer');
}

/* ---------- 4. Alternate tunings ---------- */
const STRING_NO = ['6th', '5th', '4th', '3rd', '2nd', '1st'];
function renderTunings(body) {
  const st = state.progs;
  const t = TUNINGS.find((x) => x.id === st.tuning) || TUNINGS[0];
  if (!t.progressions[st.tuneProg || 0]) st.tuneProg = 0;
  const prog = t.progressions[st.tuneProg || 0];
  const byName = new Map(t.chords.map((c) => [c.name, c]));
  const tuneChips = h('div', { class: 'chips' }, TUNINGS.map((x) => h('button', {
    class: 'chip' + (x === t ? ' active' : ''), type: 'button',
    onclick: () => { stopPlayer(); st.tuning = x.id; st.tuneProg = 0; save(); renderProgs(); },
  }, x.name)));
  // Tap a string to hear the note you're tuning to.
  const strings = h('div', { class: 'chips wrap' }, t.notes.split(' ').map((n, s) => h('button', {
    class: 'chip', type: 'button', onclick: () => { audio(); playNote(t.open[s], { length: 3, string: s }); },
  }, `${STRING_NO[s]}: ${n}`)));
  const capo = ((state.key - t.homePc) % 12 + 12) % 12;
  const capoLine = capo === 0
    ? `Home key: ${t.home}, the same as the app key.`
    : `Home key: ${t.home}. To play in ${keyLabel()}, put a capo on fret ${capo}${capo > 7 ? ' (high up: another tuning may suit better)' : ''}.`;

  // Chord charts
  const cards = [];
  const grid = h('div', { class: 'shape-grid' }, t.chords.map((c) => {
    const g = gripIn(t, c);
    const card = h('button', { class: 'shape-card', type: 'button', onclick: () => playChord(g.midis, audio().currentTime, { gain: 0.5, length: 2 }) },
      h('span', { class: 'numeral' }, c.roman), h('b', {}, c.name), chordBox(g, t.open));
    cards.push({ name: c.name, card });
    return card;
  }));

  // Progressions in this tuning
  const progChips = h('div', { class: 'chips' }, t.progressions.map((p, i) => h('button', {
    class: 'chip' + (i === (st.tuneProg || 0) ? ' active' : ''), type: 'button',
    onclick: () => { stopPlayer(); st.tuneProg = i; save(); renderProgs(); },
  }, p.name)));
  const chords = prog.chords.map((n) => ({ ...byName.get(n), beats: 4 }));
  const boxes = chords.map((c) => h('button', {
    class: 'chord-box', type: 'button', style: 'flex:1 0 64px',
    onclick: () => playChord(gripIn(t, c).midis, audio().currentTime, { gain: 0.5, length: 2 }),
  }, h('span', { class: 'numeral' }, c.roman), h('b', { class: 'chord-name' }, c.name)));
  const mark = (i) => {
    boxes.forEach((b, k) => b.classList.toggle('active', k === i));
    cards.forEach((x) => x.card.classList.toggle('active', i >= 0 && x.name === chords[i].name));
  };
  if (!st.tuneBpm) st.tuneBpm = 80;
  const label = `${prog.name} in ${t.name}`;

  add(body, 
    tuneChips,
    h('section', { class: 'card', style: 'margin-top:6px' },
      h('h2', {}, t.name),
      h('p', { class: 'lede' }, `${t.notes} (low to high). ${t.about}`),
      h('h3', {}, 'Tune up'),
      strings,
      h('p', { class: 'small' }, t.changes),
      h('button', { class: 'btn primary', type: 'button', onclick: () => { stopPlayer(); state.practice.view = 'tuner'; state.practice.tuning = t.id; save(); nav.show('practice'); window.scrollTo(0, 0); } }, `Open the tuner for ${t.name}`),
      h('p', { class: 'muted small' }, 'Tap a string above to hear the note to tune to. ', capoLine)),
    h('section', { class: 'card' },
      h('h3', {}, 'Progressions'),
      progChips,
      h('div', { class: 'chord-chart' }, boxes),
      h('p', { class: 'muted small' }, 'Press Play in the bar to loop it, or tap a chord to hear it.')),
    h('section', { class: 'card' },
      h('h3', {}, 'Chord charts'),
      grid,
      more(h('p', {}, 'Orange dots are the root. × = don\'t play that string, ○ = open string. A bar across the strings means one finger flat across them (a barre).'),
        h('p', { class: 'muted' }, 'Remember to tune back to standard (E A D G B E) before using the rest of the app with your guitar.'))),
  );
  setSource({
    title: label, sub: `${t.notes} · loops until you stop it`,
    getBpm: () => st.tuneBpm, setBpm: (b) => { st.tuneBpm = b; }, min: 40, max: 200,
    start() {
      const loop = chordLoop({ chords, getBpm: () => st.tuneBpm, onChord: (i) => mark(i), voicings: chords.map((c) => gripIn(t, c).midis) });
      setPlayer({ label, sub: t.notes, stop: () => { loop.stop(); mark(-1); } });
      loop.start();
      logActivity('Tuning: ' + t.name);
    },
  });
}
