// Fretwork: starts the app, the 4 tabs, the header (key, timer, settings) and offline support.
import { audio } from './audio.js';
import {
  state, save, $, h, segmented, isVertical, nav, toast, setKey, syncKey, renderBar,
  stopPlayer, timerStart, syncTimerUI,
} from './core.js';
import { fill } from './core.js';
import { renderScales, renderModes } from './views/scales.js';
import { renderLicks } from './views/licks.js';
import { renderProgs } from './views/chords.js';
import { renderPractice, openSettings } from './views/practice.js';

/* ---------- Scales tab: Scales or Modes ---------- */
function renderScaleTab() {
  const st = state.scales;
  const v = $('#view-scales');
  fill(v, 
    segmented([['scales', 'Scales'], ['modes', 'Modes']], st.tab, (id) => { stopPlayer(); st.tab = id; save(); renderScaleTab(); }, 'Scales or modes', true),
    h('div', { id: 'scaleHost', style: 'margin-top:14px' }));
  if (st.tab === 'modes') renderModes(); else renderScales();
}

/* ---------- Navigation ---------- */
const RENDER = { scales: renderScaleTab, licks: renderLicks, progs: renderProgs, practice: renderPractice };
function showView(name) {
  // Older versions had six tabs.
  if (name === 'modes') { state.scales.tab = 'modes'; name = 'scales'; }
  if (name === 'tools') { state.practice.view = 'metro'; name = 'practice'; }
  if (name === 'progress') { state.practice.view = 'log'; name = 'practice'; }
  if (!RENDER[name]) name = 'scales';
  if (nav.active !== name) stopPlayer();
  nav.active = name;
  document.querySelectorAll('.view').forEach((s) => { s.hidden = s.dataset.view !== name; });
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  RENDER[name]();
  try { localStorage.setItem('fretwork-tab', name); } catch (e) { /* ignore */ }
}
nav.show = showView;
nav.rerender = () => RENDER[nav.active] && RENDER[nav.active]();
document.querySelectorAll('.tabbar button').forEach((b) => b.addEventListener('click', () => { showView(b.dataset.tab); window.scrollTo(0, 0); }));

/* ---------- Header ---------- */
$('#keySel').addEventListener('change', (e) => setKey(parseInt(e.target.value, 10)));
$('#settingsBtn').addEventListener('click', openSettings);
$('#timerPill').addEventListener('click', () => {
  if (!state.timer.running && !state.timer.acc) { timerStart(); toast('Practice timer started'); }
  else { state.practice.view = 'log'; save(); showView('practice'); window.scrollTo(0, 0); }
});
setInterval(syncTimerUI, 1000);

// Redraw the fretboard when the phone turns.
let lastVertical = isVertical();
window.addEventListener('resize', () => {
  const now = isVertical();
  if (now === lastVertical) return;
  lastVertical = now;
  const r = { scales: state.scales.tab === 'modes' ? renderModes.redraw : renderScales.redraw, licks: renderLicks.redraw, progs: renderProgs.redraw }[nav.active];
  if (r) r();
});

let initial = 'scales';
try { initial = localStorage.getItem('fretwork-tab') || 'scales'; } catch (e) { /* ignore */ }
syncKey();
showView(initial);
syncTimerUI();
renderBar();
// Get the sound engine ready on the first tap anywhere, so the first note plays instantly.
window.addEventListener('pointerdown', () => audio(), { once: true });

/* ---------- Offline support + updates ---------- */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offerUpdate = (worker) => {
      toast('A new version of Fretwork is ready.', { label: 'Update now', fn: () => worker.postMessage('skipWaiting') });
    };
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
      });
    });
    // Look for updates each time the app is opened or brought back.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !hadController) return;
    reloading = true;
    location.reload();
  });
}
