// The coast: a deterministic heightfield of islands in a dusk sea, the home
// runway plateau, a harbour town of lit windows and a lighthouse. Pure
// functions of (x, z) so physics and rendering always agree on the ground.

import { RUNWAY } from './config.js';

// Island peaks: [x, z, height, radius]. The mail island carries the runway;
// the ring route threads between the others.
const ISLANDS = [
  [0, -200, 46, 950],        // home / mail island (plateau carved below)
  [1500, -2300, 210, 900],   // ring 2 shoulder
  [2500, -900, 300, 1050],   // big eastern peak
  [1900, 700, 150, 800],
  [-1600, -2100, 260, 1000], // western peak
  [-2300, 300, 190, 900],
  [-900, 1500, 120, 750],
  [700, 2100, 90, 700],
  [-400, -3400, 170, 850],
  [3300, -2600, 240, 950],
  [-3300, -900, 210, 900],
  [200, 3400, 130, 800],
];

function smoothstep(a, b, t) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Small deterministic ripple so slopes are not billiard-smooth.
function ripple(x, z) {
  return Math.sin(x * 0.011 + z * 0.007) * 6 + Math.sin(x * 0.003 - z * 0.013) * 9;
}

/** Ground height in metres at world (x, z); sea level is 0. */
export function groundHeight(x, z) {
  let h = -14; // seabed
  for (const [ix, iz, peak, radius] of ISLANDS) {
    const dx = x - ix, dz = z - iz;
    const d2 = (dx * dx + dz * dz) / (radius * radius);
    if (d2 < 4) h = Math.max(h, peak * Math.exp(-d2 * 1.6) - 12);
  }
  if (h > 4) h += ripple(x, z) * smoothstep(4, 60, h);
  // Carve the flat mail-island plateau the runway and town sit on.
  const px = smoothstep(560, 300, Math.abs(x));
  const pz = smoothstep(1150, 780, Math.abs(z + 230));
  const plateau = px * pz;
  if (plateau > 0) h = h * (1 - plateau) + RUNWAY.elevation * plateau;
  return h;
}

/** True when (x, z) is over the paved strip itself. */
export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z <= RUNWAY.zNear && z >= RUNWAY.zFar;
}

/** Colour band for a terrain height — sea, sand, grass, forest, rock, snow. */
export function terrainBand(h, night) {
  if (h < 1.5) return night ? '#12283f' : '#1d5a74';
  if (h < 7) return night ? '#8a744e' : '#e8c98a';
  if (h < 42) return night ? '#274d33' : '#4d8a52';
  if (h < 110) return night ? '#1d3d2c' : '#2e5e3e';
  if (h < 205) return night ? '#4a4048' : '#7a6a72';
  return night ? '#cbbfae' : '#f4ece2';
}

// Harbour town: window lights scattered on the home island, fixed by seed.
export const TOWN_LIGHTS = (() => {
  const lights = [];
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 260; i++) {
    const x = -430 + rand() * 300 + (rand() < 0.3 ? 560 : 0);
    const z = -650 + rand() * 950;
    if (Math.abs(x) < 70) continue; // keep the strip clear
    lights.push({ x, z, warm: rand() });
  }
  return lights;
})();

export const LIGHTHOUSE = { x: -520, z: -880 };

// Low dusk clouds drifting over the route, drawn as soft billboards.
export const CLOUDS = [
  [-800, 620, -2200, 520], [1400, 700, -3200, 640], [2600, 580, -1400, 480],
  [-2400, 660, -600, 560], [900, 640, 900, 500], [-1300, 600, 1600, 460],
  [300, 760, -4600, 760], [-3200, 700, -2600, 620],
];
