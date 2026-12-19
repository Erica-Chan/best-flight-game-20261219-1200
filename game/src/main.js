// Lantern Skies — Night Mail Run. Main loop and screen flow:
// title (mission board) -> flying -> landed / crashed -> fly again.
// ?shot=cover|title|landing|win poses a real rendered frame for screenshots.

import { VIEW } from './config.js';
import { newSortie, stepFlight } from './flight.js';
import { drawScene } from './render.js';
import { drawEnd, drawHud, drawPaused, drawTitle } from './hud.js';
import { makeInput } from './input.js';
import { playEvent, startAudio, updateAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');

let screen = 'title';        // title | flying | paused | ended
let selected = 0;
let state = newSortie(0);
let clock = 0;

function startSortie(index) {
  selected = index;
  state = newSortie(index);
  screen = 'flying';
}

// Screenshot poses: real states of the real game, frozen mid-sortie.
function poseShot(name) {
  if (name === 'cover') {
    state = newSortie(0);
    Object.assign(state, {
      x: -190, z: -960, alt: 228, heading: 0.33, pitch: 0.05, roll: 0.3,
      speed: 74, throttle: 0.82, onGround: false, airborneOnce: true,
      fuel: 88, time: 41, message: 'Thread the gold mail ring', messageTime: 9,
    });
    screen = 'flying';
  } else if (name === 'landing') {
    state = newSortie(0);
    Object.assign(state, {
      x: 150, z: 640, alt: 76, heading: -0.16, pitch: -0.07, roll: -0.14,
      speed: 49, throttle: 0.3, onGround: false, airborneOnce: true,
      fuel: 34, time: 138, ringIndex: 6, ringsHit: 6,
      message: 'All rings done — land on the lit runway', messageTime: 9,
    });
    screen = 'flying';
  } else if (name === 'win') {
    state = newSortie(0);
    Object.assign(state, {
      x: 0, z: -160, alt: 11, heading: 0, speed: 0, throttle: 0,
      fuel: 31, hull: 100, time: 142, ringIndex: 6, ringsHit: 6,
      phase: 'landed', landingGrade: 'GREASED IT', score: 7456,
      endReason: 'The night mail is home, lanterns still lit.', message: '', messageTime: 0,
    });
    screen = 'ended';
  } else if (name === 'title') {
    state = newSortie(0);
    screen = 'title';
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) poseShot(shot);

const input = makeInput(canvas);
window.addEventListener('keydown', startAudio);
canvas.addEventListener('click', startAudio);

function handlePressed() {
  for (const code of input.drainPressed()) {
    if (screen === 'title') {
      if (code === 'Digit1') selected = 0;
      else if (code === 'Digit2') selected = 1;
      else if (code === 'Digit3') selected = 2;
      else if (code === 'Enter' || code === 'Space') startSortie(selected);
      else if (code.startsWith('click:')) {
        const y = Number(code.split(',')[1]) * VIEW.height;
        const row = Math.floor((y - 322) / 86);
        if (row >= 0 && row < 3) { if (row === selected) startSortie(row); else selected = row; }
        else startSortie(selected);
      }
    } else if (screen === 'flying') {
      if (code === 'KeyP' || code === 'Escape') screen = 'paused';
      else if (code === 'KeyM') { state = newSortie(selected); screen = 'title'; }
      else if (code === 'KeyR') startSortie(selected);
    } else if (screen === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') screen = 'flying';
      else if (code === 'KeyM') { state = newSortie(selected); screen = 'title'; }
    } else if (screen === 'ended') {
      if (code === 'Enter' || code === 'Space' || code.startsWith('click:')) startSortie(selected);
      else if (code === 'KeyM') { state = newSortie(selected); screen = 'title'; }
      else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        selected = Number(code.slice(-1)) - 1;
        state = newSortie(selected);
        screen = 'title';
      }
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  handlePressed();

  if (screen === 'flying' && !shot) {
    // Sub-step so fast flight never tunnels through a ring or the ground.
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      for (const event of stepFlight(state, input.flight(), dt / steps)) playEvent(event);
    }
    if (state.phase !== 'flying') screen = 'ended';
    updateAudio(state);
  }

  drawScene(ctx, state, clock);
  if (screen === 'title') drawTitle(ctx, selected, clock);
  else {
    drawHud(ctx, state);
    if (screen === 'paused') drawPaused(ctx);
    if (screen === 'ended') drawEnd(ctx, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for playtesting: drive real keys, read the real state.
window.__lanternSkies = {
  get state() { return state; },
  get screen() { return screen; },
  start: startSortie,
};
