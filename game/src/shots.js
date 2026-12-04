// The screenshot scenes behind ?shot=chart|scan|discovery|complete. Each one flies
// the real simulation forward from a fresh mission with a simple autopilot — steer
// at the target, burn to build speed, brake to arrive, hold the scan — so every
// frame is a frame the game itself produces, and the same seed gives the same frame.
import { MISSION, STEP } from './config.js';
import { nearestUnsurveyed, stepGame } from './game.js';

const IDLE = { thrust: false, brake: false, turn: 0, scan: false };

function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One step of autopilot toward (destX, destY). When `survey` is set and the ship is
 * inside the destination world's ring and slow, it holds the scan instead.
 */
function pilot(state, destX, destY, survey) {
  const ship = state.ship;
  const dx = destX - ship.x;
  const dy = destY - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const controls = { ...IDLE };

  if (survey && dist < MISSION.scanRangePad + 40) {
    if (speed > 26) {
      controls.brake = true;
      return controls;
    }
    controls.scan = true;
    return controls;
  }
  const desired = Math.atan2(dy, dx);
  const diff = angleDiff(ship.angle, desired);
  if (diff > 0.06) controls.turn = 1;
  else if (diff < -0.06) controls.turn = -1;
  // Closing speed along the line to the destination.
  const closing = dist > 1 ? (ship.vx * dx + ship.vy * dy) / dist : 0;
  const wanted = Math.max(45, Math.min(235, dist * 0.55));
  if (Math.abs(diff) < 0.55 && closing < wanted) controls.thrust = true;
  if (dist < 320 && closing > wanted + 24) controls.brake = true;
  return controls;
}

function run(state, seconds, controlFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.over !== null) return;
    stepGame(state, controlFn(state), STEP);
  }
}

/** Fly to a world and survey it; returns false if the mission ended on the way. */
function surveyWorld(state, planet) {
  let guard = 0;
  while (!planet.surveyed && state.over === null && guard < 60 * 90) {
    stepGame(state, pilot(state, planet.x, planet.y, true), STEP);
    guard += 1;
  }
  return planet.surveyed;
}

/** Fly to Meridian Station and sit in the dock until the tank is nearly full. */
function refuelAtStation(state) {
  const station = state.chart.station;
  let guard = 0;
  while (state.fuel < 88 && state.over === null && guard < 60 * 90) {
    stepGame(state, pilot(state, station.x, station.y + 92, false), STEP);
    guard += 1;
  }
}

/** Survey a list of worlds in order, detouring for fuel whenever the tank runs low. */
function surveyRoute(state, planets) {
  for (const planet of planets) {
    if (state.fuel < 38 && planet.finding.fuel === undefined) refuelAtStation(state);
    if (!surveyWorld(state, planet)) return false;
    // Let the discovery banner breathe, then fly on.
    run(state, 1.2, () => IDLE);
  }
  return true;
}

function byName(state, name) {
  return state.chart.planets.find((p) => p.name === name);
}

/**
 * Stage the named scene on a fresh mission and return the screen to draw:
 * 'title' for chart's opening frame variant handled by main, else 'play'/'over'.
 */
export function stageShot(name, state) {
  if (name === 'scan') {
    const cryndel = byName(state, 'Cryndel');
    state.target = cryndel;
    let guard = 0;
    while (state.over === null && guard < 60 * 90) {
      const before = state.scan?.progress ?? 0;
      stepGame(state, pilot(state, cryndel.x, cryndel.y, true), STEP);
      guard += 1;
      if (state.scan !== null && state.scan.progress >= 0.55 && before < 0.55) break;
      if (cryndel.surveyed) break;
    }
    return 'play';
  }
  if (name === 'discovery') {
    surveyRoute(state, [byName(state, 'Prismara'), byName(state, 'Selenea')]);
    const morvane = byName(state, 'Morvane');
    state.target = morvane;
    surveyWorld(state, morvane);
    // Catch the banner young: a few idle steps so it has fully faded in.
    run(state, 0.45, () => IDLE);
    return 'play';
  }
  if (name === 'complete') {
    const order = ['Prismara', 'Selenea', 'Cryndel', 'Pyrrhos', 'Zephyra', 'Verdance', 'Khal-Dune', 'Morvane', 'Ondira'];
    surveyRoute(state, order.map((n) => byName(state, n)));
    return state.over !== null ? 'over' : 'play';
  }
  // 'chart', the cover: two surveys in the log, a course set for Cryndel, and the
  // ship under thrust toward it with the station and two worlds in frame.
  surveyRoute(state, [byName(state, 'Prismara'), byName(state, 'Selenea')]);
  const cryndel = byName(state, 'Cryndel');
  state.target = cryndel;
  run(state, 4.2, (s) => pilot(s, cryndel.x, cryndel.y, false));
  return 'play';
}

/** The scene's first suggested world, for callers that want a course pre-set. */
export function suggestedTarget(state) {
  return nearestUnsurveyed(state);
}
