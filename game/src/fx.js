// fx.js — particles, survey shockwaves, floating score text, screen shake.
// Everything lives in world coordinates; render.js draws what fx keeps.

export function makeFx() {
  return { particles: [], rings: [], floaters: [], shake: 0, shakeX: 0, shakeY: 0 };
}

export function spawnThrust(fx, ship, dt) {
  if (ship.thrusting <= 0) return;
  const n = Math.round(ship.thrusting * (ship.boosting ? 5 : 3));
  const back = ship.angle + Math.PI;
  for (let i = 0; i < n; i++) {
    const spread = (Math.random() - 0.5) * 0.5;
    const speed = 130 + Math.random() * 160;
    fx.particles.push({
      x: ship.x + Math.cos(back) * 16, y: ship.y + Math.sin(back) * 16,
      vx: Math.cos(back + spread) * speed + ship.vx * 0.25,
      vy: Math.sin(back + spread) * speed + ship.vy * 0.25,
      life: 0, max: 0.35 + Math.random() * 0.4,
      size: ship.boosting ? 3.4 : 2.4,
      color: ship.boosting ? '#7dd3fc' : '#ffb347',
    });
  }
  if (fx.particles.length > 420) fx.particles.splice(0, fx.particles.length - 420);
}

export function burst(fx, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.25 + Math.random() * 0.75) * speed;
    fx.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0, max: 0.6 + Math.random() * 1.1,
      size: 1.8 + Math.random() * 2.6, color,
    });
  }
}

export function surveyRing(fx, x, y, color) {
  fx.rings.push({ x, y, r: 10, life: 0, max: 0.9, color, width: 5 });
  fx.rings.push({ x, y, r: 4, life: -0.14, max: 0.9, color: '#ffffff', width: 2.5 });
}

export function floater(fx, x, y, text, color) {
  fx.floaters.push({ x, y, text, color, life: 0, max: 1.8 });
}

export function kick(fx, amount) {
  fx.shake = Math.min(16, fx.shake + amount);
}

export function stepFx(fx, dt) {
  for (const p of fx.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.pow(0.35, dt); p.vy *= Math.pow(0.35, dt);
  }
  fx.particles = fx.particles.filter(p => p.life < p.max);
  for (const r of fx.rings) {
    r.life += dt;
    if (r.life > 0) r.r += 340 * dt;
  }
  fx.rings = fx.rings.filter(r => r.life < r.max);
  for (const f of fx.floaters) { f.life += dt; f.y -= 42 * dt; }
  fx.floaters = fx.floaters.filter(f => f.life < f.max);
  fx.shake *= Math.pow(0.0015, dt);
  if (fx.shake < 0.05) fx.shake = 0;
  fx.shakeX = (Math.random() - 0.5) * 2 * fx.shake;
  fx.shakeY = (Math.random() - 0.5) * 2 * fx.shake;
}
