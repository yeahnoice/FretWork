// Sound engine: one warm piano for every demo, metronome clicks and a drone.
// Notes can bend, slide and wobble (vibrato) like a guitar: the pitch really glides.
import { midiToFreq } from './theory.js';

let ctx = null;
let master = null;
let roomSend = null;
let volume = 0.8;

export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    // A small, soft room.
    const room = ctx.createConvolver();
    room.buffer = roomImpulse(ctx, 1.6);
    roomSend = ctx.createGain();
    roomSend.gain.value = 0.25;
    roomSend.connect(room).connect(master);
    noise();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setVolume(v) {
  volume = v;
  if (master) master.gain.value = v;
}

function roomImpulse(c, seconds) {
  const len = Math.floor(c.sampleRate * seconds);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      // Darker tail: low-passed noise that fades away.
      lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4;
      d[i] = lp * Math.pow(1 - i / len, 3.5);
    }
  }
  return ir;
}


let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  const c = ctx;
  noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

/* ---------- Piano ---------- */
// pitch: { bend, bendAt, bendTime, release, preBend, slideFrom, vibrato } (bends in semitones)
function pitchCurve(c, when, end, midi, p) {
  if (!p || !(p.bend || p.preBend || p.slideFrom != null || p.vibrato)) return null;
  const nodes = [];
  const src = c.createConstantSource();
  const o = src.offset;
  o.setValueAtTime(0, when);
  if (p.preBend) {
    // Start already bent up, then let it down.
    o.setValueAtTime(p.preBend * 100, when);
    o.setValueAtTime(p.preBend * 100, when + 0.1);
    o.linearRampToValueAtTime(0, when + 0.3);
  } else if (p.slideFrom != null && p.slideFrom !== midi) {
    o.setValueAtTime((p.slideFrom - midi) * 100, when);
    o.linearRampToValueAtTime(0, when + 0.11);
  }
  let settle = when + 0.12;
  if (p.bend) {
    const t0 = when + (p.bendAt ?? 0.04);
    const t1 = t0 + (p.bendTime ?? 0.16);
    o.setValueAtTime(0, t0);
    o.linearRampToValueAtTime(p.bend * 100, t1);
    settle = t1;
    if (p.release) {
      const hold = Math.min(t1 + 0.25, end - 0.15);
      o.setValueAtTime(p.bend * 100, Math.max(t1, hold));
      o.linearRampToValueAtTime(0, Math.max(t1, hold) + (p.bendTime ?? 0.16));
      settle = Math.max(t1, hold) + 0.2;
    }
  }
  src.start(when);
  src.stop(end + 0.8);
  nodes.push(src);
  let lfoOut = null;
  if (p.vibrato) {
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.4;
    lfoOut = c.createGain();
    lfoOut.gain.setValueAtTime(0, when);
    lfoOut.gain.setValueAtTime(0, settle);
    lfoOut.gain.linearRampToValueAtTime(28, settle + 0.25);
    lfo.connect(lfoOut);
    lfo.start(when);
    lfo.stop(end + 0.8);
  }
  return { connect(param) { src.connect(param); if (lfoOut) lfoOut.connect(param); } };
}

const pianoVoices = new Map();
function pianoOne(midi, when, gain, length, pitch) {
  const c = audio();
  const f0 = midiToFreq(midi);
  const out = c.createGain();
  // Lower notes ring longer, like a real piano. Bent notes are held a little longer.
  const ring = Math.max(0.8, 3.4 - (midi - 40) * 0.035) + (pitch && (pitch.bend || pitch.vibrato) ? 0.6 : 0);
  const end = when + Math.min(length, ring);
  out.gain.setValueAtTime(0, when);
  out.gain.linearRampToValueAtTime(gain, when + 0.004);
  out.gain.setTargetAtTime(gain * 0.35, when + 0.004, pitch && pitch.bend ? 0.5 : 0.28);
  out.gain.setTargetAtTime(0, end, 0.1); // damper
  // Bright at the hammer strike, mellowing as the note rings.
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.setValueAtTime(Math.min(8000, f0 * 8), when);
  tone.frequency.setTargetAtTime(Math.min(3500, f0 * 3), when, 0.35);
  tone.connect(out);
  out.connect(master);
  out.connect(roomSend);
  const curve = pitchCurve(c, when, end, midi, pitch);
  const oscs = [];
  // Each piano note has 2-3 strings, very slightly out of tune with each other: that shimmer.
  const unison = midi > 45 ? [-1.2, 1.2] : [0];
  unison.forEach((cents) => {
    [[1, 1], [2, 0.42], [3, 0.2], [4, 0.1], [5, 0.05], [6, 0.025]].forEach(([n, a], k) => {
      const o = c.createOscillator();
      o.type = k === 0 ? 'triangle' : 'sine';
      o.frequency.value = f0 * n * (1 + 0.0004 * n * n); // slight string stiffness
      o.detune.value = cents + (Math.random() - 0.5) * 2;
      if (curve) curve.connect(o.detune);
      const g = c.createGain();
      g.gain.value = (a * 0.25) / unison.length;
      o.connect(g).connect(tone);
      o.start(when);
      o.stop(end + 0.7);
      oscs.push(o);
    });
  });
  // Felt-hammer thump.
  const src = c.createBufferSource();
  src.buffer = noise();
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = Math.min(2500, f0 * 4); bp.Q.value = 1;
  const hg = c.createGain();
  hg.gain.setValueAtTime(gain * 0.1, when);
  hg.gain.exponentialRampToValueAtTime(0.0001, when + 0.03);
  src.connect(bp).connect(hg).connect(master);
  src.start(when, Math.random() * 0.5);
  src.stop(when + 0.05);
  return { out, oscs };
}
/**
 * Piano chord or single note. spread = small roll between notes.
 * voice: a new note on the same voice lifts the previous keys (one note per string).
 */
export function piano(midis, when, { gain = 0.4, length = 1.5, spread = 0, voice, pitch } = {}) {
  if (voice && pianoVoices.has(voice)) {
    pianoVoices.get(voice).forEach((v) => {
      try {
        v.out.gain.cancelScheduledValues(when);
        v.out.gain.setTargetAtTime(0, when, 0.04);
        v.oscs.forEach((o) => o.stop(when + 0.35));
      } catch (e) { /* already stopped */ }
    });
  }
  const per = gain / Math.sqrt(Math.max(1, midis.length) * 0.6);
  const vs = midis.map((m, i) => pianoOne(m, when + i * spread, per, length, pitch));
  if (voice) pianoVoices.set(voice, vs);
}

/** One note. Options: when, length, gain, string, bend, bendAt, bendTime, release, preBend, slideFrom, vibrato. */
export function playNote(midi, opts = {}) {
  const c = audio();
  const when = opts.when ?? c.currentTime;
  const gain = (opts.gain ?? 0.7) * 0.75;
  const voice = opts.string != null ? 'n' + opts.string : undefined;
  piano([midi], when, { gain, length: opts.length ?? 1.5, voice, pitch: opts });
}
/** A chord. up = a lighter touch. */
export function playChord(midis, when, { gain = 0.45, length = 1.8, up = false } = {}) {
  piano(midis, when ?? audio().currentTime, { gain: gain * 1.1, length, spread: up ? 0 : 0.006, voice: 'chord' });
}

// Metronome click: short, pitched blip. accent = 2 (bar), 1 (beat), 0 (subdivision)
export function click(when, accent = 1) {
  const c = audio();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'square';
  o.frequency.value = accent === 2 ? 1760 : accent === 1 ? 1175 : 880;
  const peak = accent === 2 ? 0.5 : accent === 1 ? 0.32 : 0.14;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(peak, when + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = o.frequency.value;
  f.Q.value = 1.2;
  o.connect(f).connect(g).connect(master);
  o.start(when);
  o.stop(when + 0.06);
}

/**
 * Simple look-ahead scheduler. Calls onTick(time, index) for each step;
 * stepSeconds(index) is read each step so tempo changes apply immediately.
 */
export class Scheduler {
  constructor(stepSeconds, onTick) {
    this.stepSeconds = stepSeconds;
    this.onTick = onTick;
    this.timer = null;
  }
  start(delay = 0.08) {
    const c = audio();
    this.next = c.currentTime + delay;
    this.index = 0;
    this.stop();
    this.timer = setInterval(() => this.pump(), 25);
    this.pump();
  }
  pump() {
    const c = audio();
    while (this.next < c.currentTime + 0.12) {
      const keepGoing = this.onTick(this.next, this.index);
      if (keepGoing === false) { this.stop(); return; }
      this.next += this.stepSeconds(this.index);
      this.index++;
    }
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  get running() { return !!this.timer; }
}

// Fire a UI callback at an audio-clock time (for highlighting notes).
export function atTime(when, fn) {
  const c = audio();
  const ms = Math.max(0, (when - c.currentTime) * 1000);
  return setTimeout(fn, ms);
}

// Drone: a soft sustained root (optionally with 5th and octave).
let drone = null;
export function startDrone(midi, { fifth = true, octave = false, level = 0.5 } = {}) {
  stopDrone();
  const c = audio();
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(level * 0.35, c.currentTime + 1.2);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.Q.value = 0.4;
  lp.connect(out).connect(master);
  const notes = [midi];
  if (fifth) notes.push(midi + 7);
  if (octave) notes.push(midi + 12);
  const oscs = [];
  notes.forEach((m, i) => {
    [-4, 4].forEach((detune) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiToFreq(m);
      o.detune.value = detune;
      const g = c.createGain();
      g.gain.value = i === 0 ? 0.5 : 0.28;
      o.connect(g).connect(lp);
      o.start();
      oscs.push(o);
    });
  });
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 0.15;
  lfoGain.gain.value = 250;
  lfo.connect(lfoGain).connect(lp.frequency);
  lfo.start();
  oscs.push(lfo);
  drone = { out, oscs, midi };
}
export function stopDrone() {
  if (!drone) return;
  const c = audio();
  const d = drone;
  drone = null;
  d.out.gain.cancelScheduledValues(c.currentTime);
  d.out.gain.setTargetAtTime(0, c.currentTime, 0.15);
  d.oscs.forEach((o) => o.stop(c.currentTime + 1));
}
export function droneOn() { return !!drone; }
export function droneMidi() { return drone ? drone.midi : null; }
