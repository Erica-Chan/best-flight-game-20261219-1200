// Instruments and screens: huge ALT / SPD / HDG numerals, a compass tape,
// lit cockpit gauges, fuel and hull bars, the ring guide arrow, and the
// title / landed / crashed screens. Readable shrunk to a thumbnail.

import { CONTROLS_LINE, MISSIONS, PALETTE, VIEW } from './config.js';
import { headingDegrees, nextRing, wrapAngle } from './flight.js';

const W = VIEW.width, H = VIEW.height;
const FONT = 'system-ui, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `800 50px ${FONT}`;
  ctx.fillText(value, x, y + 56);
  const wdt = ctx.measureText(value).width;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.fillText(unit, align === 'left' ? x + wdt + 10 : x - wdt - 10, y + 56);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255,246,224,0.18)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 15, 7); ctx.fill();
  ctx.fillStyle = frac < 0.18 ? '#ff5040' : colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * Math.max(0, Math.min(1, frac))), 15, 7); ctx.fill();
}

/** Compass tape across the top centre, current heading boxed. */
export function drawCompass(ctx, state) {
  const hdg = headingDegrees(state);
  panel(ctx, W / 2 - 215, 14, 430, 64);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(W / 2 - 205, 18, 410, 56, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.4;
    const cardinal = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg];
    ctx.fillStyle = cardinal ? PALETTE.hudText : 'rgba(255,246,224,0.55)';
    ctx.font = `bold ${cardinal ? 26 : 17}px ${FONT}`;
    ctx.fillText(cardinal ?? String(deg).padStart(3, '0'), x, 58);
    ctx.fillRect(x - 1, 62, 2, 9);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 11, 12); ctx.lineTo(W / 2 + 11, 12); ctx.lineTo(W / 2, 28); ctx.closePath(); ctx.fill();
}

/** One lit round gauge with a needle — the cockpit strip. */
function gauge(ctx, cx, cy, r, label, frac, text) {
  const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#2c3550'); g.addColorStop(1, '#12182c');
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = PALETTE.hudAmber; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = 'rgba(255,246,224,0.8)'; ctx.lineWidth = i % 5 ? 2 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * r * 0.8, cy + Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.hudAmber; ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(label, cx, cy + r * 0.5);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText(text, cx, cy + r * 0.5 + 20);
}

/** Cockpit instrument strip along the bottom edge, gauges lit amber. */
export function drawCockpit(ctx, state) {
  ctx.fillStyle = 'rgba(14,18,34,0.88)';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H - 92);
  ctx.quadraticCurveTo(W / 2, H - 138, W, H - 92);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  const cy = H - 60, r = 44;
  gauge(ctx, W / 2 - 240, cy, r, 'ALT m', state.alt / 700, String(Math.round(state.alt)));
  gauge(ctx, W / 2 - 120, cy, r, 'SPD m/s', state.speed / 140, String(Math.round(state.speed)));
  gauge(ctx, W / 2, cy, r, 'HDG', headingDegrees(state) / 360, `${String(headingDegrees(state)).padStart(3, '0')}°`);
  gauge(ctx, W / 2 + 120, cy, r, 'THROTTLE', state.throttle, `${Math.round(state.throttle * 100)}%`);
  gauge(ctx, W / 2 + 240, cy, r, 'FUEL', state.fuel / state.mission.fuel, String(Math.round(state.fuel)));
}

/** Guide arrow + distance to the next ring (or home runway). */
export function drawGuide(ctx, state) {
  const ring = nextRing(state);
  const target = ring ?? { x: 0, alt: 30, z: -200 };
  const dx = target.x - state.x, dz = target.z - state.z;
  const dist = Math.round(Math.hypot(dx, dz));
  const bearing = Math.atan2(dx, -dz);
  const rel = wrapAngle(bearing - state.heading);
  const cx = W / 2, cy = 128;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel);
  ctx.fillStyle = ring ? '#ffd23e' : '#3ee6a8';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(15, 12); ctx.lineTo(0, 4); ctx.lineTo(-15, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillStyle = PALETTE.hudText;
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
  ctx.fillText(ring ? `RING ${state.ringIndex + 1} · ${dist} m` : `RUNWAY · ${dist} m`, cx, cy + 52);
  ctx.shadowBlur = 0;
}

export function drawHud(ctx, state) {
  panel(ctx, 18, 14, 300, 182);
  bigReadout(ctx, 38, 52, 'ALTITUDE', String(Math.round(state.alt)), 'm');
  bigReadout(ctx, 38, 132, 'SPEED', String(Math.round(state.speed)), 'm/s');

  panel(ctx, W - 318, 14, 300, 182);
  bigReadout(ctx, W - 298, 52, 'HEADING', `${String(headingDegrees(state)).padStart(3, '0')}°`, '');
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText('MAIL RINGS', W - 298, 132);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(`${state.ringsHit} / ${state.mission.rings.length}`, W - 298, 178);
  // Ring pips.
  state.mission.rings.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(W - 150 + i * 24, 162, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < state.ringIndex ? '#3ee6a8' : i === state.ringIndex ? '#ffd23e' : 'rgba(255,246,224,0.3)';
    ctx.fill();
  });

  drawCompass(ctx, state);
  if (state.phase === 'flying') drawGuide(ctx, state);

  panel(ctx, 18, H - 218, 262, 104);
  bar(ctx, 38, H - 178, 222, 'FUEL', state.fuel / state.mission.fuel, '#ffb347');
  bar(ctx, 38, H - 138, 222, 'HULL', state.hull / 100, '#3ee6a8');

  panel(ctx, W - 280, H - 218, 262, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(state.mission.name, W - 260, H - 184);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `800 34px ${FONT}`;
  const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, W - 260, H - 146);
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = state.mission.wind ? '#7ab8e8' : 'rgba(255,246,224,0.6)';
  ctx.fillText(state.mission.wind ? `CROSSWIND ${Math.abs(state.mission.wind)} m/s` : 'CALM AIR', W - 150, H - 146);

  if (state.phase === 'flying' && state.messageTime > 0 && state.message) {
    ctx.textAlign = 'center';
    ctx.font = `800 30px ${FONT}`;
    const wdt = ctx.measureText(state.message).width + 56;
    panel(ctx, W / 2 - wdt / 2, H - 262, wdt, 52);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(state.message, W / 2, H - 226);
  }
  drawCockpit(ctx, state);
}

function centredLines(ctx, lines, y, gap) {
  lines.forEach(([text, size, colour, weight = 800], i) => {
    ctx.textAlign = 'center';
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 10;
    ctx.fillText(text, W / 2, y + i * gap);
    ctx.shadowBlur = 0;
  });
}

export function drawTitle(ctx, selected, time) {
  ctx.fillStyle = 'rgba(10,14,30,0.42)';
  ctx.fillRect(0, 0, W, H);
  centredLines(ctx, [
    ['LANTERN SKIES', 92, '#ffd23e'],
    ['NIGHT MAIL RUN', 44, PALETTE.hudText],
    ['Take off at dusk, thread every glowing mail ring, land home before the fuel dies.', 25, '#ffe9c4', 600],
  ], 128, 62);
  MISSIONS.forEach((m, i) => {
    const y = 322 + i * 86;
    panel(ctx, W / 2 - 400, y, 800, 72);
    if (i === selected) {
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(W / 2 - 400, y, 800, 72, 14); ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === selected ? '#ffd23e' : PALETTE.hudText;
    ctx.font = `800 32px ${FONT}`;
    ctx.fillText(m.name, W / 2 - 368, y + 34);
    ctx.font = `600 21px ${FONT}`;
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText(`${m.tagline}  (${m.rings.length} rings · fuel ${m.fuel})`, W / 2 - 368, y + 62);
  });
  const blink = Math.sin(time * 3) > -0.2;
  centredLines(ctx, [
    [blink ? 'Press 1–3 or click a sortie, then ENTER to take off' : '', 27, '#3ee6a8'],
    [CONTROLS_LINE, 21, 'rgba(255,246,224,0.85)', 600],
  ], 616, 40);
}

export function drawEnd(ctx, state) {
  const won = state.phase === 'landed';
  ctx.fillStyle = won ? 'rgba(8,26,22,0.5)' : 'rgba(30,8,10,0.55)';
  ctx.fillRect(0, 0, W, H);
  const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
  centredLines(ctx, [
    [won ? '✉  MAIL DELIVERED' : '✕  SORTIE LOST', 84, won ? '#3ee6a8' : '#ff7a5c'],
    [state.endReason, 28, PALETTE.hudText, 600],
    ...(won ? [[`Landing: ${state.landingGrade}`, 32, '#ffd23e']] : []),
  ], 190, 66);
  panel(ctx, W / 2 - 330, 372, 660, 196);
  const rows = [
    ['Rings threaded', `${state.ringsHit} / ${state.mission.rings.length}`],
    ['Flight time', `${mins}:${String(secs).padStart(2, '0')}  (par ${Math.floor(state.mission.parTime / 60)}:${String(state.mission.parTime % 60).padStart(2, '0')})`],
    ['Fuel left', `${Math.round(state.fuel)}`],
    ['Hull', `${Math.max(0, Math.round(state.hull))}%`],
    ['SCORE', String(state.score)],
  ];
  rows.forEach(([k, v], i) => {
    const y = 414 + i * 38;
    ctx.textAlign = 'left';
    ctx.font = `700 25px ${FONT}`;
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.fillText(k, W / 2 - 290, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = i === rows.length - 1 ? '#ffd23e' : PALETTE.hudText;
    ctx.font = `800 ${i === rows.length - 1 ? 34 : 25}px ${FONT}`;
    ctx.fillText(v, W / 2 + 290, y);
  });
  centredLines(ctx, [['ENTER — fly again      M — mission board', 25, '#3ee6a8']], 640, 40);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,14,30,0.55)';
  ctx.fillRect(0, 0, W, H);
  centredLines(ctx, [
    ['PAUSED', 72, '#ffd23e'],
    [CONTROLS_LINE, 23, PALETTE.hudText, 600],
    ['P — resume', 25, '#3ee6a8'],
  ], 300, 64);
}
