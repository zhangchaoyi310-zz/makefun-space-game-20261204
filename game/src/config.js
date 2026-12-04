// Starward Survey: every tuning number, colour and catalogue entry in one place.
// The playfield is a fixed 1280x720 logical screen; the chart world behind it is
// CHART wide and tall, and the renderer scales the screen to the window.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Logical screen the whole game is composed on; render.js scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The star chart itself: the world the ship flies around in. */
export const CHART = { width: 2600, height: 1800 };

/** Where the camera keeps the ship: it follows with a soft lead toward the nose. */
export const CAMERA = { lead: 90, ease: 5.5 };

export const SHIP = {
  radius: 13,
  /** Degrees a second the nose turns under A/D or the arrow keys. */
  turnRate: 210,
  /** Pixels a second squared the main drive adds along the nose. */
  thrust: 265,
  /** Retro burn, pixels a second squared, on S / Down: the brake that makes drift a choice. */
  brake: 190,
  /** Velocity kept each second with no input: space is thin, so drift lasts. */
  dragKeep: 0.55,
  maxSpeed: 340,
  /** Fuel a second at full thrust; braking costs half this. */
  fuelBurn: 2.6,
  fuelBrake: 1.2,
};

export const MISSION = {
  fuelMax: 100,
  /** Science a routine survey reading is worth before the planet's own value is added. */
  surveyBase: 10,
  /** Seconds a survey scan must hold inside a planet's ring. */
  scanSeconds: 2.4,
  /** How close, in pixels from a planet's centre, the ship must be to scan it. */
  scanRangePad: 95,
  /** Science charged at Meridian Station for each unit of fuel pumped. */
  refuelCostPerUnit: 0.22,
  /** Distance from the station's centre where its dock ring answers. */
  dockRange: 120,
};

export const STATION = { name: 'Meridian Station', radius: 34 };

/** The nine worlds of the Vesper Reach, each with its own look, survey yield and secret. */
export const PLANET_CATALOG = [
  { name: 'Pyrrhos', kind: 'lava', radius: 46, science: 26, hue: 18,
    blurb: 'A world still cooling, its crust cracked over rivers of light.' },
  { name: 'Cryndel', kind: 'ice', radius: 40, science: 18, hue: 199,
    blurb: 'A locked sea of blue ice, breathing slow geysers into the dark.' },
  { name: 'Verdance', kind: 'jungle', radius: 44, science: 22, hue: 128,
    blurb: 'Canopy from pole to pole, and something moving under it.' },
  { name: 'Ondira', kind: 'ocean', radius: 42, science: 20, hue: 216,
    blurb: 'No land at all: one ocean, three hundred storms, endless rain.' },
  { name: 'Khal-Dune', kind: 'desert', radius: 38, science: 15, hue: 38,
    blurb: 'Dunes the size of mountain ranges, marching with the wind.' },
  { name: 'Prismara', kind: 'crystal', radius: 36, science: 30, hue: 276,
    blurb: 'Crystal spires that ring like bells when the solar wind passes.' },
  { name: 'Zephyra', kind: 'giant', radius: 62, science: 24, hue: 24,
    blurb: 'A ringed giant whose storms could swallow the other worlds whole.' },
  { name: 'Morvane', kind: 'barren', radius: 34, science: 12, hue: 30,
    blurb: 'A grey, airless rock. The charts call it worthless. Charts lie.' },
  { name: 'Selenea', kind: 'garden', radius: 42, science: 28, hue: 160,
    blurb: 'Meadows under two small moons: the Reach\'s one gentle world.' },
];

/** What a survey can turn up, by planet kind: the discovery the log records. */
export const FINDINGS = {
  lava: [
    { title: 'Glass obsidian fields', note: 'Volcanic glass sharp enough to slice light.', science: 8 },
    { title: 'A river that flows uphill', note: 'Magnetic currents drag molten rock against the slope.', science: 12 },
  ],
  ice: [
    { title: 'Fuel ice, harvestable', note: 'Cracked Cryndel ice yields volatiles: tanks topped up.', science: 4, fuel: 26 },
    { title: 'A frozen survey probe', note: 'Older than the Reach charts by two centuries. Someone was here.', science: 14 },
  ],
  jungle: [
    { title: 'Singing canopy', note: 'The trees resonate at dawn, a chord no wind explains.', science: 10 },
    { title: 'Bioluminescent river delta', note: 'The water glows where the current slows, in patterns.', science: 12 },
  ],
  ocean: [
    { title: 'A storm that never moves', note: 'One cyclone, fixed over the pole for at least a century.', science: 11 },
    { title: 'Whale-song on the hydrophones', note: 'Something down there is answering our pings, in kind.', science: 15 },
  ],
  desert: [
    { title: 'Buried starship hull', note: 'No registry, no markings. The sand kept it a long time.', science: 16 },
    { title: 'Glass dunes', note: 'An ancient impact fused a whole erg into green glass.', science: 9 },
  ],
  crystal: [
    { title: 'The Bell Spire', note: 'Ninety metres of crystal, humming a perfect fifth.', science: 14 },
    { title: 'A natural lens array', note: 'The spires focus starlight into a writing of bright lines.', science: 13 },
  ],
  giant: [
    { title: 'A moon inside the rings', note: 'Uncharted, shepherd moon, holding the ring gap open.', science: 12 },
    { title: 'Fuel skimming run', note: 'Zephyra\'s upper air is rich: scoops out, tanks filled.', science: 5, fuel: 30 },
  ],
  barren: [
    { title: 'The Morvane Cache', note: 'A smuggler\'s vault under the regolith: charts, coin, and a star map to somewhere else.', science: 22 },
    { title: 'Perfectly round crater', note: 'Too round. Whatever made it aimed.', science: 10 },
  ],
  garden: [
    { title: 'First landing meadow', note: 'Ground firm, air sweet. A flag planted for whoever comes next.', science: 12 },
    { title: 'Ruined observatory', note: 'Someone watched the stars from here, long before us.', science: 15 },
  ],
};

/** Colours of the fiction: deep chart ink, survey amber, signal teal, warning rose. */
export const INK = {
  spaceTop: '#070b1d',
  spaceBottom: '#0d1230',
  panel: 'rgba(10, 16, 36, 0.82)',
  panelEdge: 'rgba(126, 180, 255, 0.35)',
  text: '#dbe7ff',
  dim: '#8fa5cc',
  amber: '#ffc357',
  teal: '#5ee6c8',
  rose: '#ff7d9c',
  violet: '#b79aff',
};
