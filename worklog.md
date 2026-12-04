# Starward Survey — build worklog

## The game in one line
Pilot the survey ship *Kestrel-9* across the Vesper Reach, a 2600×1800 star chart:
drift is free and thrust is not, so every burn is a decision. Hold a scan inside
each of the nine worlds' rings to survey it and write its discovery into the log;
science buys fuel back at Meridian Station. Survey all nine before the tank runs
dry — stop dead on empty and the mission ends stranded where you float.

## Design choices
- **Fuel as the route-planner.** Top speed is generous and drag is weak, so the
  ship keeps its drift; the cost is paid when you change your mind. Fuel ice on
  Cryndel and a skimming run at Zephyra reward detours, and the station's
  science-for-fuel trade makes the return trip a real calculation.
- **Discoveries that change the next move.** Each world's finding is drawn from
  its kind: two worlds refuel you, one (Morvane, "worthless" on the charts) hides
  the richest cache in the Reach. The discovery log is the score sheet and the
  story at once, so it sits on screen the whole game.
- **Everything procedural.** Planets are shaded Canvas discs with kind-specific
  marks (lava cracks, crystal spires, a ringed giant, a garden world with two
  moons); the starfield is three parallax depths over painted nebulae; all sound
  is WebAudio synthesis — drive hum, scan sweep, discovery chime — with no files.

## Layout of the source
- `game/src/config.js` — tuning, the planet catalogue, the findings, the palette.
- `game/src/chart.js` — the seeded chart: stars, nebulae, worlds, the station.
- `game/src/game.js` — the simulation: physics, fuel, scanning, the log, endings.
- `game/src/render.js` — all drawing: chart, ship, instruments, log, screens.
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js` — hands, ears, dice.
- `game/src/shots.js` — the screenshot scenes: an autopilot flies the real
  simulation into each frame, so the screenshots are frames the game produces.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` out and writes the
  dossier with the vendored `vendor/makefun-game.ts`, unchanged from the kit.

## Build notes
- Play-tested in headless Chrome (real keyboard play plus the four staged
  scenes): no console errors; the autopilot completes a full 9/9 chart, which is
  where `4-complete.jpg` comes from.
- `MAKEFUN_OUTPUT_DIR` runs of `main.ts` verified byte-identical across two
  runs; screenshots are 1280×720 JPEGs of 68–83 KiB, inside the gate's caps.
