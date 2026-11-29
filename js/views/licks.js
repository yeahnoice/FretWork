// Exercises tab: scale exercises built from the chosen scale and position (in the app's key),
// plus "My licks" that you type in yourself (kept only on this phone).
import { KEYS, SCALES, OPEN, spell, intervalOf, shapes } from '../theory.js';
import { drawFretboard } from '../fretboard.js';
import { audio, playNote, click, Scheduler, atTime } from '../audio.js';
import { chordLoop } from '../progressions.js';
import { parseTab, parseTextTab, transposeOffset } from '../licks.js';
import { EXERCISES, EX_GROUPS, buildExercise } from '../exercises.js';
import { DRILLS, buildDrill } from '../drills.js';
import {
  state, save, $, h, more, toggle, toast, isVertical, labelFor, keyLabel, segmented, isPlaying, ICON_PLAY, ICON_STOP,
  setPlayer, stopPlayer, setSource, logActivity, logView,
} from '../core.js';
import { fill, add, fold, foldKeep } from '../core.js';

const MINE = 'My licks';
const STATUS = { new: 'Not started', learning: 'Learning', got: 'Got it' };
const lickSpell = (lick) => {
  const sc = lick.intervals ? lick : SCALES.naturalMinor;
  return spell(state.key, sc.intervals, sc.steps);
};
const parsedCache = new Map();
function parsedOf(lick) {
  const k = lick.id + '|' + lick.tab;
  if (!parsedCache.has(k)) parsedCache.set(k, parseTab(lick.tab));
  return parsedCache.get(k);
}

// The scale and position the exercises use: shared with the Scales tab.
function exerciseContext() {
  const sc = SCALES[state.scales.type] || SCALES.minorPent;
  const pos = shapes(state.key, sc); // positions, then diagonal patterns
  const nPos = pos.filter((x) => !x.diagonal).length;
  let p = state.scales.pos || 1;
  if (p < 1 || p > pos.length) p = 1;
  const sp = spell(state.key, sc.intervals, sc.steps);
  const label = (i) => (pos[i].diagonal ? `Diagonal ${i - nPos + 1}` : `Pos ${i + 1}`);
  return {
    sc, pos, p, label, scaleName: `${sp.root} ${sc.name.toLowerCase()}`,
    posName: pos[p - 1].diagonal ? `diagonal ${p - nPos}` : `position ${p}`,
    N: pos[p - 1].notes, next: pos[p % pos.length].notes,
  };
}
function openItem(id) {
  if (id && id.startsWith('ex-')) {
    const ex = EXERCISES.find((e) => 'ex-' + e.id === id);
    if (!ex) return null;
    const c = exerciseContext();
    return buildExercise(ex, {
      N: c.N, next: c.next, rootPc: state.key, intervals: c.sc.intervals, steps: c.sc.steps,
      key: state.key, scaleName: c.scaleName, posName: c.posName, seed: Date.now() % 2147483646 + 1,
    });
  }
  if (id && id.startsWith('drill-')) { const d = DRILLS.find((x) => 'drill-' + x.id === id); return d ? buildDrill(d, state.key, state.licks.drillSub || 'triplet') : null; }
  return (state.licks.custom || []).find((l) => l.id === id) || null;
}

export function renderLicks() {
  const v = $('#view-licks');
  const st = state.licks;
  if (st.adding) return renderAddLick(v);
  const open = st.open && openItem(st.open);
  if (open) return renderLickDetail(v, open);
  renderLicks.redraw = null;
  const c = exerciseContext();
  const scaleChips = h('div', { class: 'chips' }, Object.entries(SCALES).map(([id, s]) => h('button', {
    class: 'chip' + (state.scales.type === id ? ' active' : ''), type: 'button',
    onclick: () => { state.scales.type = id; state.scales.pos = 1; save(); renderLicks(); },
  }, s.name)));
  const posChips = h('div', { class: 'chips' }, c.pos.map((p, i) => h('button', {
    class: 'chip' + (c.p === i + 1 ? ' active' : ''), type: 'button',
    onclick: () => { state.scales.pos = i + 1; save(); renderLicks(); },
  }, c.label(i), h('small', {}, `fr ${p.minF}–${p.maxF}`))));
  const mine = st.custom || [];
  const addBtn = h('button', { class: 'btn small', type: 'button', onclick: () => { stopPlayer(); st.adding = true; save(); renderLicks(); window.scrollTo(0, 0); } }, '+ Add a lick');
  fill(v,
    h('h2', {}, 'Exercises'),
    h('section', { class: 'card' },
      h('h3', {}, 'Scale drills'),
      h('div', { class: 'lick-list' }, DRILLS.map((d) => item({ id: 'drill-' + d.id, name: `${keyLabel()} ${d.name.toLowerCase()}` }, null)))),
    h('section', { class: 'card' },
      h('h3', {}, 'Scale exercises'),
      scaleChips, posChips,
      h('p', { class: 'muted small', style: 'margin:4px 0 0' }, `Built from ${c.scaleName}, ${c.posName}.`)),
    ...EX_GROUPS.map((g) => {
      const list = EXERCISES.filter((e) => e.group === g);
      return foldKeep('ex-' + g, `${g} (${list.length})`,
        h('div', { class: 'lick-list' }, list.map((e) => item({ id: 'ex-' + e.id, name: e.name }, e.short || null))));
    }),
    foldKeep('ex-mine', `${MINE} (${mine.length})`,
      mine.length
        ? h('div', { class: 'lick-list' }, mine.map((l) => item(l, `Written in ${KEYS[l.key].label} · plays in ${keyLabel()}`)))
        : h('p', { class: 'muted' }, 'Your own licks go here. Type or paste the tab; they are saved only on this phone and move to whatever key you choose.'),
      h('div', { class: 'row', style: 'margin-top:10px' }, addBtn)),
  );
  setSource({ title: 'Exercises', sub: `${c.scaleName} · ${c.posName}` });
}
function item(l, meta) {
  const st = state.licks;
  const status = st.status[l.id] || 'new';
  const best = st.best[l.id];
  return h('button', { class: 'lick-item', type: 'button', onclick: () => { stopPlayer(); st.open = l.id; save(); renderLicks(); window.scrollTo(0, 0); } },
    h('strong', {}, l.name),
    meta ? h('span', { class: 'meta' }, meta) : null,
    h('span', { class: 'status ' + status }, STATUS[status] + (best ? ` · best ${best} bpm` : '')));
}

function tabDisplay(n, tech) {
  let s = String(n.f);
  if (n.bendType === 'b') s = `${n.f}b${n.f + n.bend}`;
  if (n.bendType === 'br') s = `${n.f}b${n.f + n.bend}r`;
  if (n.bendType === 'pb') s = `${n.f + n.bend}pb${n.f}`;
  if (n.vib) s += '~';
  return (tech === '/' || tech === '\\' ? tech : '') + s;
}

function drawTab(container, parsed, offset) {
  const NS = 'http://www.w3.org/2000/svg';
  const minDur = Math.min(...parsed.events.map((e) => e.dur));
  const uw = Math.max(30, 30 / minDur);
  const left = 28, top = 22, gap = 18;
  const width = left + parsed.length * uw + 30;
  const height = top + gap * 5 + 26;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('class', 'tab-svg');
  const add = (parent, name, attrs, text) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  ['e', 'B', 'G', 'D', 'A', 'E'].forEach((n, i) => {
    add(svg, 'line', { x1: left - 6, x2: width - 8, y1: top + i * gap, y2: top + i * gap, class: 'tline' });
    add(svg, 'text', { x: 8, y: top + i * gap + 4, class: 'sname' }, n);
  });
  for (let b = 0; b <= parsed.length; b += 8) {
    const x = left + b * uw - 6;
    add(svg, 'line', { x1: x, x2: x, y1: top, y2: top + gap * 5, class: 'bar' });
  }
  const evEls = parsed.events.map((ev) => {
    const g = add(svg, 'g', { class: 'ev' });
    const x = left + ev.t * uw + 6;
    ev.notes.forEach((n) => {
      const y = top + (n.str - 1) * gap;
      const label = tabDisplay({ ...n, f: n.f + offset }, ev.tech);
      add(g, 'rect', { x: x - 3, y: y - 9, width: label.length * 9 + 4, height: 18, rx: 3, class: 'bg' });
      add(g, 'text', { x, y: y + 5, class: 'fn' }, label);
      if (ev.tech === 'h' || ev.tech === 'p') add(g, 'text', { x: x - 8, y: y - 10, class: 'tech' }, ev.tech.toUpperCase());
    });
    return g;
  });
  container.replaceChildren(svg);
  return {
    mark(i) { evEls.forEach((e, k) => e.classList.toggle('hot', k === i)); },
    scrollTo(i) {
      const ev = parsed.events[i];
      if (!ev) return;
      const x = left + ev.t * uw;
      if (x < container.scrollLeft + 30 || x > container.scrollLeft + container.clientWidth - 60) container.scrollLeft = Math.max(0, x - 60);
    },
  };
}

function renderLickDetail(v, lick) {
  const st = state.licks;
  const parsed = parsedOf(lick);
  const keyPc = state.key;
  const offset = transposeOffset(lick, keyPc, parsed.events);
  if (!st.bpm[lick.id]) st.bpm[lick.id] = lick.bpm;
  const getBpm = () => st.bpm[lick.id];
  const sp = lickSpell(lick);

  const tabBox = h('div', { class: 'tab-wrap' });
  const tab = drawTab(tabBox, parsed, offset);
  const neck = h('div', { class: 'neck-wrap' });
  const allNotes = [];
  const seen = new Set();
  parsed.events.forEach((e) => e.notes.forEach((n) => {
    const f = n.f + offset;
    const k = n.s + ':' + f;
    if (seen.has(k)) return;
    seen.add(k);
    const midi = OPEN[n.s] + f;
    allNotes.push({ s: n.s, f, midi, kind: intervalOf(midi, keyPc) === 0 ? 'root' : 'in', label: labelFor(midi, keyPc, sp) });
  }));
  const frets = allNotes.map((n) => n.f);
  let from = Math.max(0, Math.min(...frets) - 1);
  if (from <= 1) from = 0;
  const to = Math.max(...frets) + 1;
  let board;
  const drawNeck = () => {
    const vertical = isVertical();
    const fit = !vertical && to - from <= 9;
    neck.classList.toggle('vertical', vertical);
    neck.classList.toggle('fit', fit);
    board = drawFretboard(neck, allNotes, {
      from, to, vertical, fit, lefty: state.settings.lefty,
      onTap: (n) => playNote(n.midi, { string: n.s, length: 1.2 }),
    });
  };
  drawNeck();
  renderLicks.redraw = drawNeck;

  function start() {
    const countIn = st.countIn ? 4 : 0;
    const evs = parsed.events;
    const lastOnString = new Map();
    let timers = [];
    const spu = () => 60 / getBpm() / 2; // seconds per eighth note
    const sched = new Scheduler(
      (i) => (i < countIn ? spu() * 2 : spu() * evs[(i - countIn) % evs.length].dur),
      (time, i) => {
        if (i < countIn) { click(time, i === 0 ? 2 : 1); return true; }
        const j = i - countIn;
        if (j >= evs.length && !st.loop) { timers.push(atTime(time + 0.4, () => stopPlayer())); return false; }
        const k = j % evs.length;
        const ev = evs[k];
        if (k === 0) lastOnString.clear();
        if (st.clickAlong) {
          for (let u = Math.ceil(ev.t / 2) * 2; u < ev.t + ev.dur; u += 2) click(time + (u - ev.t) * spu(), u % 8 === 0 ? 2 : 1);
        }
        const isLast = k === evs.length - 1;
        ev.notes.forEach((n) => {
          const midi = OPEN[n.s] + n.f + offset;
          const len = Math.max(0.25, ev.dur * spu() * (isLast ? 3 : 1.6));
          const opts = {
            when: time, string: n.s, length: len,
            gain: ev.tech === 'h' || ev.tech === 'p' ? 0.5 : 0.75,
            vibrato: n.vib,
          };
          if (ev.tech === '/' || ev.tech === '\\') {
            opts.slideFrom = lastOnString.get(n.s) ?? (midi + (ev.tech === '/' ? -2 : 2));
          }
          if (n.bendType === 'b' || n.bendType === 'br') {
            opts.bend = n.bend; opts.release = n.bendType === 'br';
            opts.bendAt = 0.03; opts.bendTime = Math.min(0.2, ev.dur * spu() * 0.45);
          }
          if (n.bendType === 'pb') opts.preBend = n.bend;
          playNote(midi, opts);
          lastOnString.set(n.s, midi + (n.bendType === 'b' ? n.bend : 0));
        });
        timers.push(atTime(time, () => {
          tab.mark(k); tab.scrollTo(k);
          board.clear();
          ev.notes.forEach((n) => board.highlight(n.s, n.f + offset, true));
        }));
        if (timers.length > 200) timers = timers.slice(-50);
        return true;
      });
    setPlayer({
      label: lick.name, sub: `${lick.style} · key of ${sp.root}`,
      stop: () => { sched.stop(); timers.forEach(clearTimeout); tab.mark(-1); board && board.clear(); },
    });
    sched.start();
    logActivity('Lick: ' + lick.name);
    if ((st.status[lick.id] || 'new') === 'new') { st.status[lick.id] = 'learning'; save(); statusRow.sync(); }
  }

  const bestText = h('span', { class: 'muted small' });
  const syncBest = () => { bestText.textContent = st.best[lick.id] ? `Your best clean tempo: ${st.best[lick.id]} bpm` : 'No best tempo saved yet'; };
  syncBest();
  const saveBest = h('button', { class: 'btn small', type: 'button', onclick: () => {
    st.best[lick.id] = getBpm(); save(); syncBest(); toast(`Saved ${getBpm()} bpm as your best for "${lick.name}"`);
  } }, 'I can play it at this tempo');

  const statusRow = h('div', { class: 'chips wrap' });
  statusRow.sync = () => {
    const cur = st.status[lick.id] || 'new';
    statusRow.replaceChildren(...Object.entries(STATUS).map(([k, label]) => h('button', {
      class: 'chip' + (cur === k ? ' active' : ''), type: 'button', onclick: () => { st.status[lick.id] = k; save(); statusRow.sync(); },
    }, label)));
  };
  statusRow.sync();

  fill(v, 
    h('button', { class: 'btn small back', type: 'button', onclick: () => { stopPlayer(); st.open = null; save(); renderLicks(); } }, '‹ Back'),
    lick.drill
      ? h('section', { class: 'card' },
        h('div', { class: 'title-row' }, h('h2', {}, lick.name), h('span', { class: 'tag-label' }, lick.scale)),
        h('pre', { class: 'drill-tab' }, lick.text),
        lick.info.fingering ? h('p', { class: 'small fingering' }, lick.info.fingering) : null,
        neck,
        drillExtras(lick, start),
        h('div', { class: 'row' }, toggle(st, 'loop', 'Loop'), toggle(st, 'countIn', 'Count-in'), toggle(st, 'clickAlong', 'Click')),
        more(h('p', {}, lick.info.listen)),
        subdivisionControl(lick, start))
      : h('section', { class: 'card' },
        h('h2', {}, lick.name),
        h('p', { class: 'lede' }, `${lick.style} · ${lick.scale} · key of ${sp.root}`),
        tabBox,
        neck,
        lick.tip ? h('p', {}, lick.tip) : null,
        h('div', { class: 'row' }, toggle(st, 'loop', 'Loop'), toggle(st, 'countIn', 'Count-in'), toggle(st, 'clickAlong', 'Click')),
        more(h('p', {}, 'Tab: each line is a string (high e at the top), numbers are frets. b = bend (7b9 = bend fret 7 up to the pitch of fret 9), r = release, pb = pre-bend, H/P = hammer-on/pull-off, / = slide, ~ = vibrato.'),
          h('p', { class: 'muted' }, 'Start slowly with − in the bar below, and only speed up once it is clean.'))),
    h('section', { class: 'card' },
      h('h3', {}, 'How is it going?'),
      statusRow,
      h('div', { class: 'row spread', style: 'margin-top:8px' }, bestText, saveBest)),
    lick.custom ? h('section', { class: 'card' },
      h('p', { class: 'muted small' }, `Your own lick, written in ${KEYS[lick.key].label}. It's kept only on this phone (and in your backup file).`),
      h('button', { class: 'btn small danger', type: 'button', onclick: () => {
        if (!confirm(`Delete "${lick.name}"? This can't be undone.`)) return;
        stopPlayer();
        st.custom = st.custom.filter((l) => l.id !== lick.id);
        st.open = null; save(); renderLicks();
      } }, 'Delete this lick')) : null,
  );
  setSource({
    title: lick.name, sub: `${lick.style} · key of ${sp.root}`, start,
    getBpm, setBpm: (b) => { st.bpm[lick.id] = b; }, min: 30, max: 200,
  });
  logView('Lick: ' + lick.name);
}

/* ---------- Add your own lick (kept only on this phone) ---------- */
function renderAddLick(v) {
  const st = state.licks;
  renderLicks.redraw = null;
  const name = h('input', { type: 'text', placeholder: 'e.g. Slow blues bend from book 2', maxlength: 60 });
  const keySel = h('select', { 'aria-label': 'Key it is written in' }, KEYS.map((k) => h('option', { value: k.pc }, k.label)));
  keySel.value = String(state.key);
  const bpm = h('input', { type: 'number', min: 30, max: 200, value: 80, inputmode: 'numeric' });
  const tip = h('input', { type: 'text', placeholder: 'Optional note to yourself', maxlength: 200 });
  const tabIn = h('textarea', { class: 'tab-input', rows: 8, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
    placeholder: 'e|-----------------5----|\nB|-----------5-8b10---8-|\nG|-----5h7-------------|\nD|--7------------------|\nA|---------------------|\nE|---------------------|' });
  const msg = h('p', { class: 'small' });
  const check = () => {
    try {
      const tokens = parseTextTab(tabIn.value);
      const n = parseTab(tokens).events.length;
      msg.className = 'small'; msg.style.color = 'var(--good)';
      msg.textContent = `Read ${n} note${n === 1 ? '' : 's'}. Looks good.`;
      return tokens;
    } catch (e) {
      msg.className = 'small'; msg.style.color = 'var(--danger)';
      msg.textContent = e.message;
      return null;
    }
  };
  tabIn.addEventListener('input', () => { if (tabIn.value.trim()) check(); else msg.textContent = ''; });
  const done = () => { st.adding = false; save(); renderLicks(); window.scrollTo(0, 0); };
  const saveIt = () => {
    const tokens = check();
    if (!tokens) return;
    const lick = {
      id: 'my-' + Date.now().toString(36), custom: true,
      name: name.value.trim() || 'My lick', style: MINE, scale: 'Your own lick',
      key: parseInt(keySel.value, 10), bpm: Math.max(30, Math.min(200, parseInt(bpm.value, 10) || 80)),
      tab: tokens, tip: tip.value.trim(), spellMode: 5,
    };
    st.custom = [...(st.custom || []), lick];
    st.open = lick.id;
    toast('Lick saved on this phone');
    done();
  };
  fill(v, 
    h('button', { class: 'btn small back', type: 'button', onclick: done }, '‹ Back'),
    h('section', { class: 'card' },
      h('h2', {}, 'Add your own lick'),
      h('p', { class: 'lede' }, 'Type or paste tab from your books. It is saved only on this phone, never in the public copy of the app, and it moves to whatever key you choose at the top.'),
      h('label', { class: 'field' }, h('span', {}, 'Name'), name),
      h('div', { class: 'row', style: 'margin-top:8px' },
        h('label', { class: 'field' }, h('span', {}, 'Key it is written in'), keySel),
        h('label', { class: 'field' }, h('span', {}, 'Speed (bpm)'), bpm)),
      h('label', { class: 'field', style: 'margin-top:8px' }, h('span', {}, 'Tab: six lines, high e on top'), tabIn),
      msg,
      h('label', { class: 'field' }, h('span', {}, 'Note'), tip),
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', { class: 'btn primary', type: 'button', onclick: saveIt }, 'Save lick'),
        h('button', { class: 'btn', type: 'button', onclick: done }, 'Cancel')),
      more(
        h('p', {}, 'Write it the way books do: one line per string, numbers are frets, dashes in between. Notes stacked on top of each other play together.'),
        h('p', {}, 'It understands h (hammer-on), p (pull-off), / or s (slide), b (bend: 7b9 bends fret 7 up to the pitch of fret 9), r (release: 7b9r7) and ~ (vibrato).'),
        h('p', { class: 'muted' }, 'Tab has no rhythm, so every note plays as an even eighth note and the last one rings. Set the key the book wrote it in, so it moves to your key correctly.'))),
  );
  setSource({ title: 'Add your own lick', sub: 'Paste tab from your books' });
}

// Below the fretboard on a drill: one lick idea, and the backing vamp as a play button.
function drillExtras(d) {
  const i = d.info;
  const st = state.licks;
  const backingBtn = h('button', { class: 'btn small backing', type: 'button', html: `${ICON_PLAY}<span>Backing · ${i.backingName}</span>` });
  backingBtn.addEventListener('click', () => {
    if (isPlaying() && backingBtn.classList.contains('on')) { stopPlayer(); return; }
    audio();
    const loop = chordLoop({ chords: i.backing, getBpm: () => st.bpm[d.id] || d.bpm });
    setPlayer({
      label: `Backing · ${i.backingName}`, sub: 'Play the drill over it on your guitar',
      stop: () => { loop.stop(); backingBtn.classList.remove('on'); backingBtn.innerHTML = `${ICON_PLAY}<span>Backing · ${i.backingName}</span>`; },
    });
    backingBtn.classList.add('on');
    backingBtn.innerHTML = `${ICON_STOP}<span>Stop backing</span>`;
    loop.start();
    logActivity('Backing: ' + i.backingName);
  });
  return h('div', {},
    h('p', { class: 'lick-tip' }, h('b', {}, 'Make it a lick · '), i.lick),
    h('div', { class: 'row' }, backingBtn));
}

// "One note per beat / Triplets": changes how the drill is played at the same bpm.
function subdivisionControl(d, start) {
  const st = state.licks;
  const cur = st.drillSub || 'triplet';
  return h('div', { class: 'sub-control' }, segmented([['beat', 'One note per beat'], ['triplet', 'Triplets']], cur, (id) => {
    if (id === cur) return;
    const was = isPlaying() && !document.querySelector('.backing.on');
    stopPlayer();
    st.drillSub = id; save();
    renderLicks();
    if (was) { const p = document.querySelector('#player .play'); if (p && !p.disabled) p.click(); }
  }, 'Notes per beat', true));
}
