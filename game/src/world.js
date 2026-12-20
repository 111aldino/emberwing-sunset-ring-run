// The valley: seeded heightfield terrain, a lake, a lit village and the home
// runway, all rendered as a projected mesh under a sunset sky.

import { fbm, clamp, lerp } from './random.js';

export const RUNWAY = { x: 0, z: -2600, heading: 0, length: 1050, width: 88 };
export const WATER_LEVEL = 14;

export function terrainHeight(x, z, seed) {
  // A broad valley running north-south, ridges rising on both flanks so the
  // course always reads as terrain you must respect, never a flat plane.
  const valley = Math.pow(clamp(Math.abs(x) / 2300, 0, 1), 1.5) * 700;
  const hills = fbm(x * 0.00042 + 7.3, z * 0.00042 - 2.1, seed) * 520;
  const detail = fbm(x * 0.0021, z * 0.0021, seed + 55, 3) * 46;
  let h = 26 + valley + hills + detail;
  // Flatten a generous apron around the runway so a landing is always fair.
  const dx = Math.abs(x - RUNWAY.x), dz = Math.abs(z - RUNWAY.z);
  const apron = clamp(Math.max(dx / 420, dz / 760), 0, 1);
  h = lerp(30, h, Math.pow(apron, 1.5));
  return h;
}

function terrainColour(h, slope, fogT, tint) {
  // Sunset palette: teal meadows, warm rock, pink-lit snow, blue water.
  let r, g, b;
  if (h < WATER_LEVEL + 4) { r = 46; g = 127; b = 194; }
  else if (h < 90) { r = 34; g = 132; b = 88; }
  else if (h < 210) { r = 58; g = 138; b = 74; }
  else if (h < 360) { r = 116; g = 118; b = 66; }
  else if (h < 630) { r = 140; g = 90; b = 58; }
  else { r = 255; g = 233; b = 214; }
  const shade = clamp(1.1 - slope * 0.6, 0.5, 1.14) * tint;
  r *= shade; g *= shade; b *= shade;
  // Warm haze toward the horizon so distance glows instead of going grey.
  r = lerp(r, 255, fogT * 0.62);
  g = lerp(g, 154, fogT * 0.62);
  b = lerp(b, 102, fogT * 0.55);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawSky(ctx, W, H, cam, time) {
  const horizonY = H * 0.52 - cam.pitch * H * 0.55;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  grad.addColorStop(0, '#1d2a6b');
  grad.addColorStop(0.42, '#6d3b96');
  grad.addColorStop(0.74, '#d95d7a');
  grad.addColorStop(1, '#ffb056');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Low sun, offset by heading so turning sweeps it across the canopy.
  const sunX = W * 0.5 - Math.sin(cam.heading) * W * 0.85;
  const sunY = horizonY - H * 0.085;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, H * 0.55);
  glow.addColorStop(0, 'rgba(255,226,150,0.95)');
  glow.addColorStop(0.18, 'rgba(255,170,90,0.55)');
  glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.beginPath();
  ctx.arc(sunX, sunY, H * 0.062, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a8';
  ctx.fill();
  // Layered dusk clouds drifting slowly, tinted by height.
  for (let i = 0; i < 20; i++) {
    const seedX = ((i * 733) % 1600) / 1600;
    const cx = ((seedX * W * 1.7 - cam.heading * W * 0.35 + time * (3 + i % 5)) % (W * 1.7)) - W * 0.35;
    const cy = H * (0.05 + ((i * 389) % 100) / 100 * 0.26) + cam.pitch * H * 0.3;
    const cw = W * (0.08 + ((i * 197) % 100) / 100 * 0.15);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,183,140,0.34)' : 'rgba(88,52,130,0.32)';
    for (let p = 0; p < 4; p++) {
      ctx.beginPath();
      ctx.ellipse(cx + (p - 1.5) * cw * 0.24, cy + Math.sin(i + p) * 5, cw * (0.34 - Math.abs(p - 1.5) * 0.06), cw * 0.085, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return horizonY;
}

// Project a world point into chase-camera space. Returns null behind camera.
export function makeProjector(W, H, cam) {
  const f = H * 0.92;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
  const sinR = Math.sin(cam.roll), cosR = Math.cos(cam.roll);
  return function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    // World -> heading frame (forward is -z rotated by heading).
    const fx = dx * cosH - dz * sinH;
    const fz = -dx * sinH - dz * cosH;
    // Pitch the frame.
    const py = dy * cosP - fz * sinP;
    const pz = dy * sinP + fz * cosP;
    if (pz < 6) return null;
    let sx = (fx / pz) * f;
    let sy = -(py / pz) * f;
    // Roll the whole picture around the centre.
    const rx = sx * cosR - sy * sinR;
    const ry = sx * sinR + sy * cosR;
    return { x: W / 2 + rx, y: H * 0.46 + ry, depth: pz, scale: f / pz };
  };
}

export function drawTerrain(ctx, W, H, cam, project, seed) {
  // Distant ground haze under the horizon so the mesh edge never shows sky.
  const haze = ctx.createLinearGradient(0, H * 0.34, 0, H);
  haze.addColorStop(0, '#e8836b');
  haze.addColorStop(0.35, '#7d7a52');
  haze.addColorStop(1, '#2c6e4e');
  ctx.fillStyle = haze;
  ctx.fillRect(0, H * 0.34, W, H * 0.66);
  const COLS = 58, ROWS = 48;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  // Sample a fan of ground points ahead of the camera, near rows dense.
  const grid = [];
  for (let j = 0; j <= ROWS; j++) {
    const dist = 40 + Math.pow(j / ROWS, 1.7) * 5600;
    const halfWidth = 160 + dist * 1.3;
    const row = [];
    for (let i = 0; i <= COLS; i++) {
      const lateral = (i / COLS - 0.5) * 2 * halfWidth;
      const wx = cam.x + (-sinH) * -dist + cosH * lateral;
      const wz = cam.z + (-cosH) * -dist + (-sinH) * lateral;
      // Forward is -z at heading 0, so ahead means decreasing z.
      const ax = cam.x + Math.sin(cam.heading) * dist + Math.cos(cam.heading) * lateral;
      const az = cam.z - Math.cos(cam.heading) * dist + Math.sin(cam.heading) * lateral;
      void wx; void wz;
      const h = terrainHeight(ax, az, seed);
      row.push({ wx: ax, wz: az, h, p: project(ax, Math.max(h, WATER_LEVEL), az), dist });
    }
    grid.push(row);
  }
  for (let j = ROWS - 1; j >= 0; j--) {
    for (let i = 0; i < COLS; i++) {
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const hMid = (a.h + b.h + c.h + d.h) / 4;
      const slope = clamp(Math.abs(c.h - a.h) / 130 + Math.abs(b.h - a.h) / 130, 0, 1.4);
      const fogT = clamp(a.dist / 5600, 0, 1);
      // Patchwork fields and forest tint per quad so the ground has texture.
      const tint = 0.9 + ((Math.sin(a.wx * 0.011) * Math.cos(a.wz * 0.009)) * 0.5 + 0.5) * 0.2;
      ctx.fillStyle = terrainColour(hMid, slope, fogT, tint);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y);
      ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawRunway(ctx, project, time) {
  const { x, z, length, width } = RUNWAY;
  const corners = [
    [x - width / 2, z - length / 2], [x + width / 2, z - length / 2],
    [x + width / 2, z + length / 2], [x - width / 2, z + length / 2],
  ].map(([cx, cz]) => project(cx, 31, cz));
  if (corners.some(p => !p)) return;
  ctx.beginPath();
  corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = '#2c2f3a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.5, corners[0].scale * 1.6);
  ctx.stroke();
  // Centreline dashes marching toward the threshold.
  ctx.fillStyle = '#f5f7ff';
  for (let s = -length / 2 + 40; s < length / 2 - 30; s += 90) {
    const p1 = project(x - 3, 31.5, z + s), p2 = project(x + 3, 31.5, z + s);
    const p3 = project(x + 3, 31.5, z + s + 44), p4 = project(x - 3, 31.5, z + s + 44);
    if (!p1 || !p2 || !p3 || !p4) continue;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath(); ctx.fill();
  }
  // Edge lights, alternating amber so the strip reads from miles out.
  for (let s = -length / 2; s <= length / 2; s += 75) {
    for (const side of [-1, 1]) {
      const p = project(x + side * (width / 2 + 7), 33, z + s);
      if (!p) continue;
      const r = clamp(p.scale * 2.4, 1.2, 7);
      const on = Math.floor(time * 2 + s / 75) % 2 === 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffd166' : '#ff9f43';
      ctx.fill();
    }
  }
  // Threshold chevrons in bright green: land here.
  const t1 = project(x - width / 2 + 4, 32, z + length / 2 - 6);
  const t2 = project(x + width / 2 - 4, 32, z + length / 2 - 6);
  if (t1 && t2) {
    ctx.strokeStyle = '#39ff88';
    ctx.lineWidth = Math.max(2, t1.scale * 3);
    ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.stroke();
  }
}

export function drawRiver(ctx, project, seed) {
  // A bright river winding down the valley floor, catching the sunset.
  ctx.save();
  ctx.lineCap = 'round';
  for (let s = 0; s < 60; s++) {
    const z1 = 1800 - s * 110, z2 = z1 - 110;
    const x1 = Math.sin(z1 * 0.0011) * 620 - 240;
    const x2 = Math.sin(z2 * 0.0011) * 620 - 240;
    const p1 = project(x1, terrainHeight(x1, z1, seed) + 3, z1);
    const p2 = project(x2, terrainHeight(x2, z2, seed) + 3, z2);
    if (!p1 || !p2) continue;
    ctx.strokeStyle = 'rgba(84,172,228,0.72)';
    ctx.lineWidth = clamp(p1.scale * 26, 1.5, 26);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  ctx.restore();
}

export function drawVillageLights(ctx, project, seed, time) {
  // A dusk village in the valley: warm windows that sell the scale of flight.
  for (let i = 0; i < 220; i++) {
    const vx = -700 + ((i * 104729) % 1400);
    const vz = -1900 + ((i * 1299709) % 3200);
    const h = terrainHeight(vx, vz, seed);
    if (h > 260) continue;
    const p = project(vx, h + 7, vz);
    if (!p || p.depth > 4200) continue;
    const twinkle = 0.75 + 0.25 * Math.sin(time * 3 + i * 1.7);
    ctx.fillStyle = `rgba(255,${190 + (i % 40)},90,${0.9 * twinkle})`;
    const s = clamp(p.scale * 3.2, 1, 5);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  }
}
