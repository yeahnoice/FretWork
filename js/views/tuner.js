// Tuner: listens through the microphone, finds the pitch, and shows how far each string is
// from its target, for standard tuning and the five alternate tunings.
import { noteName } from '../theory.js';
import { audio, playNote } from '../audio.js';
import { TUNINGS } from '../tunings.js';
import { state, save, h, segmented, setPlayer, stopPlayer, isPlaying, setSource, ICON_PLAY, ICON_STOP } from '../core.js';

export const TUNER_TUNINGS = [
  { id: 'standard', name: 'Standard', notes: 'E A D G B E', open: [40, 45, 50, 55, 59, 64] },
  // Chromatic: any note at all, shown as the nearest note with its octave (A4 = 440 Hz).
  { id: 'chromatic', name: 'Chromatic', notes: '', open: [], chromatic: true },
  ...TUNINGS.map((t) => ({ id: t.id, name: t.name, notes: t.notes, open: t.open })),
];
const STRING_NO = ['6th', '5th', '4th', '3rd', '2nd', '1st'];
const midiOf = (f) => 69 + 12 * Math.log2(f / 440);

/* ---------- Pitch detection (YIN) ---------- */
function detectPitch(buf, rate) {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / buf.length) < 0.01) return null; // too quiet
  const half = Math.floor(buf.length / 2);
  const minLag = Math.floor(rate / 1100), maxLag = Math.min(half - 1, Math.floor(rate / 60));
  const d = new Float32Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < half; i++) { const x = buf[i] - buf[i + lag]; sum += x * x; }
    d[lag] = sum;
  }
  // Cumulative mean normalised difference, then the first dip under the threshold.
  let running = 0;
  const c = new Float32Array(maxLag + 1);
  c[0] = 1;
  for (let lag = 1; lag <= maxLag; lag++) { running += d[lag]; c[lag] = running ? (d[lag] * lag) / running : 1; }
  let lag = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (c[t] < 0.12) { while (t + 1 <= maxLag && c[t + 1] < c[t]) t++; lag = t; break; }
  }
  if (lag < 0) return null;
  // Smooth the estimate between samples.
  const a = c[lag - 1] ?? c[lag], b = c[lag], g = c[lag + 1] ?? c[lag];
  const shift = (a + g - 2 * b) ? (a - g) / (2 * (a + g - 2 * b)) : 0;
  return rate / (lag + shift);
}

let mic = null; // { stream, raf }
function stopMic() {
  if (!mic) return;
  clearTimeout(mic.raf);
  mic.stream.getTracks().forEach((t) => t.stop());
  mic = null;
}

export function renderTuner(body) {
  const p = state.practice;
  const tuning = TUNER_TUNINGS.find((t) => t.id === p.tuning) || TUNER_TUNINGS[0];
  const names = tuning.chromatic ? [] : tuning.notes.split(' ');
  const idleText = tuning.chromatic ? 'Tap Start and play any note' : 'Tap Start and play one string';

  const noteEl = h('div', { class: 'tuner-note' }, '–');
  const centsEl = h('div', { class: 'tuner-cents' }, idleText);
  const needle = h('i', { class: 'needle' });
  const meter = h('div', { class: 'tuner-meter' }, h('span', { class: 'zone' }), needle);
  const strings = h('div', { class: 'tuner-strings' }, names.map((n, s) => h('button', {
    type: 'button', class: 'tuner-string', 'aria-label': `Play the ${STRING_NO[s]} string note, ${n}`,
    onclick: () => { audio(); playNote(tuning.open[s], { length: 2.5 }); },
  }, h('b', {}, n), h('small', {}, STRING_NO[s]))));
  const btn = h('button', { class: 'btn primary big-start', type: 'button' });
  const syncBtn = () => { btn.innerHTML = mic ? `${ICON_STOP}<span>Stop tuner</span>` : `${ICON_PLAY}<span>Start tuner</span>`; };

  const show = (freq) => {
    if (!freq) { needle.style.left = '50%'; meter.classList.remove('in'); return; }
    const m = midiOf(freq);
    if (tuning.chromatic) {
      // Nearest semitone, whatever the note.
      const near = Math.round(m);
      const cents = Math.round((m - near) * 100);
      needle.style.left = `${50 + cents}%`;
      const inTune = Math.abs(cents) <= 5;
      meter.classList.toggle('in', inTune);
      noteEl.replaceChildren(noteName(((near % 12) + 12) % 12, 0), h('sub', {}, String(Math.floor(near / 12) - 1)));
      centsEl.textContent = `${freq.toFixed(1)} Hz · ` + (inTune ? 'in tune'
        : `${cents > 0 ? 'sharp: tune down' : 'flat: tune up'} (${cents > 0 ? '+' : ''}${cents})`);
      return;
    }
    // Closest string in this tuning.
    let best = 0;
    tuning.open.forEach((o, s) => { if (Math.abs(m - o) < Math.abs(m - tuning.open[best])) best = s; });
    const target = tuning.open[best];
    const cents = Math.round((m - target) * 100);
    const shown = Math.max(-50, Math.min(50, cents));
    needle.style.left = `${50 + shown}%`;
    const inTune = Math.abs(cents) <= 5;
    meter.classList.toggle('in', inTune);
    noteEl.textContent = noteName(Math.round(m) % 12, 0);
    [...strings.children].forEach((el, s) => el.classList.toggle('active', s === best));
    centsEl.textContent = Math.abs(cents) > 300 ? `Too far from ${names[best]}: check which string you're playing`
      : inTune ? `${STRING_NO[best]} string ${names[best]} · in tune`
        : `${STRING_NO[best]} string ${names[best]} · ${cents > 0 ? 'too high: tune down' : 'too low: tune up'} (${cents > 0 ? '+' : ''}${cents})`;
  };

  async function start() {
    if (mic) return;
    stopPlayer();
    try {
      const ctx = audio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 4096;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      const recent = [];
      mic = { stream, raf: 0 };
      const tick = () => {
        an.getFloatTimeDomainData(buf);
        const f = detectPitch(buf, ctx.sampleRate);
        if (f) { recent.push(f); if (recent.length > 5) recent.shift(); } else recent.length = 0;
        const sorted = [...recent].sort((x, y) => x - y);
        show(sorted.length >= 2 ? sorted[Math.floor(sorted.length / 2)] : null);
        if (mic) mic.raf = setTimeout(tick, 50);
      };
      tick();
      setPlayer({ label: 'Tuner', sub: `Listening · ${tuning.name}`, stop: () => { stopMic(); syncBtn(); show(null); centsEl.textContent = idleText; } });
      syncBtn();
    } catch (e) {
      centsEl.textContent = 'The tuner needs the microphone. Allow it when your phone asks (or in Chrome\'s site settings), then tap Start again.';
    }
  }
  btn.addEventListener('click', () => { if (mic) stopPlayer(); else start(); });
  syncBtn();

  body.append(
    h('section', { class: 'card' },
      h('div', { class: 'chips' }, TUNER_TUNINGS.map((t) => h('button', {
        class: 'chip' + (t === tuning ? ' active' : ''), type: 'button',
        onclick: () => { const was = !!mic; stopPlayer(); p.tuning = t.id; save(); body.replaceChildren(); renderTuner(body); if (was) body.querySelector('.big-start').click(); },
      }, t.name))),
      h('div', { class: 'tuner' }, noteEl, meter, centsEl),
      tuning.chromatic ? null : strings,
      btn,
      h('p', { class: 'muted small', style: 'margin-top:10px' }, tuning.chromatic
        ? 'Chromatic shows the nearest note to whatever you play, with its octave (A4 = 440 Hz). Use it for any tuning, a capo, or checking a single note.'
        : `${tuning.name}: ${tuning.notes}, low to high. Tap a string above to hear its note.`)),
  );
  setSource({ title: 'Tuner', sub: tuning.chromatic ? 'Chromatic · any note' : `${tuning.name} · ${tuning.notes}`, start });
}
export function stopTuner() { if (mic) stopPlayer(); }
void isPlaying;
