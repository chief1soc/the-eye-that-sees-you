import { FRAGMENT, VERTEX } from './shader.js?v=2';
import { Tracker } from './tracker.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c'), message = $('m');
const gl = canvas.getContext('webgl', { antialias: true });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  turn: -0.72, spin: 0, clock: 0,             // the kaleidoscope
  glass: still ? 1 : 0, glassGoal: still ? 1 : 0,
  eye: 0, eyeGoal: 0, blink: 0, untilBlink: 0, pupil: 1,
  lookX: 0, lookY: 0,                         // where the eye is looking right now
  mouseX: 0, mouseY: 0, mouseAt: -1e9,
  running: !still, drag: null,
};

/* ---------- drawing ---------- */

function setUp() {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);

  // One triangle big enough to cover the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const name of ['R', 'T', 'W', 'G', 'E', 'B', 'D', 'L', 'A']) u[name] = gl.getUniformLocation(program, name);
  gl.uniform1i(u.A, 0);
  return u;
}

function loadMap(src) {
  return new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      done();
    };
    image.onerror = fail;
    image.src = src;
  });
}

function draw(u) {
  const size = Math.min(1400, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)));
  if (canvas.width !== size) canvas.width = canvas.height = size;
  gl.viewport(0, 0, size, size);
  gl.uniform2f(u.R, size, size);
  gl.uniform1f(u.T, state.turn);
  gl.uniform1f(u.W, state.clock);
  gl.uniform2f(u.L, state.lookX, state.lookY);
  gl.uniform1f(u.D, state.pupil);
  gl.uniform1f(u.G, state.glass * 1.05);
  gl.uniform1f(u.E, state.eye);
  const open = state.blink > 0 ? Math.abs(1 - 2 * Math.min(1, state.blink / 1.4)) : 1;
  gl.uniform1f(u.B, Math.max(0.03, open) * (0.4 + 0.6 * state.eye));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---------- moving ---------- */

const toward = (a, b, step) => (Math.abs(a - b) <= step ? b : a + Math.sign(b - a) * step);

function step(dt, now) {
  state.glass = toward(state.glass, state.glassGoal, dt * 0.45);
  state.eye = toward(state.eye, state.eyeGoal, dt * 0.6);
  if (state.running) state.clock += dt;

  // With the camera on, the eye follows movement. Without it, it follows the mouse,
  // and when the mouse stops, it slowly turns and looks straight out at you.
  const idle = (now - state.mouseAt) / 1000;
  const following = camera || idle < 1.4;
  const goalX = camera ? tracker.x : following ? state.mouseX : 0;
  const goalY = camera ? tracker.y : following ? state.mouseY : 0;
  const ease = 1 - Math.exp(-dt * (camera ? 4.5 : following ? 7 : 2.2));
  state.lookX += (goalX - state.lookX) * ease;
  state.lookY += (goalY - state.lookY) * ease;
  state.pupil += ((idle > 3 ? 1.28 : 0.92) - state.pupil) * (1 - Math.exp(-dt * 0.7));

  if (!state.drag) {
    if (state.running && state.glass > 0.5) state.turn += dt * 0.07;
    state.turn += state.spin * dt;
    state.spin *= Math.exp(-2.5 * dt);
  }

  if (state.eyeGoal && !still) {
    state.untilBlink += dt;
    if (state.untilBlink > 6) { state.untilBlink = 0; state.blink = 0.001; }
  }
  if (state.blink > 0) {
    state.blink += dt;
    if (state.blink > 1.4) state.blink = 0;
  }
}

/* ---------- the camera, only if you ask for it ---------- */

const tracker = new Tracker();
let camera = null, video = null;

function cameraOff() {
  if (camera) camera.getTracks().forEach((track) => track.stop());
  camera = video = null;
  tracker.reset();
  $('v').setAttribute('aria-pressed', false);
  $('v').textContent = 'Let it see me';
  message.textContent = 'The camera is off.';
}

async function cameraOn() {
  message.textContent = 'Your browser will ask first.';
  try {
    camera = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' } });
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = camera;
    await video.play();
    $('v').setAttribute('aria-pressed', true);
    $('v').textContent = 'Turn the camera off';
    message.textContent = 'The camera is on. It only looks for movement. Nothing is saved or sent.';
    if (!state.eyeGoal) showEye(true);
  } catch (error) {
    cameraOff();
    message.textContent = error.name === 'NotFoundError'
      ? 'No camera found on this device.'
      : 'The camera isn’t available. The eye still follows your mouse.';
  }
}

setInterval(() => { if (video && video.readyState >= 2) tracker.update(video); }, 70);
addEventListener('pagehide', () => camera && cameraOff());

/* ---------- buttons, dragging and keys ---------- */

function showGlass(on) {
  state.glassGoal = on ? 1 : 0;
  $('g').setAttribute('aria-pressed', on);
}
function showEye(on) {
  state.eyeGoal = on ? 1 : 0;
  state.untilBlink = 3;
  $('e').setAttribute('aria-pressed', on);
}
function keepTurning(on) {
  state.running = on;
  $('p').textContent = on ? 'Stop turning' : 'Keep turning';
  $('p').setAttribute('aria-pressed', on);
}

$('g').onclick = () => showGlass(!state.glassGoal);
$('e').onclick = () => showEye(!state.eyeGoal);
$('p').onclick = () => keepTurning(!state.running);
$('v').onclick = () => (camera ? cameraOff() : cameraOn());

const fromMiddle = (e) => {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left - r.width / 2) / (r.width / 2), (e.clientY - r.top - r.height / 2) / (r.height / 2)];
};

addEventListener('pointermove', (e) => {
  const [x, y] = fromMiddle(e), far = Math.max(1, Math.hypot(x, y));
  state.mouseX = x / far;
  state.mouseY = y / far;
  state.mouseAt = performance.now();
});

canvas.onpointerdown = (e) => {
  const [x, y] = fromMiddle(e);
  canvas.setPointerCapture(e.pointerId);
  state.drag = { angle: Math.atan2(y, x), at: performance.now() };
  state.spin = 0;
};
canvas.onpointermove = (e) => {
  if (!state.drag) return;
  const [x, y] = fromMiddle(e), angle = Math.atan2(y, x), at = performance.now();
  let moved = angle - state.drag.angle;
  moved = Math.atan2(Math.sin(moved), Math.cos(moved));
  state.turn += moved * 0.6;
  state.spin = Math.max(-1.2, Math.min(1.2, (moved * 0.6) / Math.max(0.008, (at - state.drag.at) / 1000)));
  state.drag = { angle, at };
};
canvas.onpointerup = canvas.onpointercancel = () => { state.drag = null; };
canvas.onkeydown = (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  state.spin = e.key === 'ArrowLeft' ? -0.4 : 0.4;
};

/* ---------- go ---------- */

showGlass(still);
keepTurning(!still);
if (!gl) {
  message.textContent = 'This browser can’t draw the glass. Try it on a computer or a newer phone.';
} else {
  const uniforms = setUp();
  loadMap('map.jpg').then(() => {
    let last = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      step(dt, now);
      draw(uniforms);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    if (!still) setTimeout(() => showGlass(true), 1600);
    document.documentElement.dataset.ready = '1';
  }, () => { message.textContent = 'The map didn’t load. Refresh to try again.'; });
}
