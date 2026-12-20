// The Emberwing herself: a big, glossy, hand-drawn chase-view aircraft with
// spinning prop blur, lit nav lights, vapour trails and a ground shadow.

import { clamp } from './random.js';

function poly(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawPlaneShadow(ctx, project, plane, groundH) {
  const p = project(plane.x, groundH + 2, plane.z);
  if (!p) return;
  const heightAbove = clamp(plane.y - groundH, 0, 900);
  const s = clamp(p.scale * 26, 4, 130) * (1 - heightAbove / 1600);
  ctx.save();
  ctx.globalAlpha = clamp(0.42 - heightAbove / 2200, 0.05, 0.42);
  ctx.fillStyle = '#14082b';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, s, s * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlane(ctx, W, H, plane, time) {
  // The aircraft owns the lower centre of the frame: huge, readable at a
  // glance, banking and pitching with the controls.
  const cx = W / 2 + plane.roll * W * 0.035;
  const cy = H * 0.66 - plane.pitch * H * 0.05;
  const S = Math.min(W, H) * 0.00142; // wingspan ≈ 57% of frame width
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.92);
  ctx.scale(S, S);

  // Vapour trails streaming off both wingtips when pulling hard.
  const trail = clamp(Math.abs(plane.roll) * 1.4 + plane.boost * 0.7, 0, 1);
  if (trail > 0.08) {
    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(side * 330, 26, side * 380, 300);
      grad.addColorStop(0, `rgba(255,255,255,${0.5 * trail})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * 322, 18);
      ctx.lineTo(side * 344, 30);
      ctx.lineTo(side * 420, 320);
      ctx.lineTo(side * 330, 320);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Main wing: swept, ember-red with cream tips and dark walkway stripes.
  const wingGrad = ctx.createLinearGradient(-340, 0, 340, 0);
  wingGrad.addColorStop(0, '#c92a1e');
  wingGrad.addColorStop(0.5, '#ff5a2a');
  wingGrad.addColorStop(1, '#c92a1e');
  poly(ctx, [[-338, 34], [-120, -6], [120, -6], [338, 34], [330, 58], [110, 34], [-110, 34], [-330, 58]], wingGrad);
  poly(ctx, [[-338, 34], [-268, 22], [-262, 48], [-330, 58]], '#fff1d6');
  poly(ctx, [[338, 34], [268, 22], [262, 48], [330, 58]], '#fff1d6');
  ctx.fillStyle = 'rgba(40,16,24,0.55)';
  ctx.fillRect(-150, 6, 58, 26);
  ctx.fillRect(92, 6, 58, 26);
  // Ailerons deflect against the roll so the controls visibly answer.
  const ail = plane.roll * 16;
  poly(ctx, [[-322, 52], [-210, 40], [-210, 52 + ail], [-322, 66 + ail]], '#a81f16');
  poly(ctx, [[322, 52], [210, 40], [210, 52 - ail], [322, 66 - ail]], '#a81f16');

  // Tailplane and tall fin with the ember sunburst.
  poly(ctx, [[-128, 118], [-40, 102], [40, 102], [128, 118], [122, 134], [-122, 134]], '#d63a1f');
  const finGrad = ctx.createLinearGradient(0, 30, 0, 130);
  finGrad.addColorStop(0, '#ffb347');
  finGrad.addColorStop(1, '#e63b1e');
  poly(ctx, [[-13, 128], [-9, 34], [6, 18], [15, 44], [13, 128]], finGrad);
  ctx.beginPath();
  ctx.arc(1, 78, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3d0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1, 78, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#ff8c2e';
  ctx.fill();

  // Fuselage: glossy tapered body, cream belly stripe, rivet line.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, '#b81f14');
  bodyGrad.addColorStop(0.38, '#ff6a33');
  bodyGrad.addColorStop(0.55, '#ffb37a');
  bodyGrad.addColorStop(0.72, '#ff5a2a');
  bodyGrad.addColorStop(1, '#a81a10');
  ctx.beginPath();
  ctx.moveTo(0, -168);
  ctx.bezierCurveTo(40, -150, 48, -70, 44, 6);
  ctx.bezierCurveTo(40, 80, 24, 128, 0, 140);
  ctx.bezierCurveTo(-24, 128, -40, 80, -44, 6);
  ctx.bezierCurveTo(-48, -70, -40, -150, 0, -168);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,10,6,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,241,214,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, 96, 30, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a130c';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EW-7', 0, 104);

  // Canopy: deep blue glass with a sunset streak and a pilot silhouette.
  const glass = ctx.createLinearGradient(-30, -128, 30, -40);
  glass.addColorStop(0, '#bfe9ff');
  glass.addColorStop(0.45, '#2e7fc2');
  glass.addColorStop(1, '#123a6e');
  ctx.beginPath();
  ctx.moveTo(0, -134);
  ctx.bezierCurveTo(30, -124, 34, -78, 26, -38);
  ctx.bezierCurveTo(16, -22, -16, -22, -26, -38);
  ctx.bezierCurveTo(-34, -78, -30, -124, 0, -134);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,60,0.8)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(18,24,48,0.85)';
  ctx.beginPath();
  ctx.arc(0, -66, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-13, -58, 26, 22);
  ctx.fillStyle = 'rgba(255,214,150,0.75)';
  ctx.beginPath();
  ctx.ellipse(-13, -102, 7, 26, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Propeller blur disc and spinner at the nose.
  const propR = 96;
  const disc = ctx.createRadialGradient(0, -158, 6, 0, -158, propR);
  disc.addColorStop(0, 'rgba(30,24,34,0.05)');
  disc.addColorStop(0.8, 'rgba(30,24,34,0.20)');
  disc.addColorStop(1, 'rgba(255,240,210,0.4)');
  ctx.beginPath();
  ctx.ellipse(0, -158, propR, propR * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let b = 0; b < 3; b++) {
    const a = time * 46 + b * (Math.PI * 2 / 3);
    ctx.save();
    ctx.translate(0, -158);
    ctx.rotate(Math.cos(a) * 0.12);
    ctx.fillStyle = 'rgba(24,20,28,0.5)';
    ctx.fillRect(-5, -propR * 0.32, 10, propR * 0.64);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, -160, 15, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();

  // Exhaust glow grows with throttle; boost throws a blue-orange flame.
  const flame = 14 + plane.throttle * 30 + plane.boost * 90;
  const flameGrad = ctx.createLinearGradient(0, 132, 0, 132 + flame);
  flameGrad.addColorStop(0, plane.boost > 0.1 ? 'rgba(140,210,255,0.95)' : 'rgba(255,190,90,0.9)');
  flameGrad.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(-11, 134);
  ctx.lineTo(11, 134);
  ctx.lineTo(0, 134 + flame + Math.sin(time * 40) * 6);
  ctx.closePath();
  ctx.fill();

  // Nav lights: port red, starboard green, white tail strobe.
  const blink = Math.floor(time * 1.6) % 2 === 0;
  const light = (x, y, colour, r) => {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r * 3.2);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
  };
  light(-336, 44, 'rgba(255,50,50,0.95)', 9);
  light(336, 44, 'rgba(60,255,130,0.95)', 9);
  if (blink) light(0, 138, 'rgba(255,255,255,0.95)', 8);

  ctx.restore();
}
