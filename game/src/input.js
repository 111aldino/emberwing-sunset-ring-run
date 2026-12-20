// Keyboard and mouse flight controls. Arrows or A/D bank, Up/Down pitch,
// W/S work the throttle, Shift boosts, Space brakes, drag steers too.

export class FlightInput {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.drag = null;
    this.onAction = onAction;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'enter') onAction('start');
        if (k === 'p' || k === 'escape') onAction('pause');
        if (k === 'm') onAction('mute');
        if (k === 'r') onAction('restart');
        if (k === 'c') onAction('camera');
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, y: e.clientY };
      onAction('pointer');
    });
    window.addEventListener('pointermove', (e) => {
      if (this.drag) { this.drag.dx = e.clientX - this.drag.x; this.drag.dy = e.clientY - this.drag.y; }
    });
    window.addEventListener('pointerup', () => { this.drag = null; });
  }

  read() {
    const k = this.keys;
    let pitch = 0, roll = 0, throttle = 0;
    if (k.has('arrowup')) pitch += 1;
    if (k.has('arrowdown')) pitch -= 1;
    if (k.has('arrowleft') || k.has('a')) roll -= 1;
    if (k.has('arrowright') || k.has('d')) roll += 1;
    if (k.has('w')) throttle += 1;
    if (k.has('s')) throttle -= 1;
    if (this.drag) {
      roll += Math.max(-1, Math.min(1, (this.drag.dx || 0) / 160));
      pitch += Math.max(-1, Math.min(1, -(this.drag.dy || 0) / 160));
    }
    return {
      pitch, roll, throttle,
      boost: k.has('shift'),
      brake: k.has(' '),
    };
  }
}
