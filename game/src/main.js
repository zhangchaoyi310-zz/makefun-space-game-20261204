// Boot and the one loop: input is read every frame, the simulation advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused and the end screen; sounds are drained from the
// simulation's event queue each frame.
//
// ?seed=N fixes the chart. ?shot=chart|scan|discovery|complete (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { planetAt } from './chart.js';
import { createGame, setTarget, stepGame } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.toLogical);

let state = createGame(seed);
let screen = 'title';
let muted = false;

function announce(text) {
  if (status !== null) status.textContent = text;
}

function drainEvents() {
  for (const event of state.events.splice(0, state.events.length)) {
    if (event === 'discovery' || event === 'complete') audio.chime();
    else if (event === 'lowfuel' || event === 'stranded') audio.alarm();
    else if (event === 'scanstart') audio.scanStart();
    else if (event === 'refuel') audio.refuelTick();
    else if (event === 'docked') audio.click();
  }
  if (state.scan !== null) audio.scanProgress(state.scan.progress);
  else audio.scanStop();
}

function handleClicks() {
  for (const click of input.takeClicks()) {
    audio.unlock();
    if (screen === 'title') {
      screen = 'play';
      input.flush();
      announce('Mission started. Survey the nine worlds of the Vesper Reach.');
      continue;
    }
    if (screen !== 'play') continue;
    const world = renderer.toWorld(click);
    const planet = planetAt(state.chart, world.x, world.y, 34);
    if (planet !== null) {
      setTarget(state, planet);
      audio.click();
    } else if (Math.hypot(world.x - state.chart.station.x, world.y - state.chart.station.y) < 130) {
      setTarget(state, state.chart.station);
      audio.click();
    } else {
      setTarget(state, null);
    }
  }
}

function runShot(name) {
  screen = stageShot(name, state);
  // Snap the camera onto the ship: the staged frame is composed around it.
  const camOverride = {
    x: state.ship.x - 640,
    y: state.ship.y - 360,
  };
  let painted = 0;
  function paint() {
    renderer.draw(state, { screen, thrust: name === 'chart', time: 2.4, muted: false, camOverride });
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += elapsed;

    if (input.wasPressed('KeyM')) {
      muted = audio.toggleMute();
    }

    if (screen === 'title') {
      if (input.confirmPressed() || input.takeClicks().length > 0) {
        audio.unlock();
        screen = 'play';
        input.flush();
        announce('Mission started. Survey the nine worlds of the Vesper Reach.');
      }
    } else if (screen === 'play') {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
        screen = 'paused';
        audio.setThrust(0);
        audio.scanStop();
      } else {
        handleClicks();
        accumulator += elapsed;
        const controls = {
          thrust: input.thrust,
          brake: input.brake,
          turn: input.turn,
          scan: input.scan,
        };
        while (accumulator >= STEP) {
          stepGame(state, controls, STEP);
          accumulator -= STEP;
        }
        audio.setThrust(controls.thrust && state.fuel > 0 ? 1 : 0);
        drainEvents();
        if (state.over !== null) {
          screen = 'over';
          audio.setThrust(0);
          announce(state.over.reason === 'complete' ? 'Chart complete: all nine worlds surveyed.' : 'Stranded: out of fuel.');
        }
      }
    } else if (screen === 'paused') {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape')) screen = 'play';
      input.flush();
    } else if (screen === 'over') {
      if (input.confirmPressed()) {
        state = createGame(Math.floor(Math.random() * 4294967296));
        screen = 'play';
        input.flush();
        announce('A new mission. The Reach is uncharted again.');
      }
    }

    const camOverride = screen === 'title'
      ? {
          x: state.chart.station.x - 640 + Math.sin(time * 0.07) * 150,
          y: state.chart.station.y - 380 + Math.cos(time * 0.055) * 90,
        }
      : undefined;
    renderer.draw(state, {
      screen,
      thrust: screen === 'play' && input.thrust && state.fuel > 0,
      time,
      muted,
      camOverride,
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
