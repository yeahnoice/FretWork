// Shared pieces: saved state, DOM helpers, the one key for the whole app, the player bar,
// the drone, the wake lock and the practice timer.
import { KEYS, INTERVAL_LABELS, intervalOf, nameIn, keyName } from './theory.js';
import { audio, setVolume, startDrone, stopDrone, droneOn } from './audio.js';

export const APP_VERSION = '1.1.0';

/* ---------- Saved state (this device only) ---------- */
const STORE_KEY = 'fretwork-state-v1';
export const defaults = {
  key: 9,
  settings: { labels: 'notes', lefty: false, volume: 0.8, orient: 'auto', theme: 'light' },
  scales: { tab: 'scales', type: 'minorPent', pos: 1, showRest: false, bpm: 80 },
  practice: { view: 'metro', tuning: 'standard' },
  folds: {},
  modes: { mode: 1, pos: 1, showRest: false, bpm: 80, play: 'scale' },
  licks: { style: 'All', open: null, custom: [], bpm: {}, best: {}, status: {}, loop: true, countIn: true, clickAlong: false },
  progs: { view: 'key', minor: false, group: 'Essentials', open: null, bpm: {}, hideNames: false },
  trainer: { mode: 'call', set: '145', random: false, time: 4, best: { call: 0, ear: 0 }, gig: 'random', gigBpm: 90, gigHide: true },
  tools: { bpm: 80, beats: 4, sub: 1, accent: true, trainer: false, trainStep: 2, trainBars: 4, trainMax: 140,
    droneFifth: true, droneOct: false },
  log: [],
  timer: { running: false, startedAt: 0, acc: 0, items: [] },
};
function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY));
    const s = structuredClone(defaults);
    if (!raw) return s;
    for (const k of Object.keys(s)) {
      if (raw[k] == null) continue;
      s[k] = Array.isArray(s[k]) ? raw[k] : (typeof s[k] === 'object' ? { ...s[k], ...raw[k] } : raw[k]);
    }
    // Older versions kept a key on every screen: start from the Scales key.
    if (raw.key == null && raw.scales && raw.scales.key != null) s.key = raw.scales.key;
    if (raw.trainer && raw.trainer.random == null) s.trainer.random = raw.trainer.key === -1;
    return s;
  } catch (e) {
    return structuredClone(defaults);
  }
}
export const state = loadState();
let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
  }, 150);
}
setVolume(state.settings.volume);

export function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#1d1b19' : '#f8f5f0';
}
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- DOM helpers ---------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false || kid === '') continue;
    e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return e;
}
export const ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';
export const ICON_STOP = '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

export function toast(msg, action) {
  const t = $('#toast');
  t.replaceChildren(h('span', {}, msg));
  if (action) t.append(h('button', { class: 'btn small primary', onclick: () => { t.hidden = true; action.fn(); } }, action.label));
  t.hidden = false;
  clearTimeout(toast.timer);
  if (!action) toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
}

/** Segmented switch: [[id, label], ...] */
export function segmented(options, value, onChange, label, full) {
  const wrap = h('div', { class: 'seg' + (full ? ' full' : ''), role: 'group', 'aria-label': label || '' });
  options.forEach(([id, text]) => wrap.append(h('button', {
    type: 'button', class: id === value ? 'active' : '', onclick: () => onChange(id),
  }, text)));
  return wrap;
}
/** Reading folded away behind "More". */
export function more(...kids) {
  return h('details', { class: 'more' }, h('summary', {}, 'More'), h('div', {}, ...kids));
}
/** Shape picker in two rows: Box (positions, plus Whole neck if asked) and Diagonal.
    current: 1-based shape number, 0 = whole neck. pick(n) is called with the same numbering. */
export function shapePicker(shapes, current, pick, { wholeNeck = false } = {}) {
  const chip = (n, label, sub) => h('button', {
    class: 'chip' + (current === n ? ' active' : ''), type: 'button', 'aria-pressed': String(current === n),
    onclick: () => pick(n),
  }, label, sub ? h('small', {}, sub) : null);
  const boxes = [], diags = [];
  shapes.forEach((p, i) => {
    if (p.diagonal) diags.push(chip(i + 1, p.short, `${p.octaves} oct · fr ${p.minF}–${p.maxF}`));
    else boxes.push(chip(i + 1, `Pos ${i + 1}`, `fr ${p.minF}–${p.maxF}`));
  });
  if (wholeNeck) boxes.push(chip(0, 'Whole neck'));
  const row = (label, kids) => (kids.length ? h('div', { class: 'pick-row' },
    h('span', { class: 'pick-label' }, label), h('div', { class: 'chips', role: 'group', 'aria-label': label + ' shapes' }, kids)) : null);
  return h('div', { class: 'shape-pick' }, row('Box', boxes), row('Diagonal', diags));
}
export function toggle(obj, key, label, after) {
  const box = h('input', { type: 'checkbox' });
  box.checked = !!obj[key];
  box.addEventListener('change', () => { obj[key] = box.checked; save(); after && after(); });
  return h('label', { class: 'toggle' }, box, label);
}

export function isVertical() {
  if (state.settings.orient === 'h') return false;
  if (state.settings.orient === 'v') return true;
  return window.innerHeight > window.innerWidth;
}
export function labelFor(midi, rootPc, sp) {
  if (state.settings.labels === 'none') return '';
  if (state.settings.labels === 'intervals') return INTERVAL_LABELS[intervalOf(midi, rootPc)];
  return nameIn(sp, midi % 12, rootPc);
}
// Root note in the lowest octave (E2 to D#3).
export function lowRoot(pc) { return 40 + ((pc - 4 + 12) % 12); }

/* ---------- Navigation hooks (filled in by app.js) ---------- */
export const nav = { show: () => {}, active: null, rerender: () => {} };

/* ---------- One key for the whole app ---------- */
export const keyLabel = (pc = state.key) => keyName(pc);
export function setKey(pc) {
  if (pc === state.key) return;
  state.key = pc;
  save();
  stopPlayer();
  if (droneOn()) droneStart();
  syncKey();
  nav.rerender();
}
export function syncKey() {
  const sel = $('#keySel');
  if (!sel) return;
  if (!sel.options.length) KEYS.forEach((k) => sel.append(h('option', { value: k.pc }, k.label)));
  sel.value = String(state.key);
  $('#keyText').textContent = keyLabel();
  renderBar();
}

/* ---------- One player at a time + the player bar ---------- */
let currentPlayer = null; // { stop(), label, sub }
let source = null; // what the Play button plays on this screen
export function isPlaying() { return !!currentPlayer; }
export function stopPlayer() {
  if (currentPlayer) { const p = currentPlayer; currentPlayer = null; p.stop(); }
  updateWakeLock();
  renderBar();
}
export function setPlayer(p) {
  stopPlayer();
  currentPlayer = p;
  updateWakeLock();
  renderBar();
}
/**
 * Tell the bar what this screen plays.
 * src: { title, sub, start(), getBpm(), setBpm(v), min, max }, or just { title, sub } as a hint.
 */
export function setSource(src) { source = src; renderBar(); }
export function updateSource(patch) { if (source) Object.assign(source, patch); renderBar(); }

const bar = {};
function buildBar() {
  const el = $('#player');
  bar.play = h('button', { class: 'play', type: 'button', 'aria-label': 'Play', onclick: () => {
    if (currentPlayer) { stopPlayer(); return; }
    if (source && source.start) { audio(); source.start(); }
  } });
  bar.title = h('b');
  bar.sub = h('span');
  bar.bpm = h('output');
  const step = (d) => {
    if (!source || !source.getBpm) return;
    const v = Math.max(source.min || 30, Math.min(source.max || 240, source.getBpm() + d));
    source.setBpm(v); save(); renderBar();
  };
  bar.tempo = h('div', { class: 'tempo' },
    h('button', { type: 'button', 'aria-label': 'Slower', onclick: () => step(-5) }, '−'),
    bar.bpm,
    h('button', { type: 'button', 'aria-label': 'Faster', onclick: () => step(5) }, '+'));
  bar.drone = h('button', { class: 'drone', type: 'button', onclick: () => {
    if (droneOn()) stopDrone(); else { audio(); droneStart(); logActivity('Drone'); }
    renderBar(); updateWakeLock();
  } });
  el.replaceChildren(bar.play, h('div', { class: 'what' }, bar.title, bar.sub), bar.tempo, bar.drone);
}
export function renderBar() {
  if (!bar.play) buildBar();
  const playing = !!currentPlayer;
  const canPlay = !!(source && source.start);
  bar.play.disabled = !playing && !canPlay;
  bar.play.classList.toggle('on', playing);
  bar.play.innerHTML = playing ? ICON_STOP : ICON_PLAY;
  bar.play.setAttribute('aria-label', playing ? 'Stop' : 'Play');
  bar.title.textContent = (playing && currentPlayer.label) || (source && source.title) || 'Fretwork';
  bar.sub.textContent = playing ? (currentPlayer.sub || (source && source.sub) || 'Playing') : ((source && source.sub) || '');
  const showTempo = !!(source && source.getBpm);
  bar.tempo.hidden = !showTempo;
  if (showTempo) bar.bpm.innerHTML = `${source.getBpm()}<small>bpm</small>`;
  const on = droneOn();
  bar.drone.classList.toggle('on', on);
  bar.drone.textContent = on ? `Drone ${keyLabel()}` : 'Drone';
  bar.drone.setAttribute('aria-label', on ? 'Stop the drone' : `Start a drone on ${keyLabel()}`);
}
export function droneStart() {
  startDrone(lowRoot(state.key), { fifth: state.tools.droneFifth, octave: state.tools.droneOct });
}

// Keep the phone screen awake while sound or the timer is running.
let wakeLock = null;
export async function updateWakeLock() {
  const want = !!currentPlayer || droneOn() || state.timer.running;
  try {
    if (want && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) { /* not supported or denied */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updateWakeLock(); });

/* ---------- Practice timer ---------- */
export function elapsedMs() {
  const t = state.timer;
  return t.acc + (t.running ? Date.now() - t.startedAt : 0);
}
export function fmtClock(ms) {
  const s = Math.floor(ms / 1000);
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0');
}
export function timerStart() {
  const t = state.timer;
  if (t.running) return;
  if (!t.acc) t.items = [];
  t.running = true;
  t.startedAt = Date.now();
  if (!t.firstStart) t.firstStart = Date.now();
  save(); syncTimerUI(); updateWakeLock();
}
export function timerPause() {
  const t = state.timer;
  if (!t.running) return;
  t.acc += Date.now() - t.startedAt;
  t.running = false;
  save(); syncTimerUI(); updateWakeLock();
}
export function timerFinish(note = '') {
  const t = state.timer;
  const ms = elapsedMs();
  if (ms >= 30000) {
    state.log.unshift({
      id: Date.now().toString(36), date: new Date(t.firstStart || Date.now()).toISOString(),
      minutes: Math.max(1, Math.round(ms / 60000)), items: t.items.slice(0, 30), note,
    });
    toast(`Saved ${Math.max(1, Math.round(ms / 60000))} min of practice`);
  } else if (ms > 0) {
    toast('Less than 30 seconds, so not saved');
  }
  state.timer = { running: false, startedAt: 0, acc: 0, items: [] };
  save(); syncTimerUI(); updateWakeLock();
  if (nav.active === 'progress') nav.rerender();
}
export function logActivity(label) {
  const t = state.timer;
  if (!(t.running || t.acc)) return;
  if (!t.items.includes(label)) { t.items.push(label); save(); }
}
// Only count what you looked at while the timer runs.
export function logView(label) { if (state.timer.running) logActivity(label); }
export function syncTimerUI() {
  const pill = $('#timerPill');
  const t = state.timer;
  pill.classList.toggle('running', t.running);
  pill.classList.toggle('paused', !t.running && t.acc > 0);
  $('#timerPillText').textContent = t.running || t.acc ? fmtClock(elapsedMs()) : 'Practise';
  const big = $('#timerBig');
  if (big) big.textContent = fmtClock(elapsedMs());
}

/** Put content into an element, skipping empty pieces (so nothing shows up as "null"). */
const clean = (kids) => kids.flat().filter((k) => k != null && k !== false && k !== '');
export function fill(el, ...kids) { el.replaceChildren(...clean(kids)); }
export function add(el, ...kids) { el.append(...clean(kids)); }

/** A section folded away behind its title ("Progressions to play this over ▾"). */
export function fold(title, ...kids) {
  return h('details', { class: 'card fold' }, h('summary', {}, title), h('div', { class: 'fold-body' }, ...kids));
}
/** Like fold(), but remembers whether you left it open (key = a short name). */
export function foldKeep(key, title, ...kids) {
  const d = fold(title, ...kids);
  if (state.folds[key]) d.open = true;
  d.addEventListener('toggle', () => { state.folds[key] = d.open; save(); });
  return d;
}
