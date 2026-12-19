// Procedural sound: engine hum tied to throttle, wind with airspeed, a chime
// for each ring, a thud for hard arrivals. No audio files, starts on the
// first key press or click so the browser allows it.

let ctx = null, engineOsc = null, engineGain = null, windGain = null;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  const noise = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noise.buffer = buffer; noise.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  noise.connect(windFilter).connect(windGain).connect(ctx.destination);
  noise.start();
}

export function updateAudio(state) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + state.throttle * 88 + state.speed * 0.22, t, 0.08);
  engineGain.gain.setTargetAtTime(state.phase === 'flying' ? 0.012 + state.throttle * 0.05 : 0, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.05, state.speed / 2600), t, 0.15);
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  const t0 = ctx.currentTime + when;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur);
}

export function playEvent(event) {
  if (!ctx) return;
  if (event === 'ring') { tone(880, 0.35); tone(1318, 0.5, 'sine', 0.1, 0.09); }
  else if (event === 'takeoff') { tone(523, 0.3); tone(784, 0.45, 'sine', 0.1, 0.12); }
  else if (event === 'landed') { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, i * 0.14)); }
  else if (event === 'crash') { tone(70, 0.9, 'sawtooth', 0.22); tone(48, 1.2, 'square', 0.16, 0.05); }
  else if (event.includes('landing') || event.includes('touchdown')) tone(130, 0.35, 'triangle', 0.16);
}
