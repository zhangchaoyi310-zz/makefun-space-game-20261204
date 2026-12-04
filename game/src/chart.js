// The Vesper Reach itself: a star chart laid out once from a seed. Planet places are
// composed by hand (a chart someone charted) and jittered a little by the seed, so
// every run's map is the same map; each world also gets its surface features and
// the one discovery its survey will turn up.
import { CHART, FINDINGS, PLANET_CATALOG, STATION } from './config.js';

/** Hand-set berths for the nine worlds, in catalogue order, spread over the Reach. */
const BERTHS = [
  { x: 430, y: 390 },   // Pyrrhos
  { x: 2170, y: 340 },  // Cryndel
  { x: 770, y: 1340 },  // Verdance
  { x: 1990, y: 1430 }, // Ondira
  { x: 2360, y: 890 },  // Khal-Dune
  { x: 1060, y: 570 },  // Prismara
  { x: 570, y: 900 },   // Zephyra
  { x: 1630, y: 1190 }, // Morvane
  { x: 1470, y: 430 },  // Selenea
];

/** Surface marks for one planet: spots the renderer shades in, placed inside its disc. */
function surfaceMarks(random, radius, count) {
  const marks = [];
  for (let i = 0; i < count; i += 1) {
    const angle = random.range(0, Math.PI * 2);
    const dist = Math.sqrt(random.next()) * radius * 0.72;
    marks.push({
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist * 0.92,
      r: random.range(radius * 0.08, radius * 0.24),
      shade: random.range(-1, 1),
    });
  }
  return marks;
}

/**
 * Build the chart for a seed: three depths of stars, soft nebula clouds, the nine
 * worlds with their features and findings, and Meridian Station at its heart.
 */
export function createChart(random) {
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [520, 320, 160][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random.range(0, CHART.width),
        y: random.range(0, CHART.height),
        r: [0.7, 1.1, 1.7][layer] * random.range(0.6, 1.3),
        layer,
        tw: random.range(0, Math.PI * 2),
        warm: random.chance(0.18),
      });
    }
  }

  const nebulae = [
    { x: 620, y: 480, r: 560, color: '88, 70, 190' },
    { x: 2050, y: 1150, r: 640, color: '28, 110, 150' },
    { x: 1500, y: 760, r: 480, color: '150, 60, 120' },
    { x: 350, y: 1500, r: 430, color: '40, 130, 110' },
  ].map((n) => ({ ...n, r: n.r * random.range(0.9, 1.1) }));

  const planets = PLANET_CATALOG.map((entry, index) => {
    const berth = BERTHS[index];
    return {
      ...entry,
      x: berth.x + random.range(-36, 36),
      y: berth.y + random.range(-30, 30),
      marks: surfaceMarks(random, entry.radius, entry.kind === 'giant' ? 5 : 9),
      spin: random.range(0, Math.PI * 2),
      finding: random.pick(FINDINGS[entry.kind]),
      surveyed: false,
    };
  });

  return {
    stars,
    nebulae,
    planets,
    station: { name: STATION.name, radius: STATION.radius, x: CHART.width / 2, y: CHART.height / 2 + 40 },
  };
}

/** The planet whose scan ring holds the point, or null: rings reach radius + pad. */
export function planetAt(chart, x, y, pad) {
  for (const planet of chart.planets) {
    const dx = x - planet.x;
    const dy = y - planet.y;
    if (dx * dx + dy * dy <= (planet.radius + pad) * (planet.radius + pad)) return planet;
  }
  return null;
}

/** Distance in chart units between two points, the game's kilometres. */
export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
