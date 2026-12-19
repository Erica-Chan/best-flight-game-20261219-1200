// Flight model and sortie state: throttle, pitch, bank, stall, fuel, hull,
// ring threading, landing judgement and every way a sortie can end.

import { FLIGHT, MISSIONS, RING_RADIUS, RUNWAY } from './config.js';
import { groundHeight, onRunway } from './world.js';

export function newSortie(missionIndex) {
  const mission = MISSIONS[missionIndex];
  return {
    phase: 'flying',           // flying | landed | crashed
    missionIndex, mission,
    x: 0, z: 190, alt: RUNWAY.elevation + 2,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, verticalSpeed: 0,
    onGround: true, airborneOnce: false,
    fuel: mission.fuel, hull: 100,
    ringIndex: 0, ringsHit: 0, time: 0,
    message: 'Throttle up with W — rotate at 38 m/s', messageTime: 6,
    endReason: '', score: 0, landingGrade: '',
    shake: 0, propAngle: 0,
  };
}

export function nextRing(state) {
  const r = state.mission.rings[state.ringIndex];
  return r ? { x: r[0], alt: r[1], z: r[2] } : null;
}

function say(state, text, seconds = 3.5) {
  state.message = text;
  state.messageTime = seconds;
}

function endSortie(state, phase, reason) {
  state.phase = phase;
  state.endReason = reason;
  const ringScore = state.ringsHit * 1000;
  const timeBonus = Math.max(0, Math.round((state.mission.parTime - state.time) * 8));
  const fuelBonus = Math.round(state.fuel * 6);
  const hullBonus = Math.round(state.hull * 4);
  state.score = phase === 'landed' ? ringScore + timeBonus + fuelBonus + hullBonus : ringScore;
}

/**
 * Advance the sortie by dt seconds.
 * input: { throttleDelta, pitchInput, rollInput, brake } each -1..1-ish.
 * Returns event names that happened this step ('ring', 'touchdown', ...).
 */
export function stepFlight(state, input, dt) {
  const events = [];
  if (state.phase !== 'flying') return events;
  state.time += dt;
  state.messageTime = Math.max(0, state.messageTime - dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);
  state.propAngle += dt * (4 + state.throttle * 46);

  // --- controls -----------------------------------------------------------
  state.throttle = clamp(state.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (state.fuel <= 0) state.throttle = 0;
  const authority = clamp(state.speed / 55, 0.25, 1); // controls bite with airflow
  state.pitch = clamp(state.pitch + input.pitchInput * dt * 0.85 * authority, -FLIGHT.maxPitch, FLIGHT.maxPitch);
  if (!input.pitchInput) state.pitch *= Math.pow(0.35, dt); // settle toward level
  state.roll = clamp(state.roll + input.rollInput * dt * 2.4 * authority, -FLIGHT.maxRoll, FLIGHT.maxRoll);
  if (!input.rollInput) state.roll *= Math.pow(0.12, dt);   // wings level themselves

  // --- speed, fuel, turn ----------------------------------------------------
  const thrust = state.throttle * 26;
  const drag = 0.0019 * state.speed * state.speed + (input.brake ? 9 : 0);
  const gravityAlongPath = -Math.sin(state.pitch) * 9.8;
  state.speed = clamp(state.speed + (thrust - drag + gravityAlongPath) * dt, 0, 150);
  if (state.throttle > 0.02) state.fuel = Math.max(0, state.fuel - FLIGHT.fuelBurn * state.throttle * dt);
  if (!state.onGround) state.heading += Math.sin(state.roll) * FLIGHT.turnRate * authority * dt;

  // --- move -----------------------------------------------------------------
  const ground = Math.max(groundHeight(state.x, state.z), 0);
  const stalled = !state.onGround && state.speed < FLIGHT.stallSpeed;
  let climb = Math.sin(state.pitch) * state.speed;
  if (stalled) climb -= (FLIGHT.stallSpeed - state.speed) * 0.55; // nose drops, wing quits
  if (state.onGround) climb = 0;
  state.verticalSpeed = climb;

  const fx = Math.sin(state.heading), fz = -Math.cos(state.heading);
  const groundSpeed = Math.cos(state.pitch) * state.speed;
  state.x += (fx * groundSpeed + state.mission.wind) * dt;
  state.z += fz * groundSpeed * dt;
  state.alt += climb * dt;

  // --- leaving / meeting the ground ----------------------------------------
  const groundNow = Math.max(groundHeight(state.x, state.z), 0);
  if (state.onGround) {
    state.alt = groundNow + 2;
    if (state.speed >= FLIGHT.rotateSpeed && state.pitch > 0.07) {
      state.onGround = false;
      state.airborneOnce = true;
      say(state, 'Airborne — climb to the gold ring');
      events.push('takeoff');
    } else if (!onRunway(state.x, state.z) && state.speed > 24) {
      state.hull -= 26 * dt; state.shake = Math.max(state.shake, 0.5);
      if (state.hull <= 0) { endSortie(state, 'crashed', 'You ran off the strip and broke the undercarriage.'); events.push('crash'); }
    }
  } else if (state.alt <= groundNow + 2 ||
      (state.alt <= groundNow + 3.4 && state.verticalSpeed < 1.2 && state.pitch < 0.045)) {
    // Ground effect: skim low and slow with the nose level and she settles
    // onto the strip instead of floating the whole length of it.
    state.alt = groundNow + 2;
    events.push(...touchdown(state, groundNow));
  }
  void ground;

  // --- rings ------------------------------------------------------------------
  const ring = nextRing(state);
  if (ring && !state.onGround) {
    const dx = state.x - ring.x, dy = state.alt - ring.alt, dz = state.z - ring.z;
    if (dx * dx + dy * dy + dz * dz < RING_RADIUS * RING_RADIUS) {
      state.ringIndex += 1;
      state.ringsHit += 1;
      events.push('ring');
      if (state.ringIndex >= state.mission.rings.length) {
        say(state, 'All rings threaded — bring her home to the lit runway', 6);
      } else {
        say(state, `Ring ${state.ringsHit} of ${state.mission.rings.length} — next one is gold`);
      }
    }
  }

  // --- warnings ---------------------------------------------------------------
  if (stalled && state.messageTime <= 0) say(state, 'STALL — nose down, add throttle', 1.2);
  else if (state.fuel > 0 && state.fuel < 14 && state.messageTime <= 0) say(state, 'LOW FUEL — head for the runway', 2);
  else if (state.fuel <= 0 && state.messageTime <= 0) say(state, 'TANK DRY — glide her in', 2.5);
  return events;
}

function touchdown(state, groundNow) {
  const sink = -state.verticalSpeed;
  const overStrip = onRunway(state.x, state.z);
  const headingError = Math.abs(wrapAngle(state.heading)); // runway points north
  const aligned = headingError < 0.45 || Math.abs(Math.abs(wrapAngle(state.heading)) - Math.PI) < 0.45;

  if (groundNow <= 1 && !overStrip) {
    endSortie(state, 'crashed', 'You ditched in the sea short of the harbour lights.');
    return ['crash'];
  }
  if (sink > FLIGHT.crashSink || state.speed > 92) {
    endSortie(state, 'crashed', overStrip
      ? 'You arrived far too fast and folded the landing gear.'
      : 'You flew into the hillside — the lanterns went out.');
    return ['crash'];
  }
  if (!overStrip) {
    if (sink > FLIGHT.hardSink) {
      endSortie(state, 'crashed', 'Rough ground, hard arrival — the mail plane is wrecked.');
      return ['crash'];
    }
    state.onGround = true; state.pitch = 0; state.roll = 0;
    state.hull -= 18; state.shake = 0.8;
    say(state, 'Forced down off-strip. Throttle up to try again — hull damaged', 5);
    return ['rough-landing'];
  }
  // On the strip: judge the landing.
  state.onGround = true; state.pitch = 0; state.roll = 0;
  const ringsDone = state.ringIndex >= state.mission.rings.length;
  if (!ringsDone) {
    say(state, `Touchdown — but ${state.mission.rings.length - state.ringsHit} rings still wait. Take off again`, 5);
    return ['touchdown-early'];
  }
  if (!aligned || sink > FLIGHT.hardSink || state.speed > FLIGHT.safeTouchdown + 18) {
    state.hull -= 30; state.shake = 1;
    if (state.hull <= 0) {
      endSortie(state, 'crashed', 'A sideways arrival on the strip wrecked the plane.');
      return ['crash'];
    }
    say(state, 'That landing hurt — roll out, turn around, and grease the next one', 5);
    return ['hard-landing'];
  }
  state.landingGrade = sink < 2.2 && state.speed < 46 ? 'GREASED IT' : sink < 4.5 ? 'SMOOTH' : 'FIRM BUT FAIR';
  endSortie(state, 'landed', 'The night mail is home, lanterns still lit.');
  return ['landed'];
}

export function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
/** Heading in degrees 0..359, 0 = north. */
export function headingDegrees(state) {
  return Math.round(((state.heading * 180 / Math.PI) % 360 + 360) % 360);
}
