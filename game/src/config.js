// Lantern Skies — Night Mail Run: missions, palette and flight constants.
// You are the dusk mail pilot of a lantern-lit seaplane coast: take off,
// thread every glowing mail ring over the islands, then land back on the
// home runway before the fuel (and the light) runs out.

export const VIEW = { width: 1280, height: 720 };

export const PALETTE = {
  skyTop: '#1b2a52', skyMid: '#5a4a7a', skyLow: '#e8845c', sun: '#ffd9a0',
  seaDeep: '#173f5e', seaShallow: '#2a7a8c', sand: '#e8c98a',
  grass: '#4d8a52', forest: '#2e5e3e', rock: '#7a6a72', snow: '#f4ece2',
  ringNext: '#ffd23e', ringDone: '#3ee6a8', ringLater: '#7ab8e8',
  hudAmber: '#ffb347', hudText: '#fff6e0', panel: 'rgba(16,20,38,0.78)',
  planeBody: '#c8452c', planeWing: '#e8e0cc', planeTrim: '#2c3e5e',
};

export const FLIGHT = {
  maxSpeed: 118,          // m/s at full throttle, level
  stallSpeed: 30,         // below this the wing stops holding you up
  rotateSpeed: 38,        // speed where the nose can lift off the runway
  safeTouchdown: 58,      // fastest gentle landing
  hardSink: 7.5,          // m/s descent that bends the airframe
  crashSink: 15,
  maxPitch: 0.52, maxRoll: 1.05,
  turnRate: 0.62,         // rad/s at full bank
  fuelBurn: 0.55,         // units/s at full throttle
};

// The home strip: a lit runway on the mail island, heading north (heading 0).
export const RUNWAY = { x: 0, zNear: 260, zFar: -720, halfWidth: 48, elevation: 9 };

// Three sorties of rising difficulty: more rings, less fuel, real wind.
export const MISSIONS = [
  {
    id: 'dusk-mail', name: '1 · DUSK MAIL', tagline: 'Six rings over a calm coast. Learn the route home.',
    fuel: 100, wind: 0, parTime: 150,
    rings: [
      [0, 210, -1500], [950, 280, -2600], [2050, 360, -1750],
      [2150, 310, -150], [1250, 250, 1150], [0, 215, 1750],
    ],
  },
  {
    id: 'storm-coast', name: '2 · STORM COAST', tagline: 'Eight rings, a crosswind off the sea, tighter fuel.',
    fuel: 82, wind: 7, parTime: 190,
    rings: [
      [0, 230, -1600], [-1150, 330, -2500], [-2250, 420, -1300], [-1900, 300, 250],
      [-700, 260, 1350], [800, 300, 1500], [1500, 260, 500], [0, 220, 1850],
    ],
  },
  {
    id: 'lantern-night', name: '3 · LANTERN NIGHT', tagline: 'Ten rings in the dark. The lanterns are your only map.',
    fuel: 74, wind: -5, parTime: 230, night: true,
    rings: [
      [0, 240, -1700], [1100, 360, -2800], [2400, 460, -2100], [2650, 380, -500],
      [1750, 300, 800], [500, 270, 1650], [-900, 320, 1500], [-1900, 400, 350],
      [-1500, 300, -1100], [0, 225, 1900],
    ],
  },
];

export const RING_RADIUS = 95;   // generous hoop, readable from far away
export const CONTROLS_LINE = 'W/S throttle · ↑↓ pitch · ←→ bank · mouse steers · wheel throttle · Space brake · P pause';
