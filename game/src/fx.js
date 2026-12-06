// fx.js — particles, shockwaves, floating reward text and screen
// shake. Pure presentation: nothing here changes the game state.
export function makeFx() {
  return { parts: [], floats: [], waves: [], pings: [], shake: 0, shakeX: 0, shakeY: 0, motes: [] };
}

export function burst(fx, x, y, count, rgb, speed = 220, life = 1.0, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.95);
    fx.parts.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.5 + Math.random() * 0.8), maxLife: life,
      size: size * (0.5 + Math.random()), rgb,
    });
  }
  if (fx.parts.length > 900) fx.parts.splice(0, fx.parts.length - 900);
}

// A celebration burst: two rings of sparks plus slow golden motes that
// hang in the air — used when a survey lands.
export function celebrate(fx, x, y, rgb = '240,189,74') {
  burst(fx, x, y, 42, rgb, 260, 1.2, 3.4);
  burst(fx, x, y, 26, '255,240,200', 150, 1.6, 2.4);
  shockwave(fx, x, y, rgb);
  for (let i = 0; i < 16; i++) {
    fx.motes.push({
      x: x + (Math.random() - 0.5) * 160, y: y + (Math.random() - 0.5) * 160,
      vx: (Math.random() - 0.5) * 24, vy: -14 - Math.random() * 26,
      life: 1.8 + Math.random() * 1.4, maxLife: 3.2, r: 1.6 + Math.random() * 2.2,
    });
  }
}

export function thrustSpark(fx, ship) {
  const back = ship.angle + Math.PI;
  fx.parts.push({
    x: ship.x + Math.cos(back) * 16, y: ship.y + Math.sin(back) * 16,
    vx: Math.cos(back) * (90 + Math.random() * 70) + ship.vx * 0.4,
    vy: Math.sin(back) * (90 + Math.random() * 70) + ship.vy * 0.4,
    life: 0.32 + Math.random() * 0.2, maxLife: 0.5,
    size: 2 + Math.random() * 2, rgb: ship.thrustLevel > 0.8 ? '255,190,100' : '140,200,255',
  });
}

export function surveyMote(fx, site, ship) {
  const t = Math.random();
  fx.parts.push({
    x: ship.x + (site.x - ship.x) * t + (Math.random() - 0.5) * 30,
    y: ship.y + (site.y - ship.y) * t + (Math.random() - 0.5) * 30,
    vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
    life: 0.5, maxLife: 0.5, size: 2.2, rgb: '79,227,193',
  });
}

export function floater(fx, x, y, text, color = '#ffe9b0', big = false) {
  fx.floats.push({ x, y, text, color, life: big ? 2.4 : 1.6, maxLife: big ? 2.4 : 1.6, big });
  if (fx.floats.length > 12) fx.floats.shift();
}

export function ping(fx, x, y, rgb = '79,227,193') {
  fx.pings.push({ x, y, r: 10, life: 1.1, rgb });
}

export function shockwave(fx, x, y, rgb = '240,189,74') {
  fx.waves.push({ x, y, r: 12, life: 0.8, rgb });
}

export function addShake(fx, amount) {
  fx.shake = Math.min(14, fx.shake + amount);
}

export function stepFx(fx, dt) {
  for (const p of fx.parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
    p.life -= dt;
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  for (const m of fx.motes) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.life -= dt;
  }
  fx.motes = fx.motes.filter((m) => m.life > 0);
  for (const f of fx.floats) {
    f.y -= dt * 34;
    f.life -= dt;
  }
  fx.floats = fx.floats.filter((f) => f.life > 0);
  for (const w of fx.waves) {
    w.r += dt * 420;
    w.life -= dt;
  }
  fx.waves = fx.waves.filter((w) => w.life > 0);
  for (const p of fx.pings) {
    p.r += dt * 300;
    p.life -= dt;
  }
  fx.pings = fx.pings.filter((p) => p.life > 0);
  fx.shake = Math.max(0, fx.shake - dt * 26);
  fx.shakeX = (Math.random() - 0.5) * fx.shake;
  fx.shakeY = (Math.random() - 0.5) * fx.shake;
}

export function drawFx(ctx, fx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of fx.parts) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `rgba(${p.rgb},${a * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const m of fx.motes) {
    const a = Math.max(0, m.life / m.maxLife);
    ctx.fillStyle = `rgba(255,233,176,${a * 0.75})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const w of fx.waves) {
    ctx.strokeStyle = `rgba(${w.rgb},${Math.max(0, w.life) * 0.85})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${w.rgb},${Math.max(0, w.life) * 0.35})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of fx.pings) {
    ctx.strokeStyle = `rgba(${p.rgb},${Math.max(0, p.life) * 0.8})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.textAlign = 'center';
  for (const f of fx.floats) {
    const a = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.55)));
    ctx.font = f.big ? '900 22px "Segoe UI", Arial, sans-serif' : '800 15px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(4,6,15,0.65)';
    const w = ctx.measureText(f.text).width + 18;
    ctx.beginPath();
    ctx.roundRect(f.x - w / 2, f.y - 15, w, f.big ? 30 : 23, 7);
    ctx.fill();
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y + (f.big ? 7 : 2));
    ctx.globalAlpha = 1;
  }
}
