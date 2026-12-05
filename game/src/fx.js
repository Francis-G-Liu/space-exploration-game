// fx.js — juice: particles, floating yield text, screen shake and
// scanner echo pings. One job: make every event land.

const MAX_PARTICLES = 420;

export function makeFx() {
  return { particles: [], floaters: [], pings: [], shake: 0, shakeX: 0, shakeY: 0 };
}

function push(fx, p) {
  if (fx.particles.length >= MAX_PARTICLES) fx.particles.splice(0, fx.particles.length - MAX_PARTICLES + 1);
  fx.particles.push(p);
}

// A burst of sparks flying outward from a point.
export function burst(fx, x, y, count, color, speed = 160, life = 0.7, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    push(fx, {
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.5 + Math.random() * 0.8), age: 0,
      size: size * (0.5 + Math.random()), color, drag: 2.2, gravity: 0,
    });
  }
}

// Motes that spiral inward toward a survey in progress.
export function surveyMote(fx, site, ship) {
  const a = Math.random() * Math.PI * 2;
  const d = 120 + Math.random() * 90;
  push(fx, {
    x: site.x + Math.cos(a) * d, y: site.y + Math.sin(a) * d,
    vx: -Math.cos(a) * 60, vy: -Math.sin(a) * 60,
    life: 0.9, age: 0, size: 2.4, color: '79,227,193', drag: 0.4, gravity: 0,
    homeX: ship.x, homeY: ship.y,
  });
}

// Exhaust sparks trailing the engine while thrusting.
export function thrustSpark(fx, ship) {
  const back = ship.angle + Math.PI + (Math.random() - 0.5) * 0.5;
  const v = 90 + Math.random() * 120;
  push(fx, {
    x: ship.x + Math.cos(ship.angle) * -16, y: ship.y + Math.sin(ship.angle) * -16,
    vx: Math.cos(back) * v + ship.vx * 0.4, vy: Math.sin(back) * v + ship.vy * 0.4,
    life: 0.45, age: 0, size: 2.2, color: '255,190,90', drag: 1.6, gravity: 0,
  });
}

// A rising "+18 FUEL" style label at a world point.
export function floater(fx, x, y, text, color = '#f2c14e') {
  fx.floaters.push({ x, y, text, color, age: 0, life: 1.5 });
}

// A scanner echo: a ring that blooms where a new contact was found.
export function ping(fx, x, y, color = '79,227,193') {
  fx.pings.push({ x, y, color, age: 0, life: 1.6 });
}

export function addShake(fx, amount) {
  fx.shake = Math.min(14, fx.shake + amount);
}

export function updateFx(fx, dt) {
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.age += dt;
    if (p.age >= p.life) { fx.particles.splice(i, 1); continue; }
    if (p.homeX !== undefined) {
      // Survey motes curve toward the ship as they age.
      p.vx += (p.homeX - p.x) * dt * 3.2;
      p.vy += (p.homeY - p.y) * dt * 3.2;
    }
    const dragK = Math.pow(0.5, dt * p.drag);
    p.vx *= dragK; p.vy *= dragK;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = fx.floaters.length - 1; i >= 0; i--) {
    const f = fx.floaters[i];
    f.age += dt; f.y -= dt * 34;
    if (f.age >= f.life) fx.floaters.splice(i, 1);
  }
  for (let i = fx.pings.length - 1; i >= 0; i--) {
    fx.pings[i].age += dt;
    if (fx.pings[i].age >= fx.pings[i].life) fx.pings.splice(i, 1);
  }
  fx.shake = Math.max(0, fx.shake - dt * 26);
  fx.shakeX = (Math.random() - 0.5) * 2 * fx.shake;
  fx.shakeY = (Math.random() - 0.5) * 2 * fx.shake;
}

// Drawn in world space (camera transform already applied).
export function drawFx(ctx, fx) {
  for (const p of fx.particles) {
    const t = 1 - p.age / p.life;
    ctx.fillStyle = `rgba(${p.color},${(0.85 * t).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * t), 0, Math.PI * 2); ctx.fill();
  }
  for (const pingMark of fx.pings) {
    const t = pingMark.age / pingMark.life;
    const r = 14 + t * 90;
    ctx.strokeStyle = `rgba(${pingMark.color},${(0.8 * (1 - t)).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(pingMark.x, pingMark.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(${pingMark.color},${(0.45 * (1 - t)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(pingMark.x, pingMark.y, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.font = '800 17px "Segoe UI", Arial, sans-serif';
  for (const f of fx.floaters) {
    const t = f.age / f.life;
    ctx.globalAlpha = Math.max(0, 1 - t * t);
    ctx.fillStyle = 'rgba(4,6,15,0.55)';
    const w = ctx.measureText(f.text).width + 16;
    ctx.beginPath(); ctx.roundRect(f.x - w / 2, f.y - 20, w, 26, 7); ctx.fill();
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
