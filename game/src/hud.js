// Instruments lit and huge: altitude, speed and heading read at a glance,
// plus throttle, fuel, hull, score, mission banner and warnings.

import { clamp } from './random.js';

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,34,0.62)';
  ctx.strokeStyle = 'rgba(150,220,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function bigReadout(ctx, x, y, label, value, unit, colour = '#eaf6ff') {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour;
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(value, x, y + 52);
  const w = ctx.measureText(value).width;
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(unit, x + w + 8, y + 52);
  ctx.restore();
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.save();
  ctx.fillStyle = '#cfeaff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 8); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * clamp(frac, 0, 1)), 16, 8); ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, W, H, s) {
  // Heading tape across the top centre.
  const tapeW = Math.min(560, W * 0.46), tapeX = W / 2 - tapeW / 2;
  panel(ctx, tapeX, 16, tapeW, 64);
  const hdgDeg = ((s.headingDeg % 360) + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX + 4, 20, tapeW - 8, 56, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round((hdgDeg + d) / 15) * 15;
    const off = ((deg - hdgDeg + 540) % 360) - 180;
    const x = W / 2 + off * (tapeW / 130);
    const label = ((deg % 360) + 360) % 360;
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[label];
    ctx.fillStyle = cardinal ? '#ffd166' : '#cfeaff';
    ctx.font = cardinal ? '800 30px system-ui, sans-serif' : '700 20px system-ui, sans-serif';
    if (cardinal) ctx.fillText(cardinal, x, 58);
    else if (label % 30 === 0) ctx.fillText(String(label / 10).padStart(2, '0'), x, 58);
    ctx.fillRect(x - 1.5, 62, 3, 10);
  }
  ctx.restore();
  ctx.fillStyle = '#ff5a2a';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 11, 84); ctx.lineTo(W / 2 + 11, 84); ctx.lineTo(W / 2, 98);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(hdgDeg)).padStart(3, '0')}°`, W / 2, 126);

  // Left stack: speed over altitude, the two numbers that keep you alive.
  panel(ctx, 18, 16, 252, 212);
  bigReadout(ctx, 38, 52, 'SPEED', String(Math.round(s.speedKt)), 'KT', s.stalling ? '#ff6b5e' : '#eaf6ff');
  bigReadout(ctx, 38, 150, 'ALTITUDE', String(Math.round(s.altFt)), 'FT');

  // Right stack: score, combo, clock.
  panel(ctx, W - 270, 16, 252, 212);
  bigReadout(ctx, W - 250, 52, 'SCORE', String(s.score), 'PTS', '#ffd166');
  ctx.save();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TIME', W - 250, 150);
  ctx.fillStyle = s.timeLeft < 20 ? '#ff6b5e' : '#eaf6ff';
  ctx.font = '800 52px system-ui, sans-serif';
  const mm = Math.floor(Math.max(0, s.timeLeft) / 60);
  const ss = String(Math.floor(Math.max(0, s.timeLeft) % 60)).padStart(2, '0');
  ctx.fillText(`${mm}:${ss}`, W - 250, 202);
  if (s.combo > 1) {
    ctx.fillStyle = '#ff9f43';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`COMBO ×${s.combo}`, W - 140, 218);
  }
  ctx.restore();

  // Bottom-left engine and airframe bars.
  panel(ctx, 18, H - 158, 300, 140);
  bar(ctx, 38, H - 118, 260, 'THROTTLE', s.throttle, '#ffb347');
  bar(ctx, 38, H - 78, 260, 'FUEL', s.fuel, s.fuel < 0.22 ? '#ff6b5e' : '#39d0ff');
  bar(ctx, 38, H - 38, 260, 'HULL', s.hull, s.hull < 0.35 ? '#ff6b5e' : '#39ff88');

  // Artificial horizon, bottom-right, rolling with the aircraft.
  const hx = W - 108, hy = H - 92, hr = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-s.roll);
  const pitchOff = clamp(s.pitch, -0.6, 0.6) * hr * 1.1;
  ctx.fillStyle = '#2e7fc2';
  ctx.fillRect(-hr * 1.6, -hr * 1.6 + pitchOff, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(-hr * 1.6, pitchOff, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-hr * 1.6, pitchOff - 2, hr * 3.2, 4);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(150,220,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hx - 40, hy); ctx.lineTo(hx - 12, hy); ctx.lineTo(hx, hy + 10);
  ctx.lineTo(hx + 12, hy); ctx.lineTo(hx + 40, hy);
  ctx.stroke();
  ctx.restore();

  // Mission banner, top-left under the instruments.
  if (s.banner) {
    ctx.save();
    ctx.font = '800 30px system-ui, sans-serif';
    const w = ctx.measureText(s.banner).width + 44;
    panel(ctx, 18, 240, w, 52);
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'left';
    ctx.fillText(s.banner, 40, 276);
    ctx.restore();
  }

  // Warnings blink where the pilot cannot miss them.
  if (s.warning && Math.floor(s.time * 3) % 2 === 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(180,20,10,0.85)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 190, H * 0.3, 380, 64, 14); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.warning, W / 2, H * 0.3 + 46);
    ctx.restore();
  }
}

export function drawTitle(ctx, W, H, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,8,40,0.34)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,110,40,0.85)';
  ctx.shadowBlur = 34;
  ctx.fillText('EMBERWING', W / 2, H * 0.24);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px system-ui, sans-serif';
  ctx.fillText('SUNSET RING RUN', W / 2, H * 0.24 + 56);
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.fillStyle = '#d9ecff';
  const lines = [
    'Thread 8 golden rings, sprint 5 more, then grease the landing.',
    'Arrows / WASD fly · W S throttle · SHIFT boost · SPACE brake',
    'Watch your fuel, mind the stall, keep the hull in one piece.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H * 0.42 + i * 38));
  ctx.fillStyle = '#39ff88';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY', W / 2, H * 0.42 + 150);
  if (best > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(`BEST SCORE ${best}`, W / 2, H * 0.42 + 198);
  }
  ctx.restore();
}

export function drawEndCard(ctx, W, H, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,8,40,0.45)';
  ctx.fillRect(0, 0, W, H);
  const w = 560, h = 380, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.won ? '#39ff88' : '#ff6b5e';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(s.won ? 'SORTIE COMPLETE' : 'SORTIE OVER', W / 2, y + 76);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.fillText(s.grade, W / 2, y + 196);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(`SCORE ${s.score}   ·   RINGS ${s.rings}/${s.ringsTotal}`, W / 2, y + 252);
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.fillStyle = '#cfeaff';
  ctx.fillText(s.verdict, W / 2, y + 296);
  ctx.fillStyle = '#39ff88';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('ENTER — FLY AGAIN', W / 2, y + 344);
  ctx.restore();
}
