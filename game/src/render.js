// Chase-view renderer: a projected heightfield coast at dusk, glowing mail
// rings, a lit runway, harbour lights, and the lantern plane large in frame.
// Everything is drawn from the same world functions the physics uses.

import { PALETTE, RING_RADIUS, RUNWAY, VIEW } from './config.js';
import { CLOUDS, LIGHTHOUSE, TOWN_LIGHTS, groundHeight, terrainBand } from './world.js';
import { nextRing } from './flight.js';

const W = VIEW.width, H = VIEW.height;
const FOCAL = H * 1.05;

/** Camera behind and above the plane, looking along its heading. */
export function makeCamera(state, time) {
  const fx = Math.sin(state.heading), fz = -Math.cos(state.heading);
  const shake = state.shake * 6;
  return {
    x: state.x - fx * 58, z: state.z - fz * 58,
    alt: state.alt + 17 + Math.sin(time * 1.7) * 0.6,
    heading: state.heading, pitch: state.pitch * 0.55 - 0.045,
    shakeX: (Math.random() - 0.5) * shake, shakeY: (Math.random() - 0.5) * shake,
  };
}

/** Project a world point; returns {x, y, depth} or null when behind camera. */
export function project(cam, x, alt, z) {
  const dx = x - cam.x, dz = z - cam.z, dy = alt - cam.alt;
  const sinH = Math.sin(-cam.heading), cosH = Math.cos(-cam.heading);
  const right = dx * cosH - dz * sinH;
  const forward = -(dx * sinH + dz * cosH);
  if (forward < 8) return null;
  const cosP = Math.cos(cam.pitch), sinP = Math.sin(cam.pitch);
  const up = dy * cosP - forward * sinP;
  const depth = dy * sinP + forward * cosP;
  if (depth < 8) return null;
  return {
    x: W / 2 + (right / depth) * FOCAL + cam.shakeX,
    y: H * 0.52 - (up / depth) * FOCAL + cam.shakeY,
    depth,
  };
}

export function drawSky(ctx, night, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  if (night) { g.addColorStop(0, '#0a1226'); g.addColorStop(0.6, '#1d2a4d'); g.addColorStop(1, '#4a3a5e'); }
  else { g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.55, PALETTE.skyMid); g.addColorStop(1, PALETTE.skyLow); }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Stars fading in overhead.
  ctx.fillStyle = 'rgba(255,246,224,0.85)';
  for (let i = 0; i < 90; i++) {
    const sx = (i * 173.3) % W, sy = (i * 97.7) % (H * 0.42);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.8 + i));
    ctx.globalAlpha = (night ? 0.95 : 0.45) * tw * (1 - sy / (H * 0.5));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Low sun (or moon) with a halo, fixed over the western sea.
  const sunX = W * 0.8, sunY = H * 0.4;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, night ? 'rgba(220,230,255,0.75)' : 'rgba(255,190,110,0.85)');
  halo.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, night ? 26 : 40, 0, Math.PI * 2);
  ctx.fillStyle = night ? '#e8eeff' : PALETTE.sun;
  ctx.fill();
}

/** The coast itself: a heightfield mesh fanned ahead of the camera. */
export function drawTerrain(ctx, cam, night) {
  const rows = [];
  for (let d = 40; d < 7200; d *= 1.24) rows.push(d);
  const cols = 34;
  const fx = Math.sin(cam.heading), fz = -Math.cos(cam.heading);
  const rx = Math.cos(cam.heading), rz = Math.sin(cam.heading);
  const grid = rows.map((d) => {
    const pts = [];
    for (let c = 0; c <= cols; c++) {
      const lat = (c / cols - 0.5) * 2 * d * 1.35;
      const wx = cam.x + fx * d + rx * lat;
      const wz = cam.z + fz * d + rz * lat;
      const h = groundHeight(wx, wz);
      pts.push({ p: project(cam, wx, Math.max(h, 0), wz), h });
    }
    return pts;
  });
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d2 = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d2.p || !e.p) continue;
      const h = (a.h + b.h + d2.h + e.h) / 4;
      ctx.fillStyle = shade(terrainBand(h, night), h + ((r * 31 + c * 17) % 7 - 3) * 2.2, rows[r]);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d2.p.x, d2.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function shade(hex, h, dist) {
  // Dusk haze: far terrain melts toward the horizon colour.
  const n = parseInt(hex.slice(1), 16);
  const fog = Math.min(0.72, dist / 7200);
  const fr = 0x8a, fg = 0x6a, fb = 0x7d;
  const lift = h > 1.5 ? Math.min(26, h * 0.12) : 0;
  const r = Math.min(255, ((n >> 16) & 255) + lift) * (1 - fog) + fr * fog;
  const g = Math.min(255, ((n >> 8) & 255) + lift) * (1 - fog) + fg * fog;
  const b = Math.min(255, (n & 255) + lift) * (1 - fog) + fb * fog;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawRunway(ctx, cam, time) {
  const y = RUNWAY.elevation + 0.6;
  const corners = [
    project(cam, -RUNWAY.halfWidth, y, RUNWAY.zNear), project(cam, RUNWAY.halfWidth, y, RUNWAY.zNear),
    project(cam, RUNWAY.halfWidth, y, RUNWAY.zFar), project(cam, -RUNWAY.halfWidth, y, RUNWAY.zFar),
  ];
  if (corners.some((p) => !p)) return;
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = '#2e3242'; ctx.fill();
  ctx.strokeStyle = '#f4ece2'; ctx.lineWidth = 3; ctx.stroke();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#fff6e0';
  for (let z = RUNWAY.zNear - 40; z > RUNWAY.zFar + 30; z -= 90) {
    const a = project(cam, -3.2, y, z), b = project(cam, 3.2, y, z), c = project(cam, 3.2, y, z - 42), d = project(cam, -3.2, y, z - 42);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  // Edge lights, pulsing gently — the way home after dark.
  for (let z = RUNWAY.zNear; z >= RUNWAY.zFar; z -= 80) {
    for (const side of [-1, 1]) {
      const p = project(cam, side * (RUNWAY.halfWidth + 7), y + 2, z);
      if (!p) continue;
      const s = Math.max(2, 260 / p.depth) * (1 + 0.25 * Math.sin(time * 3 + z));
      glowDot(ctx, p.x, p.y, s, '#ffd23e');
    }
  }
  // Approach lights south of the threshold.
  for (let i = 1; i <= 6; i++) {
    const p = project(cam, 0, y + 2, RUNWAY.zNear + i * 85);
    if (p) glowDot(ctx, p.x, p.y, Math.max(2, 300 / p.depth), '#3ee6a8');
  }
}

export function drawRings(ctx, cam, state, time) {
  state.mission.rings.forEach(([x, alt, z], i) => {
    const done = i < state.ringIndex, isNext = i === state.ringIndex;
    const colour = done ? PALETTE.ringDone : isNext ? PALETTE.ringNext : PALETTE.ringLater;
    // Beacon column so the next ring reads from anywhere on the coast.
    if (isNext) {
      const top = project(cam, x, alt + 420, z), bot = project(cam, x, alt - RING_RADIUS, z);
      if (top && bot) {
        const g = ctx.createLinearGradient(0, top.y, 0, bot.y);
        g.addColorStop(0, 'rgba(255,210,62,0)');
        g.addColorStop(1, 'rgba(255,210,62,0.5)');
        ctx.fillStyle = g;
        const wdt = Math.max(3, 9000 / top.depth);
        ctx.fillRect(top.x - wdt / 2, top.y, wdt, bot.y - top.y);
      }
    }
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.035 : 1;
    ctx.beginPath();
    let started = false;
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 22) {
      const p = project(cam, x + Math.cos(a) * RING_RADIUS * pulse, alt + Math.sin(a) * RING_RADIUS * pulse, z);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    const centre = project(cam, x, alt, z);
    ctx.strokeStyle = colour;
    ctx.globalAlpha = done ? 0.35 : 1;
    ctx.lineWidth = centre ? Math.max(3, 5200 / centre.depth) : 3;
    ctx.shadowColor = colour; ctx.shadowBlur = isNext ? 26 : 10;
    ctx.stroke();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    if (centre && isNext) {
      ctx.fillStyle = colour;
      ctx.font = `bold ${Math.max(20, Math.min(44, 26000 / centre.depth))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y - RING_RADIUS * FOCAL / centre.depth - 14);
    }
  });
}

export function drawTownAndLighthouse(ctx, cam, time) {
  for (const light of TOWN_LIGHTS) {
    const p = project(cam, light.x, RUNWAY.elevation + 6, light.z);
    if (!p || p.depth > 5200) continue;
    const s = Math.max(1.4, 190 / p.depth);
    ctx.fillStyle = light.warm > 0.4 ? 'rgba(255,190,100,0.95)' : 'rgba(180,220,255,0.9)';
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  }
  const base = groundHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const foot = project(cam, LIGHTHOUSE.x, base, LIGHTHOUSE.z);
  const top = project(cam, LIGHTHOUSE.x, base + 95, LIGHTHOUSE.z);
  if (foot && top) {
    ctx.strokeStyle = '#f4ece2';
    ctx.lineWidth = Math.max(3, 2600 / foot.depth);
    ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    glowDot(ctx, top.x, top.y, Math.max(4, 700 / top.depth), '#fff2b0');
    const beamA = time * 0.7;
    ctx.strokeStyle = 'rgba(255,242,176,0.35)';
    ctx.lineWidth = Math.max(2, 900 / top.depth);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + Math.cos(beamA) * 320, top.y + Math.sin(beamA) * 42);
    ctx.stroke();
  }
}

export function drawClouds(ctx, cam) {
  for (const [x, alt, z, size] of CLOUDS) {
    const p = project(cam, x, alt, z);
    if (!p) continue;
    const wdt = size * FOCAL / p.depth;
    ctx.fillStyle = 'rgba(244,220,210,0.34)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.32, 0.08, 0.7], [0.34, 0.06, 0.75], [0.05, -0.14, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * wdt, p.y + oy * wdt * 0.3, wdt * 0.34 * s, wdt * 0.1 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function glowDot(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
}

/**
 * The mail plane from chase view, large and centre-frame: cream wings with
 * red tips banking with the roll, a lit canopy, spinning prop disc ahead of
 * the nose, and a glowing lantern slung under each wing.
 */
export function drawPlane(ctx, state, time) {
  const cx = W / 2, cy = H * 0.565 + Math.sin(time * 2.1) * 3 - state.pitch * 46;
  const bank = -state.roll * 0.82;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  const span = 560; // wingspan on screen — the aircraft owns the frame

  // Prop disc, seen edge-on ahead of the nose.
  ctx.beginPath();
  ctx.ellipse(0, -52, 14, 68, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(240,230,210,${0.1 + state.throttle * 0.16})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,230,210,0.5)'; ctx.lineWidth = 2; ctx.stroke();

  // Main wing.
  const wing = ctx.createLinearGradient(-span / 2, 0, span / 2, 0);
  wing.addColorStop(0, PALETTE.planeBody); wing.addColorStop(0.14, PALETTE.planeWing);
  wing.addColorStop(0.5, '#f6efdb'); wing.addColorStop(0.86, PALETTE.planeWing);
  wing.addColorStop(1, PALETTE.planeBody);
  ctx.beginPath();
  ctx.moveTo(-span / 2, 6); ctx.quadraticCurveTo(-span / 4, -26, 0, -30);
  ctx.quadraticCurveTo(span / 4, -26, span / 2, 6);
  ctx.quadraticCurveTo(span / 4, 16, 0, 14);
  ctx.quadraticCurveTo(-span / 4, 16, -span / 2, 6);
  ctx.closePath();
  ctx.fillStyle = wing; ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,50,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Wing ribs.
  ctx.strokeStyle = 'rgba(120,100,80,0.35)'; ctx.lineWidth = 2;
  for (let i = -5; i <= 5; i++) {
    if (!i) continue;
    ctx.beginPath(); ctx.moveTo(i * 48, -22 + Math.abs(i) * 3); ctx.lineTo(i * 48, 12); ctx.stroke();
  }

  // Fuselage, nose up-frame, tail toward the viewer.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#8e2f1e'); body.addColorStop(0.5, PALETTE.planeBody); body.addColorStop(1, '#8e2f1e');
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(52, -58, 56, 2);
  ctx.quadraticCurveTo(50, 66, 18, 100);
  ctx.lineTo(-18, 100);
  ctx.quadraticCurveTo(-50, 66, -56, 2);
  ctx.quadraticCurveTo(-52, -58, 0, -96);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,50,0.6)'; ctx.stroke();
  // Cream cheatline + mail roundel.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.fillRect(-54, 24, 108, 13);
  ctx.beginPath(); ctx.arc(0, 60, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd23e'; ctx.fill();
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 67);

  // Lit canopy.
  const canopy = ctx.createLinearGradient(0, -78, 0, -18);
  canopy.addColorStop(0, '#bfe6ff'); canopy.addColorStop(1, '#3a6a9a');
  ctx.beginPath();
  ctx.ellipse(0, -38, 30, 32, 0, 0, Math.PI * 2);
  ctx.fillStyle = canopy; ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,44,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-10, -50, 9, 14, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();

  // Tailplane and fin, closest to camera.
  ctx.beginPath();
  ctx.moveTo(-132, 96); ctx.quadraticCurveTo(0, 78, 132, 96);
  ctx.quadraticCurveTo(0, 114, -132, 96); ctx.closePath();
  ctx.fillStyle = PALETTE.planeWing; ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 44); ctx.lineTo(0, 104); ctx.lineTo(-5, 104); ctx.lineTo(-5, 52); ctx.closePath();
  ctx.fillStyle = PALETTE.planeTrim; ctx.fill();

  // Lanterns under each wing — the night mail's signature.
  for (const side of [-1, 1]) {
    const lx = side * 205, ly = 26 + Math.sin(time * 2.6 + side) * 3;
    ctx.strokeStyle = 'rgba(30,30,50,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, 8); ctx.lineTo(lx, ly - 12); ctx.stroke();
    glowDot(ctx, lx, ly, 15, '#ffb347');
    ctx.fillStyle = '#7a3a1e';
    ctx.fillRect(lx - 8, ly - 13, 16, 5);
    ctx.fillRect(lx - 8, ly + 9, 16, 5);
  }
  // Navigation lights.
  glowDot(ctx, -span / 2 + 6, 6, 7, '#ff5040');
  glowDot(ctx, span / 2 - 6, 6, 7, '#3ee6a8');
  ctx.restore();
}

/** Whole scene for one frame. */
export function drawScene(ctx, state, time) {
  const night = !!state.mission.night;
  const cam = makeCamera(state, time);
  drawSky(ctx, night, time);
  drawTerrain(ctx, cam, night);
  drawRunway(ctx, cam, time);
  drawTownAndLighthouse(ctx, cam, time);
  drawRings(ctx, cam, state, time);
  drawClouds(ctx, cam);
  drawPlane(ctx, state, time);
  return cam;
}

export { nextRing };
