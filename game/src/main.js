// Emberwing — Sunset Ring Run. A complete arcade flight game: chase view
// over a seeded valley, golden ring missions, fuel and hull management,
// stall discipline and a judged runway landing to finish the sortie.

import { clamp, lerp, wrapAngle } from './random.js';
import { terrainHeight, drawSky, drawTerrain, drawRunway, drawVillageLights, drawRiver, makeProjector, RUNWAY } from './world.js';
import { drawPlane, drawPlaneShadow } from './plane.js';
import { drawHud, drawTitle, drawEndCard } from './hud.js';
import { buildCourse, PHASES, gradeFor, verdictFor } from './missions.js';
import { FlightInput } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 7);
const SHOT = params.get('shot');

let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const audio = new FlightAudio();
const state = {
  mode: 'title', // title | flying | paused | ended
  time: 0,
  best: Number(localStorage.getItem('emberwing-best') || 0),
};

function freshPlane() {
  return {
    x: 0, y: 620, z: 1500,
    heading: 0, pitch: 0.02, roll: 0,
    speed: 118, throttle: 0.62, boost: 0,
    fuel: 1, hull: 1, stalling: false, grounded: false,
  };
}

let plane = freshPlane();
let rings = buildCourse(SEED);
let phase = 0, ringIndex = 0, score = 0, combo = 0, ringsTaken = 0;
let timeLeft = PHASES[0].time, bannerUntil = 0, bannerText = '';
let warning = '', warnCooldown = 0, shake = 0, flash = null;
let particles = [], endInfo = null, camMode = 0;

function banner(text, seconds = 4) {
  bannerText = text;
  bannerUntil = state.time + seconds;
  statusEl.textContent = text;
}

function resetSortie() {
  plane = freshPlane();
  rings = buildCourse(SEED);
  phase = 0; ringIndex = 0; score = 0; combo = 0; ringsTaken = 0;
  timeLeft = PHASES[0].time;
  particles = []; endInfo = null; shake = 0; flash = null;
  banner(PHASES[0].name, 5);
}

function endSortie(won, reason) {
  const grade = gradeFor(score, won);
  endInfo = {
    won, grade, score, rings: ringsTaken, ringsTotal: rings.length,
    verdict: verdictFor(grade, won, reason),
  };
  state.mode = 'ended';
  if (score > state.best) {
    state.best = score;
    localStorage.setItem('emberwing-best', String(score));
  }
  if (won) audio.fanfare(); else audio.thud();
  statusEl.textContent = `${won ? 'Sortie complete' : 'Sortie over'}. Grade ${grade}, score ${score}.`;
}

const input = new FlightInput(canvas, (action) => {
  if (action === 'start' || action === 'pointer') {
    audio.start();
    if (state.mode === 'title' || state.mode === 'ended') {
      resetSortie();
      state.mode = 'flying';
    }
  }
  if (action === 'pause' && (state.mode === 'flying' || state.mode === 'paused')) {
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
  }
  if (action === 'mute') banner(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.6);
  if (action === 'restart' && state.mode !== 'title') { resetSortie(); state.mode = 'flying'; }
  if (action === 'camera') camMode = (camMode + 1) % 2;
});

function burst(x, y, z, colour, count = 42) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 130;
    particles.push({
      x, y, z,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v + 40, vz: (Math.random() - 0.5) * v,
      life: 0.9 + Math.random() * 0.7, colour,
    });
  }
}

function currentRing() {
  return phase < 2 ? rings[ringIndex] : null;
}

function advancePhase() {
  phase += 1;
  if (phase >= 3) return;
  timeLeft = PHASES[phase].time;
  banner(PHASES[phase].name, 5);
  audio.ring(8);
}

function update(dt) {
  state.time += dt;
  if (state.mode !== 'flying') return;
  const ctl = input.read();
  const p = plane;

  // Throttle, boost and brake: energy management is the game.
  p.throttle = clamp(p.throttle + ctl.throttle * dt * 0.55, 0, 1);
  const wantBoost = ctl.boost && p.fuel > 0.02 ? 1 : 0;
  p.boost = lerp(p.boost, wantBoost, dt * 3);
  const thrust = p.fuel > 0 ? p.throttle * 46 + p.boost * 60 : 0;
  const drag = 0.0016 * p.speed * p.speed + (ctl.brake ? 26 : 0);
  const gravityAlong = -Math.sin(p.pitch) * 34;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlong) * dt, 26, 268);
  p.fuel = clamp(p.fuel - dt * (0.0016 + p.throttle * 0.0038 + p.boost * 0.012), 0, 1);

  // Controls answer at every speed, but a slow wing stalls and drops its nose.
  const authority = clamp(p.speed / 110, 0.35, 1.15);
  p.stalling = p.speed < 62 && p.pitch > -0.05;
  const targetRoll = ctl.roll * 1.05;
  p.roll = lerp(p.roll, targetRoll, dt * 3.4);
  p.heading += Math.sin(p.roll) * 0.62 * authority * dt;
  const pitchRate = ctl.pitch * 0.55 * authority - (p.stalling ? 0.5 : 0);
  p.pitch = clamp(p.pitch + pitchRate * dt, -0.62, 0.55);
  if (!ctl.pitch && !p.stalling) p.pitch = lerp(p.pitch, 0.015, dt * 0.7);

  const vx = Math.sin(p.heading) * Math.cos(p.pitch) * p.speed;
  const vz = -Math.cos(p.heading) * Math.cos(p.pitch) * p.speed;
  const vy = Math.sin(p.pitch) * p.speed - (p.stalling ? 26 : 0);
  p.x = clamp(p.x + vx * dt, -3400, 3400);
  p.z = clamp(p.z + vz * dt, -5200, 2600);
  p.y += vy * dt;
  p.y = Math.min(p.y, 2400);

  // Terrain bite: scrape, bounce and bleed hull, never an instant mystery death.
  const ground = terrainHeight(p.x, p.z, SEED);
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 26 &&
    Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2 + 40;
  const floor = onRunway ? 31 : ground;
  warning = '';
  if (p.y < floor + 130 && vy < -18) warning = 'PULL UP';
  if (p.stalling) warning = 'STALL';
  if (p.fuel <= 0.001) warning = 'FUEL EMPTY — GLIDE HOME';
  if (warning && warnCooldown <= 0) { audio.warning(); warnCooldown = 1.4; }
  warnCooldown -= dt;

  if (p.y <= floor + 4) {
    if (phase === 2 && onRunway) {
      const sink = -vy, speedKt = p.speed * 1.94;
      const aligned = Math.abs(wrapAngle(p.heading)) < 0.5 || Math.abs(wrapAngle(p.heading - Math.PI)) < 0.5;
      if (sink < 26 && speedKt < 235 && aligned && Math.abs(p.roll) < 0.45) {
        const quality = sink < 9 ? 'GREASED IT' : sink < 17 ? 'FIRM BUT FAIR' : 'HEAVY ARRIVAL';
        const bonus = Math.round(900 - sink * 22 + p.fuel * 420 + p.hull * 380 + timeLeft * 4);
        score += Math.max(240, bonus);
        banner(`${quality} · LANDING BONUS ${Math.max(240, bonus)}`, 6);
        burst(p.x, p.y + 30, p.z, '#39ff88', 70);
        endSortie(true);
        return;
      }
      endSortie(false, 'That arrival bent the Emberwing. Slower, flatter, aligned.');
      return;
    }
    // Off-field touchdown or a terrain strike.
    const hard = vy < -30 || p.speed > 190;
    p.hull -= hard ? 0.34 : 0.13;
    p.y = floor + 26;
    p.pitch = Math.max(p.pitch, 0.12);
    p.speed *= 0.72;
    shake = Math.min(1, shake + 0.7);
    flash = { colour: 'rgba(255,60,30,0.28)', until: state.time + 0.22 };
    audio.thud();
    burst(p.x, p.y, p.z, '#ffb347', 30);
    if (p.hull <= 0) { endSortie(false, 'The hull gave up over the valley.'); return; }
    banner(hard ? 'HARD STRIKE — HULL DAMAGED' : 'SCRAPED THE RIDGE', 2.6);
  }

  // Ring threading: pass near the centre for combo points, clip the rim for fewer.
  const ring = currentRing();
  if (ring) {
    const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < ring.r) {
      ring.taken = true;
      ringsTaken += 1;
      combo += 1;
      const centred = dist < ring.r * 0.42;
      const points = (centred ? 320 : 190) + combo * 25 + Math.round(p.speed);
      score += points;
      flash = { colour: 'rgba(255,209,102,0.20)', until: state.time + 0.18 };
      burst(ring.x, ring.y, ring.z, centred ? '#ffd166' : '#ff9f43', centred ? 64 : 40);
      audio.ring(combo);
      banner(centred ? `DEAD CENTRE +${points}` : `THREADED +${points}`, 2.2);
      ringIndex += 1;
      const phaseDone = phase === 0 ? ringIndex >= 8 : ringIndex >= rings.length;
      if (phaseDone) advancePhase();
    } else if (dist < ring.r * 1.9 && dz > 0 && Math.abs(dx) < ring.r * 2.4 && Math.abs(dy) < ring.r * 2.4 && p.z < ring.z - ring.r) {
      // Flew past it: the ring resets ahead of you, combo lost, time keeps burning.
      combo = 0;
      audio.miss();
      banner('MISSED — RING RESETS AHEAD', 2.4);
      ring.z = p.z - 1500;
      ring.x = clamp(p.x + Math.sin(p.heading) * 300, -1500, 1500);
      ring.y = Math.max(terrainHeight(ring.x, ring.z, SEED) + 200, 380);
    }
  }

  timeLeft -= dt;
  if (timeLeft <= 0) {
    if (phase < 2) { endSortie(false, 'Out of time with rings still glowing.'); return; }
    endSortie(false, 'Dusk fell before the wheels touched.');
    return;
  }

  for (const pt of particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= 60 * dt;
  }
  particles = particles.filter(pt => pt.life > 0);
  shake = Math.max(0, shake - dt * 2.2);
  audio.update(p.throttle, p.speed * 1.94, true);
}

function drawRing(ctx2, project, ring, isNext, time) {
  const c = project(ring.x, ring.y, ring.z);
  if (!c) return;
  const rPx = ring.r * c.scale;
  if (rPx < 3) return;
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx2.save();
  // Glow halo, then the golden torus, then a bright inner rim.
  const glow = ctx2.createRadialGradient(c.x, c.y, rPx * 0.4, c.x, c.y, rPx * 1.5);
  glow.addColorStop(0, 'rgba(255,190,70,0)');
  glow.addColorStop(0.72, isNext ? 'rgba(255,190,70,0.34)' : 'rgba(255,190,70,0.13)');
  glow.addColorStop(1, 'rgba(255,190,70,0)');
  ctx2.fillStyle = glow;
  ctx2.beginPath(); ctx2.arc(c.x, c.y, rPx * 1.5, 0, Math.PI * 2); ctx2.fill();
  ctx2.lineWidth = Math.max(3, rPx * 0.13);
  ctx2.strokeStyle = isNext ? '#ffc93c' : 'rgba(255,180,80,0.55)';
  ctx2.beginPath(); ctx2.arc(c.x, c.y, rPx * pulse, 0, Math.PI * 2); ctx2.stroke();
  ctx2.lineWidth = Math.max(1.5, rPx * 0.045);
  ctx2.strokeStyle = '#fff3d0';
  ctx2.beginPath(); ctx2.arc(c.x, c.y, rPx * 0.9 * pulse, 0, Math.PI * 2); ctx2.stroke();
  // Beacon lights around the rim so it reads as built, not drawn.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.7;
    const bx = c.x + Math.cos(a) * rPx * pulse, by = c.y + Math.sin(a) * rPx * pulse;
    ctx2.fillStyle = i % 2 ? '#fff7dd' : '#ff8c2e';
    ctx2.beginPath(); ctx2.arc(bx, by, Math.max(2, rPx * 0.05), 0, Math.PI * 2); ctx2.fill();
  }
  if (isNext) {
    // Distance tag under the ring.
    const distM = Math.round(c.depth);
    ctx2.font = '800 26px system-ui, sans-serif';
    ctx2.textAlign = 'center';
    ctx2.fillStyle = 'rgba(10,14,34,0.65)';
    const label = `RING ${distM} m`;
    const w = ctx2.measureText(label).width + 28;
    ctx2.beginPath(); ctx2.roundRect(c.x - w / 2, c.y + rPx + 14, w, 40, 10); ctx2.fill();
    ctx2.fillStyle = '#ffd166';
    ctx2.fillText(label, c.x, c.y + rPx + 42);
  }
  ctx2.restore();
}

function drawObjectiveArrow(project) {
  // Edge arrow pointing at the next ring or the runway when it is off-frame.
  const ring = currentRing();
  const target = ring || { x: RUNWAY.x, y: 90, z: RUNWAY.z + 300 };
  const p = project(target.x, target.y, target.z);
  const margin = 90;
  if (p && p.x > margin && p.x < W - margin && p.y > margin && p.y < H - margin) return;
  const dx = target.x - plane.x, dz = target.z - plane.z;
  const bearing = Math.atan2(dx, -dz);
  const rel = wrapAngle(bearing - plane.heading);
  const ax = W / 2 + Math.sin(rel) * (W * 0.36);
  const ay = H * 0.4 - Math.cos(rel) * H * 0.22;
  ctx.save();
  ctx.translate(clamp(ax, 70, W - 70), clamp(ay, 130, H - 190));
  ctx.rotate(rel);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(20, 18); ctx.lineTo(0, 6); ctx.lineTo(-20, 18);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function render() {
  const p = plane;
  const camBack = camMode === 0 ? 0 : 0;
  void camBack;
  const cam = {
    x: p.x - Math.sin(p.heading) * 30,
    y: p.y + 26,
    z: p.z + Math.cos(p.heading) * 30,
    heading: p.heading,
    pitch: p.pitch * 0.72,
    roll: p.roll * 0.55,
  };
  if (shake > 0) {
    cam.x += (Math.random() - 0.5) * shake * 14;
    cam.y += (Math.random() - 0.5) * shake * 14;
  }
  drawSky(ctx, W, H, cam, state.time);
  const project = makeProjector(W, H, cam);
  drawTerrain(ctx, W, H, cam, project, SEED);
  drawRiver(ctx, project, SEED);
  drawRunway(ctx, project, state.time);
  drawVillageLights(ctx, project, SEED, state.time);
  // Only the next three rings show, far first, so the target always pops.
  const visible = rings.filter(r => !r.taken).slice(0, 3);
  for (let i = visible.length - 1; i >= 0; i--) {
    drawRing(ctx, project, visible[i], visible[i] === currentRing(), state.time);
  }
  for (const pt of particles) {
    const pp = project(pt.x, pt.y, pt.z);
    if (!pp) continue;
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, clamp(pp.scale * 5, 1.5, 7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawPlaneShadow(ctx, project, p, terrainHeight(p.x, p.z, SEED));
  drawPlane(ctx, W, H, p, state.time);
  if (flash && state.time < flash.until) {
    ctx.fillStyle = flash.colour;
    ctx.fillRect(0, 0, W, H);
  }
  drawObjectiveArrow(project);
  drawHud(ctx, W, H, {
    headingDeg: p.heading * 180 / Math.PI,
    speedKt: p.speed * 1.94,
    altFt: Math.max(0, (p.y - 30)) * 3.28,
    score, combo, timeLeft,
    throttle: p.throttle, fuel: p.fuel, hull: p.hull,
    roll: p.roll, pitch: p.pitch, stalling: p.stalling,
    banner: state.time < bannerUntil ? bannerText : '',
    warning: state.mode === 'flying' ? warning : '',
    time: state.time,
  });
  if (state.mode === 'title') drawTitle(ctx, W, H, state.best);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(16,8,40,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('P resume · R restart · M sound · C camera', W / 2, H / 2 + 52);
  }
  if (state.mode === 'ended' && endInfo) drawEndCard(ctx, W, H, endInfo);
}

// Deterministic screenshot poses: the real game, framed at its best.
function poseShot(name) {
  resetSortie();
  state.mode = 'flying';
  state.time = 12.4;
  if (name === 'cover' || name === 'play') {
    const ring = rings[0];
    plane.x = ring.x - Math.sin(0.18) * 540;
    plane.z = ring.z + Math.cos(0.18) * 540;
    plane.y = ring.y + 36;
    plane.heading = 0.18;
    plane.pitch = 0.03;
    plane.roll = name === 'cover' ? -0.26 : 0.22;
    plane.speed = 148; plane.throttle = 0.78; plane.boost = name === 'cover' ? 0.6 : 0;
    plane.fuel = 0.82; plane.hull = 0.94;
    score = 1740; combo = 3; timeLeft = 118;
    banner(PHASES[0].name, 99);
  } else if (name === 'sprint') {
    phase = 1; ringIndex = 9; ringsTaken = 9;
    rings.forEach((r, i) => { r.taken = i < 9; });
    const ring = rings[9];
    plane.x = ring.x - Math.sin(-0.12) * 500; plane.z = ring.z + Math.cos(-0.12) * 500; plane.y = ring.y + 60;
    plane.heading = -0.12; plane.pitch = -0.04; plane.roll = 0.3;
    plane.speed = 196; plane.throttle = 0.95; plane.boost = 1;
    plane.fuel = 0.47; plane.hull = 0.81;
    score = 3860; combo = 6; timeLeft = 54;
    banner(PHASES[1].name, 99);
  } else if (name === 'landing') {
    phase = 2; ringIndex = rings.length; ringsTaken = 13;
    rings.forEach(r => { r.taken = true; });
    plane.x = RUNWAY.x + 190; plane.z = RUNWAY.z + 920; plane.y = 165;
    plane.heading = -0.16; plane.pitch = -0.05; plane.roll = -0.14;
    plane.speed = 92; plane.throttle = 0.34; plane.boost = 0;
    plane.fuel = 0.31; plane.hull = 0.88;
    score = 4980; combo = 0; timeLeft = 71;
    banner(PHASES[2].name, 99);
  } else if (name === 'end') {
    phase = 2; ringsTaken = 13;
    rings.forEach(r => { r.taken = true; });
    plane.x = RUNWAY.x; plane.z = RUNWAY.z + 900; plane.y = 300;
    plane.heading = 0; plane.pitch = 0.04; plane.roll = -0.12;
    plane.speed = 104; plane.throttle = 0.4;
    score = 5640; timeLeft = 63;
    endSortie(true);
    banner('', 0);
  }
}

if (SHOT) {
  poseShot(SHOT);
  render();
  document.title = `Emberwing shot ${SHOT} ready`;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.mode === 'title') {
      // Attract mode: the valley scrolls beneath a gentle bank on the title.
      state.time += dt;
      plane.heading = Math.sin(state.time * 0.14) * 0.4;
      plane.roll = Math.cos(state.time * 0.14) * -0.3;
      plane.z -= 62 * dt;
      plane.x = Math.sin(state.time * 0.14) * 500;
      plane.y = 640 + Math.sin(state.time * 0.3) * 40;
      if (plane.z < -2600) plane.z = 1500;
    } else {
      update(dt);
    }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
