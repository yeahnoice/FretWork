// Practice tab: metronome + drone, practice timer, history. Plus the settings sheet (gear icon).
import { Scheduler, atTime, click, setVolume, droneOn } from '../audio.js';
import {
  state, defaults, save, $, h, more, toggle, segmented, toast, keyLabel, applyTheme, nav, APP_VERSION,
  setPlayer, stopPlayer, setSource, updateSource, renderBar, droneStart, logActivity,
  elapsedMs, fmtClock, timerStart, timerPause, timerFinish, syncTimerUI,
} from '../core.js';
import { fill, add, fold, foldKeep } from '../core.js';
import { renderTuner } from './tuner.js';

export function renderPractice() {
  const v = $('#view-practice');
  const p = state.practice || (state.practice = { view: 'metro' });
  const seg = segmented([['metro', 'Metronome'], ['tuner', 'Tuner'], ['log', 'Progress']], p.view,
    (id) => { stopPlayer(); p.view = id; save(); renderPractice(); }, 'Section', true);
  const body = h('div', { style: 'margin-top:14px' });
  fill(v, seg, body);
  if (p.view === 'log') renderProgress(body);
  else if (p.view === 'tuner') renderTuner(body);
  else renderMetronome(body);
}

/* ---------- Metronome + drone ---------- */
function renderMetronome(body) {
  const st = state.tools;
  const bpmEl = h('div', { class: 'metro-bpm' });
  const beatsEl = h('div', { class: 'beats' });
  const range = h('input', { type: 'range', min: 30, max: 250, step: 1, 'aria-label': 'Tempo' });
  const show = () => { range.value = st.bpm; bpmEl.innerHTML = `${st.bpm}<small>bpm</small>`; };
  const setBpm = (b) => { st.bpm = Math.max(30, Math.min(250, Math.round(b))); show(); save(); updateSource({}); };
  range.addEventListener('input', () => setBpm(parseInt(range.value, 10)));
  show();
  const drawBeats = () => beatsEl.replaceChildren(...Array.from({ length: st.beats }, (_, i) => h('span', { class: i === 0 ? 'first' : '' })));
  drawBeats();

  const taps = [];
  const tap = () => {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps.length = 0;
    taps.push(now);
    if (taps.length > 5) taps.shift();
    if (taps.length >= 2) setBpm(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)));
  };

  function start() {
    const timers = [];
    let barCount = 0;
    const sched = new Scheduler(() => 60 / st.bpm / st.sub, (time, i) => {
      const perBar = st.beats * st.sub;
      const pos = i % perBar;
      const beat = Math.floor(pos / st.sub);
      const onBeat = pos % st.sub === 0;
      if (pos === 0 && i > 0) {
        barCount++;
        if (st.trainer && barCount % st.trainBars === 0 && st.bpm < st.trainMax) {
          const next = Math.min(st.trainMax, st.bpm + st.trainStep);
          st.bpm = next;
          timers.push(atTime(time, () => { show(); save(); renderBar(); }));
        }
      }
      click(time, onBeat ? (beat === 0 && st.accent ? 2 : 1) : 0);
      if (onBeat) timers.push(atTime(time, () => [...beatsEl.children].forEach((b, k) => b.classList.toggle('lit', k === beat))));
      if (timers.length > 100) timers.splice(0, 60);
      return true;
    });
    setPlayer({
      label: 'Metronome', sub: `${st.beats} beats per bar`,
      stop: () => { sched.stop(); timers.forEach(clearTimeout); [...beatsEl.children].forEach((b) => b.classList.remove('lit')); },
    });
    sched.start();
    logActivity('Metronome');
  }

  const sel = (opts, val, onChange) => {
    const s = h('select', {}, opts.map(([v2, l]) => h('option', { value: v2 }, l)));
    s.value = String(val);
    s.addEventListener('change', () => onChange(parseInt(s.value, 10)));
    return s;
  };
  const num = (key, min, max) => {
    const inp = h('input', { type: 'number', min, max, value: st[key], inputmode: 'numeric' });
    inp.addEventListener('change', () => { st[key] = Math.max(min, Math.min(max, parseInt(inp.value, 10) || min)); inp.value = st[key]; save(); });
    return inp;
  };
  const restartDrone = () => { if (droneOn()) droneStart(); };

  add(body, 
    h('section', { class: 'card' },
      h('h2', {}, 'Metronome'),
      bpmEl, beatsEl,
      h('div', { class: 'tempo-row' },
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Slower', onclick: () => setBpm(st.bpm - 1) }, '−'),
        range,
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Faster', onclick: () => setBpm(st.bpm + 1) }, '+')),
      h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { class: 'btn small grow', type: 'button', onpointerdown: tap }, 'Tap tempo'))),
    foldKeep('metro-options', 'Beats, clicks and accents',
      h('div', { class: 'row' },
        h('label', { class: 'field' }, h('span', {}, 'Beats per bar'), sel([2, 3, 4, 5, 6, 7].map((n) => [n, String(n)]), st.beats, (n) => { st.beats = n; save(); drawBeats(); })),
        h('label', { class: 'field' }, h('span', {}, 'Clicks per beat'), sel([[1, 'Quarter notes'], [2, 'Eighths'], [3, 'Triplets'], [4, 'Sixteenths']], st.sub, (n) => { st.sub = n; save(); }))),
      toggle(st, 'accent', 'Accent beat 1')),
    foldKeep('speed-trainer', 'Speed trainer',
      h('p', { class: 'muted small' }, 'Raises the tempo automatically: great for building up a lick from slow to fast.'),
      toggle(st, 'trainer', 'Turn on speed trainer'),
      h('div', { class: 'row' },
        h('label', { class: 'field' }, h('span', {}, 'Add bpm'), num('trainStep', 1, 20)),
        h('label', { class: 'field' }, h('span', {}, 'Every … bars'), num('trainBars', 1, 32)),
        h('label', { class: 'field' }, h('span', {}, 'Stop at bpm'), num('trainMax', 40, 250)))),
    foldKeep('drone', 'Drone',
      h('p', { class: 'lede' }, `A steady low ${keyLabel()} under everything. Turn it on with Drone in the bar below.`),
      h('div', { class: 'row' }, toggle(st, 'droneFifth', 'Add the 5th', restartDrone), toggle(st, 'droneOct', 'Add the octave', restartDrone)),
      h('p', { class: 'muted small' }, 'Practising scales and modes against a drone trains your ear to hear each note\'s relationship to the root. Leave out the 5th for Locrian, whose 5th is flat.')),
  );
  setSource({
    title: 'Metronome', sub: `${st.beats} beats per bar`, start,
    getBpm: () => st.bpm, setBpm: (b) => { st.bpm = b; show(); }, min: 30, max: 250,
  });
}

/* ---------- Timer + progress ---------- */
function dayKey(d) { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; }
function renderProgress(body) {
  const t = state.timer;
  const log = state.log;
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - (6 - i)); return d; });
  const perDay = new Map();
  log.forEach((e) => perDay.set(dayKey(e.date), (perDay.get(dayKey(e.date)) || 0) + e.minutes));
  const weekMin = days.reduce((a, d) => a + (perDay.get(dayKey(d)) || 0), 0);
  const maxMin = Math.max(10, ...days.map((d) => perDay.get(dayKey(d)) || 0));
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    if (perDay.get(dayKey(d))) streak++;
    else if (i > 0) break;
  }
  const totalH = (log.reduce((a, e) => a + e.minutes, 0) / 60).toFixed(1);
  const redo = () => renderPractice();

  const note = h('input', { type: 'text', placeholder: 'Optional note, e.g. "Dorian over Dm7, felt good"' });
  const timerBtns = h('div', { class: 'row' },
    t.running
      ? h('button', { class: 'btn', type: 'button', onclick: () => { timerPause(); redo(); } }, 'Pause')
      : h('button', { class: 'btn primary', type: 'button', onclick: () => { timerStart(); redo(); } }, t.acc ? 'Resume' : 'Start'),
    (t.running || t.acc) ? h('button', { class: 'btn', type: 'button', onclick: () => timerFinish(note.value.trim()) }, 'Finish & save') : null,
    (t.running || t.acc) ? h('button', { class: 'btn danger', type: 'button', onclick: () => { if (confirm('Throw away this session without saving?')) { state.timer = { running: false, startedAt: 0, acc: 0, items: [] }; save(); syncTimerUI(); redo(); } } }, 'Discard') : null);

  const mDate = h('input', { type: 'date', value: now.toISOString().slice(0, 10) });
  const mMin = h('input', { type: 'number', min: 1, max: 600, value: 20, inputmode: 'numeric' });
  const mWhat = h('input', { type: 'text', placeholder: 'What did you practise?' });
  const addManual = () => {
    const minutes = parseInt(mMin.value, 10);
    if (!minutes) return;
    const d = mDate.value ? new Date(mDate.value + 'T12:00:00') : new Date();
    state.log.push({ id: Date.now().toString(36), date: d.toISOString(), minutes, items: mWhat.value.trim() ? [mWhat.value.trim()] : [], note: '' });
    state.log.sort((a, b) => b.date.localeCompare(a.date));
    save(); toast('Added'); redo();
  };

  add(body, 
    h('section', { class: 'card' },
      h('h2', {}, 'Practice timer'),
      h('div', { class: 'timer-big', id: 'timerBig' }, fmtClock(elapsedMs())),
      timerBtns,
      (t.running || t.acc) ? h('div', { style: 'margin-top:10px' }, note) : null,
      t.items.length ? h('p', { class: 'small', style: 'margin-top:10px' }, h('span', { class: 'muted' }, 'This session: '), t.items.map((i) => h('span', { class: 'tag' }, i))) : null,
      more(h('p', {}, 'While the timer runs, the app notes which scales, modes, licks and progressions you use. You can also start it from the button at the top.'))),
    h('section', { class: 'card' },
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('b', {}, weekMin), h('span', {}, 'min this week')),
        h('div', { class: 'stat' }, h('b', {}, streak), h('span', {}, streak === 1 ? 'day streak' : 'days streak')),
        h('div', { class: 'stat' }, h('b', {}, totalH), h('span', {}, 'hours total'))),
      h('div', { class: 'bars', 'aria-label': 'Minutes per day, last 7 days' }, days.map((d) => {
        const m = perDay.get(dayKey(d)) || 0;
        return h('div', {}, m ? h('span', {}, m) : null, h('i', { class: m ? '' : 'zero', style: `height:${Math.max(2, (m / maxMin) * 90)}px` }), d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2));
      })),
      h('p', { class: 'muted small', style: 'margin-top:10px' }, `Chord trainer best streaks: call-out ${state.trainer.best.call} · ear ${state.trainer.best.ear}`)),
    foldKeep('history', `History (${log.length})`,
      log.length ? h('ul', { class: 'log-list' }, log.slice(0, 60).map((e) => h('li', {},
        h('div', { class: 'grow' },
          h('div', { class: 'when' }, new Date(e.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), ' · ', h('b', { style: 'color:var(--text)' }, e.minutes + ' min')),
          h('div', { class: 'what' }, e.items.map((i) => h('span', { class: 'tag' }, i)), e.note ? h('div', { class: 'muted small' }, e.note) : null)),
        h('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Delete entry', onclick: () => { if (confirm('Delete this entry?')) { state.log = state.log.filter((x) => x.id !== e.id); save(); redo(); } } }, '✕'),
      ))) : h('p', { class: 'muted' }, 'No sessions yet. Start the timer, or add one below.'),
      h('details', { class: 'plain', style: 'margin-top:10px' },
        h('summary', {}, 'Add a session by hand'),
        h('div', { class: 'row', style: 'margin-top:8px' },
          h('label', { class: 'field' }, h('span', {}, 'Date'), mDate),
          h('label', { class: 'field' }, h('span', {}, 'Minutes'), mMin)),
        h('label', { class: 'field', style: 'margin-top:8px' }, h('span', {}, 'What'), mWhat),
        h('button', { class: 'btn', type: 'button', style: 'margin-top:8px', onclick: addManual }, 'Add session'))),
  );
  setSource({ title: 'Practice', sub: 'Pick a scale, lick or progression to play' });
}

/* ---------- Settings sheet ---------- */
function exportBackup() {
  const data = { app: 'fretwork', version: APP_VERSION, exported: new Date().toISOString(), log: state.log, licks: state.licks, settings: state.settings };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `fretwork-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export function openSettings() {
  const s = state.settings;
  const setSel = (opts, val, onChange) => {
    const el = h('select', {}, opts.map(([v2, l]) => h('option', { value: v2 }, l)));
    el.value = String(val);
    el.addEventListener('change', () => { onChange(el.value); save(); nav.rerender(); });
    return el;
  };
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.volume, 'aria-label': 'Volume' });
  vol.addEventListener('input', () => { s.volume = parseFloat(vol.value); setVolume(s.volume); save(); });
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.log)) throw new Error('bad');
      if (!confirm(`Replace this device's history with the backup (${data.log.length} sessions)?`)) return;
      Object.assign(state, { ...structuredClone(defaults), ...data, key: state.key, timer: state.timer });
      save(); toast('Backup restored'); close(); nav.rerender();
    } catch (e) { toast('That file is not a Fretwork backup'); }
  });
  const swText = !('serviceWorker' in navigator) ? 'offline mode not supported in this browser'
    : navigator.serviceWorker.controller ? 'ready to work offline' : 'preparing offline mode…';
  const backdrop = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === backdrop) close(); } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Settings' },
      h('div', { class: 'row spread' }, h('h2', {}, 'Settings'), h('button', { class: 'btn small', type: 'button', onclick: () => close() }, 'Done')),
      h('label', { class: 'field' }, h('span', {}, 'Colours'), setSel([['light', 'Light (paper)'], ['dark', 'Dark (for low light)'], ['auto', 'Match the phone']], s.theme, (x) => { s.theme = x; applyTheme(); })),
      h('label', { class: 'field' }, h('span', {}, 'Fretboard labels'), setSel([['notes', 'Note names'], ['intervals', 'Intervals (R, b3, 5…)'], ['none', 'No labels']], s.labels, (x) => { s.labels = x; })),
      h('label', { class: 'field' }, h('span', {}, 'Fretboard direction'), setSel([['auto', 'Automatic (turns with phone)'], ['h', 'Always sideways'], ['v', 'Always upright']], s.orient, (x) => { s.orient = x; })),
      toggle(s, 'lefty', 'Left-handed (mirrors the upright fretboard)', () => nav.rerender()),
      h('label', { class: 'field', style: 'margin-top:6px' }, h('span', {}, 'Volume'), vol),
      h('h3', { style: 'margin-top:16px' }, 'Backup'),
      h('p', { class: 'muted small' }, 'Your history is stored only on this phone. Save a backup file now and then, so a phone reset or clearing Chrome\'s data won\'t lose it.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: exportBackup }, 'Save backup file'),
        h('button', { class: 'btn', type: 'button', onclick: () => fileIn.click() }, 'Restore from file'), fileIn),
      h('p', { class: 'muted small', style: 'margin-top:12px' }, `Fretwork version ${APP_VERSION} · ${swText}`)));
  function close() { backdrop.remove(); }
  document.body.append(backdrop);
}
void stopPlayer;
