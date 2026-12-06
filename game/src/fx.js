// fx.js — particles, floaters, pings and screen shake.
// One job: make discoveries land.
export function makeFx() {
  return { particles: [], floaters: [], pings: [], waves: [], shake: 0, shakeX: 0, shakeY: 0 };
}
// A survey-complete shockwave: a thick ring that races outward and thins
// as it fades, so a finished survey is felt across the whole frame.
export function shockwave(fx, x, y, rgb = '242,193,78') {
  fx.waves.push({ x, y, r: 24, life: 0.9, maxLife: 0.9, rgb });
  fx.waves.push({ x, y, r: 10, life: 1.15, maxLife: 1.15, rgb: '79,227,193' });
}
export function burst(fx, x, y, count, rgb, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    fx.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.5 + Math.random() * 0.7), maxLife: life,
      rgb, size: size * (0.5 + Math.random()),
    });
  }
}
export function surveyMote(fx, site, ship) {
  // Data motes spiral from the planet into the ship while surveying.
  const a = Math.random() * Math.PI * 2;
  const r = site.radius * (0.6 + Math.random() * 0.5);
  fx.particles.push({
    x: site.x + Math.cos(a) * r, y: site.y + Math.sin(a) * r,
    vx: (ship.x - site.x) * 0.9 + Math.cos(a + 1.6) * 40,
    vy: (ship.y - site.y) * 0.9 + Math.sin(a + 1.6) * 40,
    life: 0.55, maxLife: 0.55, rgb: '79,227,193', size: 2.2, homing: true,
  });
}
export function thrustSpark(fx, ship) {
  const back = ship.angle + Math.PI;
  fx.particles.push({
    x: ship.x + Math.cos(back) * 18, y: ship.y + Math.sin(back) * 18,
    vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
    vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
    life: 0.35, maxLife: 0.35, rgb: '255,190,90', size: 2,
  });
}
export function floater(fx, x, y, text, color) {
  fx.floaters.push({ x, y, text, color, life: 1.6 });
}
export function ping(fx, x, y, rgb = '79,227,193') {
  fx.pings.push({ x, y, r: 10, life: 1.4, rgb });
}
export function addShake(fx, amount) { fx.shake = Math.min(14, fx.shake + amount); }
export function updateFx(fx, dt) {
  for (const p of fx.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.pow(0.5, dt); p.vy *= Math.pow(0.5, dt);
    p.life -= dt;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const f of fx.floaters) { f.y -= dt * 34; f.life -= dt; }
  fx.floaters = fx.floaters.filter((f) => f.life > 0);
  for (const p of fx.pings) { p.r += dt * 190; p.life -= dt; }
  fx.pings = fx.pings.filter((p) => p.life > 0);
  for (const w of fx.waves || []) { w.r += dt * 420; w.life -= dt; }
  fx.waves = (fx.waves || []).filter((w) => w.life > 0);
  fx.shake *= Math.pow(0.02, dt);
  fx.shakeX = (Math.random() - 0.5) * fx.shake;
  fx.shakeY = (Math.random() - 0.5) * fx.shake;
}
export function drawFx(ctx, fx) {
  for (const w of fx.waves || []) {
    const k = Math.max(0, w.life / w.maxLife);
    ctx.strokeStyle = `rgba(${w.rgb},${0.75 * k})`;
    ctx.lineWidth = 1 + 7 * k;
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const p of fx.pings) {
    ctx.strokeStyle = `rgba(${p.rgb},${Math.max(0, p.life / 1.4 * 0.8)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const p of fx.particles) {
    ctx.fillStyle = `rgba(${p.rgb},${Math.max(0, p.life / p.maxLife)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center';
  for (const f of fx.floaters) {
    ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = f.color;
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}
