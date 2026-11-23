# Fretwork (guitar practice PWA)

Personal practice app for the owner, a solo acoustic guitarist who is new to web development: explain changes in plain English.
Plain HTML/CSS/JS ES modules, no build step, no dependencies. Hosted on GitHub Pages; installed on Android from Chrome.

- `js/theory.js` notes, spelling, scales, modes, positions. `js/audio.js` one synthesised piano for every sound; `playNote` takes guitar-style options (bend, release, preBend, slideFrom, vibrato) that really glide the pitch. Also metronome clicks and drone.
- `js/core.js` saved state (localStorage key `fretwork-state-v1`; keep it backward compatible or users lose history), DOM helpers, the one app-wide key (`state.key`, header picker), the player bar (`setSource` = what Play plays on this screen, `setPlayer` = what is playing now), drone, wake lock, practice timer.
- `js/views/` one file per tab: `scales.js` (Scales + Modes switch), `licks.js`, `chords.js` (key chords, progression library with CAGED shapes, trainer), `practice.js` (metronome + drone, timer + history, and the settings sheet behind the gear icon). `js/app.js` only wires up the 4 tabs, header and offline support.
- Layout rules: one key for the whole app; Play and tempo live in the bar, not on pages; explanations go behind `more()` ("More ▾"); colours match the owner's website (paper/stone/charcoal/terracotta, serif titles); terracotta = root/active, purple = character note, green = now playing.
- `js/exercises.js` 15 scale exercises (Dexterity, Memory, Making music) generated from the chosen scale + position (`state.scales.type/pos`, shared with the Scales tab) in the app key, so they are always correct; each returns tab tokens. The owner found hand-written licks "not right": do not add built-in licks back. `js/licks.js` is now only tab tools: token format, `parseTab`, `transposeOffset`, `parseTextTab` (reads pasted text tab). "My licks" = the owner's own licks, stored only in localStorage (`state.licks.custom`). Never copy licks from the owner's books into the repo. The Exercises tab is `views/licks.js` (tab id `licks`).
- `js/progressions.js` progressions in Roman numerals (`bVII7:4` = chord:beats; set `minor: true` for minor keys), key chords, voicings, `chordLoop` player. `js/chords.js` CAGED neck positions, automatic chord-grip finder and SVG chord diagrams.
- `js/drills.js` scale drills (four rolling groups of three; minor/major pentatonic, blues, Dorian, Mixolydian) in the app key: note names lined up over plain text tab, fingering, backing, "listen for", lick idea. Shown first in the Exercises tab.
- `js/tunings.js` five alternate tunings (Drop D, DADGAD, Open D, Open G, Open C) with hand-written chord shapes (checked by test against each tuning), progressions and tuning help; shown under Chords → Tunings. `chordBox(grip, open)` takes the tuning.
- `js/views/charts.js` `chordCharts(chords)`: a closed "Show chord charts" fold-out (easiest grip per chord) placed wherever chords are mentioned. Keep it closed by default.
- `sw.js` offline cache: **add any new file to `FILES`**. `tools/publish.ps1` stamps a new `VERSION` and pushes; never hand-edit VERSION.
- Local preview: `tools/preview.ps1` serves http://localhost:8080 (service workers need localhost or https).
- Unrelated to the owner's website project (a separate folder); never touch that project from here.
- This folder is published publicly on GitHub, so keep personal details out of it.
