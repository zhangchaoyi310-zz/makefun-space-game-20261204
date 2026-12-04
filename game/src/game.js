// The simulation: one survey ship, nine worlds, a tank of fuel and a log to fill.
// The ship drifts on its momentum, thrust and braking burn fuel, a held scan inside
// a world's ring surveys it and writes its discovery into the log, and Meridian
// Station sells fuel back for science. Survey all nine and the chart is complete;
// stop dead with an empty tank and the mission ends where you float.
import { CHART, MISSION, SHIP } from './config.js';
import { createChart, distanceBetween, planetAt } from './chart.js';
import { createRandom } from './random.js';

/** Event names the state queues for the sound engine: discovery, lowfuel, docked, stranded, complete. */

/** A fresh mission on a chart laid out from `seed`. */
export function createGame(seed) {
  const chart = createChart(createRandom(seed));
  return {
    chart,
    ship: {
      x: chart.station.x,
      y: chart.station.y + 92,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
    },
    fuel: MISSION.fuelMax,
    science: 0,
    elapsed: 0,
    target: null,
    scan: null,
    banner: null,
    log: [],
    over: null,
    warnedLowFuel: false,
    docked: false,
    events: [],
  };
}

/** Worlds still waiting for a survey. */
export function unsurveyedCount(state) {
  return state.chart.planets.filter((p) => !p.surveyed).length;
}

/** The closest unsurveyed world to the ship, the chart's own suggestion. */
export function nearestUnsurveyed(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.chart.planets) {
    if (planet.surveyed) continue;
    const d = distanceBetween(state.ship.x, state.ship.y, planet.x, planet.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

/** Mission clock as m:ss, for log stamps and the end screen. */
export function clockOf(state) {
  const total = Math.floor(state.elapsed);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function survey(state, planet) {
  planet.surveyed = true;
  const gain = planet.science + planet.finding.science;
  state.science += gain;
  let fuelGain = 0;
  if (planet.finding.fuel !== undefined) {
    fuelGain = Math.min(planet.finding.fuel, MISSION.fuelMax - state.fuel);
    state.fuel += fuelGain;
  }
  const entry = {
    planet: planet.name,
    kind: planet.kind,
    title: planet.finding.title,
    note: planet.finding.note,
    science: gain,
    fuel: fuelGain,
    stamp: clockOf(state),
  };
  state.log.unshift(entry);
  state.banner = { ...entry, t: 0 };
  state.events.push('discovery');
  if (state.target === planet) state.target = null;
  if (unsurveyedCount(state) === 0) {
    state.over = { reason: 'complete', at: state.elapsed };
    state.events.push('complete');
  }
}

/**
 * Advance the mission one fixed step under `controls`
 * ({ thrust, brake, turn, scan } as the input layer reports them).
 */
export function stepGame(state, controls, dt) {
  if (state.over !== null) return;
  const ship = state.ship;
  state.elapsed += dt;

  // Steering and drive: the nose turns, thrust pushes along it, drift keeps the rest.
  ship.angle += controls.turn * SHIP.turnRate * (Math.PI / 180) * dt;
  const burning = controls.thrust && state.fuel > 0;
  if (burning) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
  }
  if (controls.brake && state.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBrake * dt);
    }
  }
  const keep = Math.pow(SHIP.dragKeep, dt);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The chart's edge is the edge: the ship stops there rather than leaving the map.
  const m = SHIP.radius + 4;
  if (ship.x < m) { ship.x = m; ship.vx = Math.max(0, ship.vx); }
  if (ship.y < m) { ship.y = m; ship.vy = Math.max(0, ship.vy); }
  if (ship.x > CHART.width - m) { ship.x = CHART.width - m; ship.vx = Math.min(0, ship.vx); }
  if (ship.y > CHART.height - m) { ship.y = CHART.height - m; ship.vy = Math.min(0, ship.vy); }

  // Survey scan: hold the key inside an unsurveyed world's ring, slow and close.
  const near = planetAt(state.chart, ship.x, ship.y, MISSION.scanRangePad);
  const scannable = near !== null && !near.surveyed && speed < 70;
  if (controls.scan && scannable) {
    if (state.scan === null || state.scan.planet !== near) {
      state.scan = { planet: near, progress: 0 };
      state.events.push('scanstart');
    }
    state.scan.progress += dt / MISSION.scanSeconds;
    if (state.scan.progress >= 1) {
      state.scan = null;
      survey(state, near);
    }
  } else if (state.scan !== null) {
    state.scan.progress -= dt / (MISSION.scanSeconds * 0.6);
    if (state.scan.progress <= 0) state.scan = null;
  }

  // Meridian Station: inside the dock ring, slow, it pumps fuel for science.
  const station = state.chart.station;
  const dockDist = distanceBetween(ship.x, ship.y, station.x, station.y);
  const inDock = dockDist < MISSION.dockRange && speed < 80;
  if (inDock && !state.docked) state.events.push('docked');
  state.docked = inDock;
  if (inDock && state.fuel < MISSION.fuelMax && state.science > 0) {
    const pumped = Math.min(11 * dt, MISSION.fuelMax - state.fuel, state.science / MISSION.refuelCostPerUnit);
    if (pumped > 0) {
      state.fuel += pumped;
      state.science -= pumped * MISSION.refuelCostPerUnit;
      if (Math.random() < dt * 2) state.events.push('refuel');
    }
  }

  // Warnings and endings.
  if (!state.warnedLowFuel && state.fuel <= 25 && state.fuel > 0) {
    state.warnedLowFuel = true;
    state.events.push('lowfuel');
  }
  if (state.fuel > 30) state.warnedLowFuel = false;
  if (state.banner !== null) {
    state.banner.t += dt;
    if (state.banner.t > 5) state.banner = null;
  }
  if (state.fuel <= 0 && speed < 12 && !(inDock && state.science >= 5)) {
    state.over = { reason: 'stranded', at: state.elapsed };
    state.events.push('stranded');
  }
}

/** Set the nav target from a click: a planet, the station, or null to clear it. */
export function setTarget(state, target) {
  state.target = target;
}
