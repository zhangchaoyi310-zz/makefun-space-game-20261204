// Everything the player sees, painted on one canvas in a fixed 1280x720 logical
// screen that is letterboxed into the window: the chart (nebulae, star depths,
// nine kinds of world, Meridian Station), the ship with its drive flame, the nav
// line to the chosen course, and the instrument panels: fuel, science, minimap
// and the discovery log. The chart backdrop is painted once to an offscreen
// canvas; the rest is drawn each frame.
import { CAMERA, CHART, INK, MISSION, VIEW } from './config.js';
import { clockOf, unsurveyedCount } from './game.js';

const TAU = Math.PI * 2;

/** Split text into lines that fit `width` under the current font. */
function wrap(ctx, text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > width && line !== '') {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** A rounded panel with the fiction's thin survey-blue edge. */
function panel(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fillStyle = INK.panel;
  ctx.fill();
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** The static deep backdrop: space gradient, nebula clouds, the farthest stars. */
function paintBackdrop(chart) {
  const off = document.createElement('canvas');
  off.width = CHART.width;
  off.height = CHART.height;
  const g = off.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, CHART.height);
  grad.addColorStop(0, INK.spaceTop);
  grad.addColorStop(1, INK.spaceBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, CHART.width, CHART.height);
  for (const neb of chart.nebulae) {
    const rg = g.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    rg.addColorStop(0, `rgba(${neb.color}, 0.25)`);
    rg.addColorStop(0.6, `rgba(${neb.color}, 0.09)`);
    rg.addColorStop(1, `rgba(${neb.color}, 0)`);
    g.fillStyle = rg;
    g.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
  }
  for (const star of chart.stars) {
    if (star.layer !== 0) continue;
    g.fillStyle = star.warm ? 'rgba(255, 214, 160, 0.8)' : 'rgba(200, 220, 255, 0.8)';
    g.beginPath();
    g.arc(star.x, star.y, star.r, 0, TAU);
    g.fill();
  }
  return off;
}

/** Base disc shading shared by every world: lit from the upper left, dark at the limb. */
function disc(ctx, planet, light, dark) {
  const r = planet.radius;
  const grad = ctx.createRadialGradient(
    planet.x - r * 0.35, planet.y - r * 0.4, r * 0.1,
    planet.x, planet.y, r * 1.05,
  );
  grad.addColorStop(0, light);
  grad.addColorStop(0.55, dark);
  grad.addColorStop(1, 'rgba(3, 5, 14, 0.5)');
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, r, 0, TAU);
  ctx.fillStyle = grad;
  ctx.fill();
}

function marks(ctx, planet, color, alpha) {
  for (const mark of planet.marks) {
    ctx.beginPath();
    ctx.arc(planet.x + mark.dx, planet.y + mark.dy, mark.r, 0, TAU);
    ctx.fillStyle = mark.shade > 0 ? `rgba(255,255,255,${alpha})` : color;
    ctx.fill();
  }
}

/** One world, drawn by kind: lava cracks, ice caps, jungle canopy, and so on. */
function drawPlanet(ctx, planet, time) {
  const { x, y, radius: r, kind } = planet;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.5);
  glow.addColorStop(0, `hsla(${planet.hue}, 90%, 65%, 0.20)`);
  glow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  if (kind === 'lava') {
    disc(ctx, planet, '#8a3c14', '#401c08');
    ctx.strokeStyle = 'rgba(255, 122, 40, 0.9)';
    ctx.lineWidth = 2;
    for (const mark of planet.marks) {
      ctx.beginPath();
      ctx.moveTo(x + mark.dx - mark.r, y + mark.dy);
      ctx.lineTo(x + mark.dx, y + mark.dy + mark.r * 0.7);
      ctx.lineTo(x + mark.dx + mark.r, y + mark.dy - mark.r * 0.4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 170, 60, 0.5)';
    for (const mark of planet.marks.slice(0, 4)) {
      ctx.beginPath();
      ctx.arc(x + mark.dx, y + mark.dy, mark.r * 0.3, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'ice') {
    disc(ctx, planet, '#cfe9ff', '#4d7fb8');
    marks(ctx, planet, 'rgba(30, 70, 120, 0.25)', 0.35);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.82, r * 0.55, r * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    for (const mark of planet.marks.slice(0, 5)) {
      ctx.beginPath();
      ctx.moveTo(x + mark.dx - mark.r, y + mark.dy + mark.r * 0.5);
      ctx.lineTo(x + mark.dx + mark.r * 0.5, y + mark.dy - mark.r * 0.3);
      ctx.stroke();
    }
  } else if (kind === 'jungle') {
    disc(ctx, planet, '#4cc472', '#1c6b3a');
    marks(ctx, planet, 'rgba(8, 60, 30, 0.5)', 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x + Math.sin(time * 0.1 + i * 2.1) * r * 0.2, y - r * 0.4 + i * r * 0.4, r * 0.42, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
    }
  } else if (kind === 'ocean') {
    disc(ctx, planet, '#4da6f0', '#1a4c85');
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    for (const mark of planet.marks.slice(0, 6)) {
      ctx.beginPath();
      ctx.arc(x + mark.dx, y + mark.dy, Math.abs(mark.r) * 0.8, mark.shade, mark.shade + 4.2);
      ctx.stroke();
    }
    marks(ctx, planet, 'rgba(10, 40, 90, 0.3)', 0.12);
  } else if (kind === 'desert') {
    disc(ctx, planet, '#f2c877', '#a06a2c');
    ctx.strokeStyle = 'rgba(120, 74, 28, 0.55)';
    ctx.lineWidth = 2;
    for (const mark of planet.marks) {
      ctx.beginPath();
      ctx.arc(x + mark.dx, y + mark.dy + mark.r, mark.r * 1.4, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (kind === 'crystal') {
    disc(ctx, planet, '#9d82f0', '#4c2c8a');
    marks(ctx, planet, 'rgba(20, 8, 50, 0.4)', 0.25);
    for (const mark of planet.marks.slice(0, 6)) {
      const sx = x + mark.dx;
      const sy = y + mark.dy;
      const h = mark.r * (1.6 + (mark.shade + 1));
      ctx.beginPath();
      ctx.moveTo(sx - mark.r * 0.4, sy);
      ctx.lineTo(sx, sy - h);
      ctx.lineTo(sx + mark.r * 0.4, sy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(216, 196, 255, 0.9)';
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 90, 220, 0.7)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - h);
      ctx.lineTo(sx + mark.r * 0.4, sy);
      ctx.lineTo(sx, sy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'giant') {
    disc(ctx, planet, '#f2b57e', '#96502a');
    const bands = ['rgba(255,220,170,0.35)', 'rgba(160,90,40,0.35)', 'rgba(255,190,120,0.3)', 'rgba(120,60,30,0.3)'];
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(x - r, y - r * 0.62 + i * r * 0.36, r * 2, r * 0.2);
    }
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.22, r * 0.11, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255, 120, 70, 0.65)';
    ctx.fill();
  } else if (kind === 'garden') {
    disc(ctx, planet, '#6fe3a0', '#256b4c');
    marks(ctx, planet, 'rgba(16, 70, 90, 0.5)', 0.2);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (const mark of planet.marks.slice(0, 3)) {
      ctx.beginPath();
      ctx.ellipse(x + mark.dx, y + mark.dy, mark.r * 1.5, mark.r * 0.5, 0.4, 0, TAU);
      ctx.fill();
    }
  } else {
    // barren
    disc(ctx, planet, '#b3a894', '#5c5347');
    for (const mark of planet.marks) {
      ctx.beginPath();
      ctx.arc(x + mark.dx, y + mark.dy, Math.abs(mark.r) * 0.7, 0, TAU);
      ctx.fillStyle = 'rgba(30, 26, 22, 0.5)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + mark.dx - 1.5, y + mark.dy - 1.5, Math.abs(mark.r) * 0.7, Math.PI, Math.PI * 1.6);
      ctx.strokeStyle = 'rgba(230, 220, 200, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();

  // The giant's rings cross in front of the disc's lower half.
  if (kind === 'giant') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.55, r * 0.4, -0.18, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = 'rgba(240, 200, 150, 0.75)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.8, r * 0.48, -0.18, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.strokeStyle = 'rgba(240, 200, 150, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Garden moons.
  if (kind === 'garden') {
    for (let i = 0; i < 2; i += 1) {
      const a = time * (0.25 + i * 0.13) + i * 2.4;
      const mx = x + Math.cos(a) * r * 1.45;
      const my = y + Math.sin(a) * r * 0.6;
      ctx.beginPath();
      ctx.arc(mx, my, 4.5 - i, 0, TAU);
      ctx.fillStyle = '#cfd8dc';
      ctx.fill();
    }
  }
  // Limb outline.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = `hsla(${planet.hue}, 80%, 72%, 0.5)`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Meridian Station: a ringed hub that turns slowly, with its dock ring showing. */
function drawStation(ctx, station, time, docked) {
  const { x, y, radius: r } = station;
  ctx.beginPath();
  ctx.arc(x, y, MISSION.dockRange, 0, TAU);
  ctx.setLineDash([6, 9]);
  ctx.strokeStyle = docked ? 'rgba(94, 230, 200, 0.8)' : 'rgba(126, 180, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.1);
  glow.addColorStop(0, 'rgba(140, 190, 255, 0.20)');
  glow.addColorStop(1, 'rgba(140, 190, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.strokeStyle = '#aebfe0';
  ctx.lineWidth = 7;
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#ffc357';
    ctx.fillRect(r - 4, -3, 9, 6);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.fillStyle = '#26355c';
  ctx.fill();
  ctx.strokeStyle = '#7eb4ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, TAU);
  ctx.fillStyle = '#5ee6c8';
  ctx.fill();
}

/** The Kestrel-9: a survey dart with a lit cockpit and, under thrust, a drive flame. */
function drawShip(ctx, ship, thrusting, time) {
  const { x, y, angle } = ship;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (thrusting) {
    const flick = 16 + Math.sin(time * 41) * 4 + Math.sin(time * 67) * 3;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
    flame.addColorStop(0.4, 'rgba(255, 150, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.beginPath();
    ctx.moveTo(-11, -4.5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-11, 4.5);
    ctx.closePath();
    ctx.fillStyle = flame;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-9, -3);
  ctx.lineTo(-9, 3);
  ctx.lineTo(-12, 13);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  const hull = ctx.createLinearGradient(0, -13, 0, 13);
  hull.addColorStop(0, '#e8eefc');
  hull.addColorStop(0.5, '#9fb2d8');
  hull.addColorStop(1, '#5a6d99');
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 16, 36, 0.65)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, TAU);
  ctx.fillStyle = '#5ee6c8';
  ctx.fill();
  ctx.fillStyle = '#ffc357';
  ctx.fillRect(-10, -11, 3, 5);
  ctx.fillRect(-10, 6, 3, 5);
  ctx.restore();
  // Soft engine light on the dark.
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
  glow.addColorStop(0, 'rgba(140, 190, 255, 0.13)');
  glow.addColorStop(1, 'rgba(140, 190, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 44, y - 44, 88, 88);
}

/** Planet name plate: name, kind, and a teal tick once its survey is in the log. */
function drawNamePlate(ctx, planet) {
  ctx.font = '600 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  const label = planet.surveyed ? `✓ ${planet.name}` : planet.name;
  ctx.fillStyle = planet.surveyed ? INK.teal : INK.text;
  ctx.fillText(label, planet.x, planet.y - planet.radius - 14);
  ctx.font = '10px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText(`${planet.kind.toUpperCase()} WORLD`, planet.x, planet.y + planet.radius + 18);
}

/** The scan ring around a world: dashed at rest, filling as the survey holds. */
function drawScanRing(ctx, planet, time, progress) {
  const r = planet.radius + 26 + Math.sin(time * 2.2) * 2;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, r, 0, TAU);
  ctx.setLineDash([5, 7]);
  ctx.strokeStyle = 'rgba(94, 230, 200, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  if (progress > 0) {
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, r, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
    ctx.strokeStyle = INK.teal;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
}

/** Target brackets on the chosen course's world or station. */
function drawTargetBracket(ctx, x, y, r, time) {
  const s = r + 16 + Math.sin(time * 3) * 2;
  const len = 14;
  ctx.strokeStyle = INK.amber;
  ctx.lineWidth = 2.5;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * (s - len), y + sy * s);
    ctx.lineTo(x + sx * s, y + sy * s);
    ctx.lineTo(x + sx * s, y + sy * (s - len));
    ctx.stroke();
  }
}

/** Top-left instruments: the fuel gauge the whole route is planned around, and science. */
function drawInstruments(ctx, state) {
  panel(ctx, 16, 16, 300, 86);
  ctx.textAlign = 'left';
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText('FUEL', 30, 38);
  const fuel = state.fuel;
  const low = fuel <= 25;
  ctx.font = '700 20px Verdana, sans-serif';
  ctx.fillStyle = low ? INK.rose : INK.text;
  ctx.fillText(`${Math.round(fuel)}`, 78, 40);
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText('/ 100', 118, 40);
  // Gauge.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(30, 50, 272, 14, 7);
  ctx.fill();
  const gw = Math.max(0, 272 * (fuel / 100));
  if (gw > 2) {
    const grad = ctx.createLinearGradient(30, 0, 302, 0);
    grad.addColorStop(0, low ? '#ff7d9c' : '#ffc357');
    grad.addColorStop(1, low ? '#ff4d6d' : '#ff9d3c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(30, 50, gw, 14, 7);
    ctx.fill();
  }
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText('SCIENCE', 30, 88);
  ctx.font = '700 18px Verdana, sans-serif';
  ctx.fillStyle = INK.teal;
  ctx.fillText(`${Math.floor(state.science)}`, 102, 89);
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText('SURVEYED', 168, 88);
  ctx.font = '700 18px Verdana, sans-serif';
  ctx.fillStyle = INK.text;
  ctx.fillText(`${state.log.length} / 9`, 252, 89);

  // Mission clock, top centre.
  panel(ctx, 552, 16, 176, 40);
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.text;
  ctx.fillText(`T+ ${clockOf(state)}`, 640, 42);
}

/** The minimap: the whole Reach in a corner, so going further is a visible choice. */
function drawMinimap(ctx, state, cam) {
  const x = 1084;
  const y = 16;
  const w = 180;
  const h = 124;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 8 + (wx / CHART.width) * (w - 16);
  const sy = (wy) => y + 8 + (wy / CHART.height) * (h - 16);
  for (const planet of state.chart.planets) {
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), planet.surveyed ? 3.4 : 2.6, 0, TAU);
    ctx.fillStyle = planet.surveyed ? INK.teal : `hsl(${planet.hue}, 80%, 70%)`;
    ctx.fill();
  }
  ctx.fillStyle = '#7eb4ff';
  ctx.fillRect(sx(state.chart.station.x) - 3, sy(state.chart.station.y) - 3, 6, 6);
  ctx.strokeStyle = 'rgba(219, 231, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx(cam.x), sy(cam.y), (VIEW.width / CHART.width) * (w - 16), (VIEW.height / CHART.height) * (h - 16));
  const ship = state.ship;
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.4);
  ctx.lineTo(-4, 3.4);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  ctx.font = '9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.dim;
  ctx.fillText('THE VESPER REACH', x + w / 2, y + h - 4);
}

/** The discovery log: the right-hand panel the whole game is played to fill. */
function drawLog(ctx, state) {
  const x = 984;
  const y = 152;
  const w = 280;
  const h = 408;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = '700 13px Verdana, sans-serif';
  ctx.fillStyle = INK.amber;
  ctx.fillText('DISCOVERY LOG', x + 14, y + 24);
  ctx.font = '10px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText(`${state.log.length} of 9 worlds surveyed`, x + 14, y + 40);
  if (state.log.length === 0) {
    ctx.font = '12px Verdana, sans-serif';
    ctx.fillStyle = INK.dim;
    const lines = wrap(ctx, 'Nothing yet. Fly to a world, settle inside its ring and hold E to survey it. What you find will be written here.', w - 28);
    lines.forEach((line, i) => ctx.fillText(line, x + 14, y + 66 + i * 17));
    return;
  }
  let cy = y + 62;
  for (const entry of state.log.slice(0, 4)) {
    ctx.font = '700 12px Verdana, sans-serif';
    ctx.fillStyle = INK.teal;
    ctx.fillText(`${entry.planet}`, x + 14, cy);
    ctx.font = '10px Verdana, sans-serif';
    ctx.fillStyle = INK.dim;
    ctx.textAlign = 'right';
    ctx.fillText(entry.stamp, x + w - 14, cy);
    ctx.textAlign = 'left';
    cy += 15;
    ctx.font = '700 12.5px Verdana, sans-serif';
    ctx.fillStyle = INK.text;
    for (const line of wrap(ctx, entry.title, w - 28).slice(0, 2)) {
      ctx.fillText(line, x + 14, cy);
      cy += 15;
    }
    ctx.font = '11px Verdana, sans-serif';
    ctx.fillStyle = INK.dim;
    for (const line of wrap(ctx, entry.note, w - 28).slice(0, 2)) {
      ctx.fillText(line, x + 14, cy);
      cy += 14;
    }
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = INK.teal;
    const gain = entry.fuel > 0 ? `+${entry.science} SCIENCE · +${Math.round(entry.fuel)} FUEL` : `+${entry.science} SCIENCE`;
    ctx.fillText(gain, x + 14, cy + 2);
    cy += 24;
    if (cy > y + h - 30) break;
  }
  if (state.log.length > 4) {
    ctx.font = '10px Verdana, sans-serif';
    ctx.fillStyle = INK.dim;
    ctx.fillText(`… and ${state.log.length - 4} earlier in the log`, x + 14, y + h - 10);
  }
}

/** Bottom strip: how to fly, and the course readout with its distance. */
function drawBottomBar(ctx, state) {
  panel(ctx, 16, 664, 620, 40);
  ctx.font = '11.5px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK.dim;
  ctx.fillText('W thrust · A/D turn · S brake · E survey · P pause · M mute · click a world to set course', 30, 689);
  const target = state.target ?? null;
  if (target !== null) {
    const d = Math.round(Math.hypot(target.x - state.ship.x, target.y - state.ship.y));
    const isStation = target === state.chart.station;
    panel(ctx, 652, 664, 612, 40);
    ctx.font = '700 12.5px Verdana, sans-serif';
    ctx.fillStyle = INK.amber;
    const text = isStation
      ? `COURSE: MERIDIAN STATION — ${d} km — fuel for science`
      : `COURSE: ${target.name.toUpperCase()} — ${d} km — ${target.kind} world${target.surveyed ? ' · surveyed' : ' · UNSURVEYED'}`;
    ctx.fillText(text, 666, 689);
  }
}

/** The discovery banner: the moment a survey lands, centre screen, then gone. */
function drawBanner(ctx, state) {
  const banner = state.banner;
  if (banner === null) return;
  const fade = banner.t < 0.3 ? banner.t / 0.3 : banner.t > 4.4 ? Math.max(0, (5 - banner.t) / 0.6) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  const w = 520;
  const h = 128;
  const x = (VIEW.width - w) / 2 - 130;
  const y = 96;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.fillStyle = INK.amber;
  ctx.fillText(`— DISCOVERY · ${banner.planet.toUpperCase()} —`, x + w / 2, y + 26);
  ctx.font = '700 24px Georgia, serif';
  ctx.fillStyle = INK.text;
  ctx.fillText(banner.title, x + w / 2, y + 58);
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  for (const [i, line] of wrap(ctx, banner.note, w - 60).slice(0, 2).entries()) {
    ctx.fillText(line, x + w / 2, y + 80 + i * 17);
  }
  ctx.font = '700 13px Verdana, sans-serif';
  ctx.fillStyle = INK.teal;
  ctx.fillText(banner.fuel > 0 ? `+${banner.science} SCIENCE · +${Math.round(banner.fuel)} FUEL` : `+${banner.science} SCIENCE`, x + w / 2, y + 116);
  ctx.restore();
}

/** Title screen: the chart dim behind the name of the game and how to play it. */
function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(4, 6, 16, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = '700 76px Georgia, serif';
  ctx.fillStyle = INK.text;
  ctx.fillText('STARWARD SURVEY', VIEW.width / 2, 218);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = INK.amber;
  ctx.fillText('Chart the Vesper Reach — nine worlds, one tank of fuel.', VIEW.width / 2, 258);
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  const lines = [
    'Drift is free and thrust is not: plan every burn.',
    'Survey each world to fill the discovery log and earn science.',
    'Meridian Station, at the chart\'s heart, trades science back into fuel.',
    'Survey all nine worlds before the tank runs dry.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 330 + i * 26));
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = INK.text;
  ctx.fillText('W / ↑ thrust · A D / ← → turn · S / ↓ brake · E survey · click a world to set course', VIEW.width / 2, 470);
  if (Math.sin(time * 2.4) > -0.2) {
    ctx.font = '700 19px Verdana, sans-serif';
    ctx.fillStyle = INK.teal;
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', VIEW.width / 2, 540);
  }
}

/** End screen: the chart complete, or the ship stranded, with the mission's account. */
function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const complete = state.over.reason === 'complete';
  ctx.textAlign = 'center';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillStyle = complete ? INK.teal : INK.rose;
  ctx.fillText(complete ? 'CHART COMPLETE' : 'STRANDED IN THE REACH', VIEW.width / 2, 190);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText(
    complete
      ? 'Nine worlds surveyed. The Reach is on the chart now, because you flew it.'
      : 'The tank is dry and the drift has stopped. The log survives: it drifts with you.',
    VIEW.width / 2, 226,
  );
  const w = 560;
  const x = (VIEW.width - w) / 2;
  panel(ctx, x, 262, w, 218);
  ctx.textAlign = 'left';
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.fillText('Worlds surveyed', x + 30, 300);
  ctx.fillText('Science banked', x + 30, 330);
  ctx.fillText('Fuel remaining', x + 30, 360);
  ctx.fillText('Mission time', x + 30, 390);
  ctx.font = '700 16px Verdana, sans-serif';
  ctx.fillStyle = INK.text;
  ctx.textAlign = 'right';
  ctx.fillText(`${state.log.length} / 9`, x + w - 30, 300);
  ctx.fillText(`${Math.floor(state.science)}`, x + w - 30, 330);
  ctx.fillText(`${Math.round(state.fuel)}`, x + w - 30, 360);
  ctx.fillText(clockOf(state), x + w - 30, 390);
  ctx.font = '12px Verdana, sans-serif';
  ctx.fillStyle = INK.dim;
  ctx.textAlign = 'left';
  const names = state.log.map((e) => e.planet).join(' · ');
  for (const [i, line] of wrap(ctx, names === '' ? 'No world was surveyed.' : `Surveyed: ${names}`, w - 60).slice(0, 3).entries()) {
    ctx.fillText(line, x + 30, 424 + i * 17);
  }
  ctx.textAlign = 'center';
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillStyle = INK.teal;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, 540);
}

/**
 * Create the renderer on a canvas. It owns the camera (which follows the ship with
 * a lead toward its nose) and the letterbox transform between client pixels and
 * the logical screen.
 */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const cam = { x: 0, y: 0 };
  let backdrop = null;
  let backdropChart = null;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function fit() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  fit();
  window.addEventListener('resize', fit);

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  /** World coordinates under a logical screen point, through the current camera. */
  function toWorld(point) {
    return { x: point.x + cam.x, y: point.y + cam.y };
  }

  function updateCamera(state, dt, override) {
    let tx;
    let ty;
    if (override !== undefined) {
      tx = override.x;
      ty = override.y;
    } else {
      const ship = state.ship;
      tx = ship.x + ship.vx * 0.45 - VIEW.width / 2 + Math.cos(ship.angle) * CAMERA.lead * 0.4;
      ty = ship.y + ship.vy * 0.45 - VIEW.height / 2 + Math.sin(ship.angle) * CAMERA.lead * 0.4;
    }
    const k = override !== undefined ? 1 : Math.min(1, CAMERA.ease * dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    cam.x = Math.max(0, Math.min(CHART.width - VIEW.width, cam.x));
    cam.y = Math.max(0, Math.min(CHART.height - VIEW.height, cam.y));
  }

  /**
   * Paint one frame. `ui` carries { screen, thrust, time, camOverride } where
   * screen is 'title' | 'play' | 'paused' | 'over'.
   */
  function draw(state, ui) {
    if (backdropChart !== state.chart) {
      backdrop = paintBackdrop(state.chart);
      backdropChart = state.chart;
    }
    const time = ui.time;
    updateCamera(state, 1 / 60, ui.camOverride);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    // The chart, in world space.
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.drawImage(backdrop, cam.x, cam.y, VIEW.width, VIEW.height, cam.x, cam.y, VIEW.width, VIEW.height);
    // Nearer star depths drift a little against the chart: parallax.
    for (const star of state.chart.stars) {
      if (star.layer === 0) continue;
      const px = star.x - cam.x * (star.layer === 1 ? 0.04 : 0.09);
      const py = star.y - cam.y * (star.layer === 1 ? 0.04 : 0.09);
      if (px < cam.x - 4 || py < cam.y - 4 || px > cam.x + VIEW.width + 4 || py > cam.y + VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.tw);
      ctx.fillStyle = star.warm ? `rgba(255, 214, 160, ${0.85 * tw})` : `rgba(205, 225, 255, ${0.85 * tw})`;
      ctx.beginPath();
      ctx.arc(px, py, star.r, 0, TAU);
      ctx.fill();
    }
    // Course line to the target, under everything that matters.
    const target = state.target;
    if (target !== null && ui.screen === 'play') {
      ctx.beginPath();
      ctx.moveTo(state.ship.x, state.ship.y);
      ctx.lineTo(target.x, target.y);
      ctx.setLineDash([8, 10]);
      ctx.strokeStyle = 'rgba(255, 195, 87, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawStation(ctx, state.chart.station, time, state.docked);
    for (const planet of state.chart.planets) {
      if (planet.x + planet.radius * 2 < cam.x || planet.x - planet.radius * 2 > cam.x + VIEW.width) continue;
      if (planet.y + planet.radius * 2 < cam.y || planet.y - planet.radius * 2 > cam.y + VIEW.height) continue;
      drawPlanet(ctx, planet, time);
      drawNamePlate(ctx, planet);
      if (!planet.surveyed) {
        const scanning = state.scan !== null && state.scan.planet === planet;
        drawScanRing(ctx, planet, time, scanning ? state.scan.progress : 0);
      }
      if (target === planet) drawTargetBracket(ctx, planet.x, planet.y, planet.radius + 22, time);
    }
    if (target === state.chart.station) drawTargetBracket(ctx, state.chart.station.x, state.chart.station.y, state.chart.station.radius + 14, time);
    drawShip(ctx, state.ship, ui.thrust, time);
    // The survey prompt: what the ring under the ship is waiting for.
    if (ui.screen === 'play') {
      ctx.textAlign = 'center';
      if (state.scan !== null) {
        const p = state.scan.planet;
        ctx.font = '700 14px Verdana, sans-serif';
        ctx.fillStyle = INK.teal;
        ctx.fillText(`SURVEYING ${p.name.toUpperCase()} — ${Math.round(state.scan.progress * 100)}%`, p.x, p.y - p.radius - 44);
      } else {
        for (const planet of state.chart.planets) {
          if (planet.surveyed) continue;
          const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
          if (d < planet.radius + MISSION.scanRangePad) {
            ctx.font = '700 14px Verdana, sans-serif';
            ctx.fillStyle = INK.text;
            ctx.fillText(`HOLD E TO SURVEY ${planet.name.toUpperCase()}`, planet.x, planet.y - planet.radius - 44);
            break;
          }
        }
      }
    }
    ctx.restore();

    // Instruments, in screen space.
    if (ui.screen !== 'title') {
      drawInstruments(ctx, state);
      drawMinimap(ctx, state, cam);
      drawLog(ctx, state);
      drawBottomBar(ctx, state);
      if (ui.screen !== 'over') drawBanner(ctx, state);
      // Context prompts near the bottom centre.
      ctx.textAlign = 'center';
      if (state.docked && ui.screen === 'play') {
        ctx.font = '700 14px Verdana, sans-serif';
        ctx.fillStyle = INK.teal;
        ctx.fillText(state.fuel >= 99.5 ? 'DOCKED AT MERIDIAN STATION — TANKS FULL' : 'DOCKED — MERIDIAN IS TRADING SCIENCE FOR FUEL', VIEW.width / 2 - 130, 640);
      }
    }
    if (ui.screen === 'title') drawTitle(ctx, time);
    if (ui.screen === 'paused') {
      ctx.fillStyle = 'rgba(4, 6, 16, 0.5)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.font = '700 44px Georgia, serif';
      ctx.fillStyle = INK.text;
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    }
    if (ui.screen === 'over') drawOver(ctx, state);
    // Mute marker.
    if (ui.muted) {
      ctx.font = '11px Verdana, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = INK.dim;
      ctx.fillText('SOUND OFF (M)', VIEW.width - 16, VIEW.height - 12);
    }
  }

  return { draw, toLogical, toWorld, getCamera: () => cam };
}
