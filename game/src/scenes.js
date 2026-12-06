// All canvas art: starfields, sector nebulae, painted planets, site glyphs,
// the ship, and the surface scenes a survey lands in. No image files anywhere.

import { SECTORS } from "./sites.js";

export function makeStars(seed, n, w, h) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const stars = [];
  for (let i = 0; i < n; i++) {
    stars.push({ x: rnd() * w, y: rnd() * h, r: 0.5 + rnd() * 1.7, tw: rnd() * 6.28, warm: rnd() > 0.72 });
  }
  return stars;
}

// Stars tint toward their sector's colour so each region of the chart
// reads as a place even before its nebula registers. `layer` picks the
// far sheet (small, dim) or the near sheet (bright) for parallax depth.
export function drawStarfield(ctx, stars, t, ox = 0, oy = 0, par = 1, tintSector = null, layer = 0) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  for (const st of stars) {
    if (layer === 1 && st.r < 1.35) continue;
    if (layer === 2 && st.r >= 1.35) continue;
    const x = ((st.x - ox * par) % w + w) % w;
    const y = ((st.y - oy * par) % h + h) % h;
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.7 + st.tw));
    let tint = null;
    if (tintSector !== null && tintSector !== undefined) tint = SECTORS[tintSector].color;
    else if (par === 1 && ox === 0) tint = sectorTintForX(x, w);
    ctx.fillStyle = tint ? mixStar(tint, a, st.warm) : st.warm ? `rgba(255,217,150,${a})` : `rgba(210,225,255,${a})`;
    ctx.beginPath(); ctx.arc(x, y, st.r * (layer === 1 ? 1.25 : 1), 0, Math.PI * 2); ctx.fill();
  }
}

function sectorTintForX(x, w) {
  const f = x / w;
  if (f < 0.34) return SECTORS[0].color;
  if (f < 0.58) return SECTORS[1].color;
  if (f < 0.78) return SECTORS[2].color;
  return SECTORS[3].color;
}

function mixStar(hex, a, warm) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const base = warm ? [255, 217, 150] : [210, 225, 255];
  const m = 0.38;
  return `rgba(${Math.round(base[0] + (r - base[0]) * m)},${Math.round(base[1] + (g - base[1]) * m)},${Math.round(base[2] + (b - base[2]) * m)},${a})`;
}

// Soft coloured gas that makes each sector read as a place, not a rectangle.
export function drawNebula(ctx, sector, x, y, r, t) {
  const c = SECTORS[sector];
  for (let i = 3; i >= 1; i--) {
    const rr = r * (0.45 + i * 0.28) * (1 + 0.02 * Math.sin(t * 0.4 + i));
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, hexA(c.color, 0.10 + 0.03 * i));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
  }
}

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// A painted planet disc in one of six styles, lit from the upper left.
export function drawPlanetBody(ctx, site, x, y, r, t) {
  const c = SECTORS[site.sector];
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const base = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r * 1.15);
  base.addColorStop(0, "#ffffff");
  base.addColorStop(0.25, c.color);
  base.addColorStop(1, c.deep);
  ctx.fillStyle = base; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  const art = site.art || "banded";
  if (art === "banded") {
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    for (let i = -2; i <= 2; i++) ctx.fillRect(x - r, y + i * r * 0.34 + Math.sin(t * 0.3 + i) * 1.5, r * 2, r * 0.13);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.32, r * 0.16, 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (art === "ocean") {
    ctx.fillStyle = "rgba(20,80,140,0.55)";
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, y + r * 0.1, r * 0.55, r * 0.34, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x - r * 0.5 + i * r * 0.3, y - r * 0.35 + (i % 2) * r * 0.5, r * 0.22, r * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (art === "crater") {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    const craters = [[-0.35, -0.2, 0.2], [0.3, 0.3, 0.26], [0.45, -0.35, 0.15], [-0.1, 0.45, 0.13]];
    for (const [cx, cy, cr] of craters) { ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, cr * r, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.4;
    for (const [cx, cy, cr] of craters) { ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, cr * r, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke(); }
  } else if (art === "ice") {
    ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.8 + i * r * 0.35, y - r * 0.6);
      ctx.lineTo(x - r * 0.6 + i * r * 0.3, y);
      ctx.lineTo(x - r * 0.75 + i * r * 0.33, y + r * 0.6);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.88, r * 0.5, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  } else if (art === "lava") {
    ctx.strokeStyle = "rgba(255,140,60,0.85)"; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7 + i * r * 0.4, y + r * 0.7);
      ctx.quadraticCurveTo(x - r * 0.4 + i * r * 0.35, y, x - r * 0.6 + i * r * 0.42, y - r * 0.65);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,190,90,0.9)";
    ctx.beginPath(); ctx.arc(x + r * 0.25, y + r * 0.3, r * 0.13 + Math.sin(t * 2.4) * 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // Terminator shadow for volume.
  const sh = ctx.createLinearGradient(x - r, y, x + r, y);
  sh.addColorStop(0, "rgba(0,0,0,0)");
  sh.addColorStop(0.75, "rgba(0,0,0,0.12)");
  sh.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  if (art === "ringed" || site.id === "vesper") {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(-0.32);
    ctx.strokeStyle = "rgba(255,230,180,0.75)"; ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
    ctx.strokeStyle = "rgba(255,230,180,0.35)"; ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.8, r * 0.5, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
    ctx.restore();
  }
}

// One glyph per site kind, readable at chart scale.
export function drawSiteGlyph(ctx, site, x, y, r, state, t) {
  const c = SECTORS[site.sector];
  const surveyed = state.surveyed[site.id];
  ctx.save();
  if (site.kind === "planet") {
    drawPlanetBody(ctx, site, x, y, r, t);
  } else if (site.kind === "depot") {
    ctx.fillStyle = "#ffd97a";
    ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffd97a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + t * 0.15;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5);
      ctx.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); ctx.stroke();
    }
  } else if (site.kind === "derelict") {
    ctx.translate(x, y); ctx.rotate(0.5);
    ctx.fillStyle = "#8d99bd";
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.4); ctx.lineTo(-r * 0.2, -r * 0.5); ctx.lineTo(r * 0.7, -r * 0.3);
    ctx.lineTo(r, r * 0.35); ctx.lineTo(r * 0.2, r * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff5470";
    ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.05, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,217,122,0.9)";
    ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.1, 2, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "station") {
    ctx.strokeStyle = c.color; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#e8ecf7";
    ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (site.kind === "anomaly") {
    ctx.strokeStyle = c.color; ctx.lineWidth = 2;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 22; i++) {
        const a = (i / 22) * Math.PI * 1.7 + arm * (Math.PI * 2 / 3) + t * 0.5;
        const rr = (i / 22) * r;
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x, y, 2.6 + Math.sin(t * 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "wormhole") {
    for (let i = 3; i >= 1; i--) {
      ctx.strokeStyle = hexA(c.color, 0.35 + i * 0.2); ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * (0.35 + i * 0.24), r * (0.2 + i * 0.14), t * 0.4 + i, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#05070f";
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.3, r * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "vault") {
    ctx.strokeStyle = "#ffd97a"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = state.starKeys > i ? "#ffd97a" : "#3a4d8f";
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#ffd97a";
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "heart") {
    const pulse = 1 + 0.12 * Math.sin(t * 2.2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6 * pulse);
    g.addColorStop(0, "rgba(255,240,200,0.95)");
    g.addColorStop(0.35, "rgba(255,150,90,0.75)");
    g.addColorStop(1, "rgba(255,90,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 1.6 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath(); ctx.arc(x, y, r * 0.42 * pulse, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (surveyed) {
    ctx.fillStyle = "#57e6c9";
    ctx.font = `bold ${Math.max(11, r)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("✓", x + r * 0.95, y - r * 0.7);
    ctx.textAlign = "left";
  }
}

// The Lumen of Hours: a brass dart with a star-sail, unmistakable at any size.
export function drawShip(ctx, x, y, angle, scale, thrust, t) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  // Engine glow: a breathing halo so the ship reads against dark charts.
  const glow = ctx.createRadialGradient(-8, 0, 1, -8, 0, thrust ? 30 : 17);
  glow.addColorStop(0, thrust ? "rgba(255,190,90,0.5)" : "rgba(255,200,110,0.22)");
  glow.addColorStop(1, "rgba(255,160,70,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(-8, 0, thrust ? 30 : 17, 0, Math.PI * 2); ctx.fill();
  if (thrust) {
    const flame = 16 + Math.sin(t * 34) * 5 + Math.random() * 4;
    const g = ctx.createLinearGradient(-10, 0, -10 - flame, 0);
    g.addColorStop(0, "rgba(255,240,190,0.95)");
    g.addColorStop(0.5, "rgba(255,160,70,0.8)");
    g.addColorStop(1, "rgba(255,90,60,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-9, -3.4); ctx.lineTo(-10 - flame, 0); ctx.lineTo(-9, 3.4); ctx.closePath(); ctx.fill();
  }
  // Star-sail fin.
  ctx.fillStyle = "rgba(87,230,201,0.75)";
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-11, -11); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-11, 11); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
  // Hull.
  const hull = ctx.createLinearGradient(-10, -6, 14, 6);
  hull.addColorStop(0, "#c9a24d"); hull.addColorStop(0.5, "#ffd97a"); hull.addColorStop(1, "#fff3d6");
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(2, -5.4); ctx.lineTo(-10, -3.6); ctx.lineTo(-8, 0);
  ctx.lineTo(-10, 3.6); ctx.lineTo(2, 5.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(60,40,8,0.65)"; ctx.lineWidth = 0.8; ctx.stroke();
  // Canopy.
  ctx.fillStyle = "#0d2b3d";
  ctx.beginPath(); ctx.ellipse(6.5, 0, 4.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(160,230,255,0.9)";
  ctx.beginPath(); ctx.ellipse(7.6, -0.7, 1.7, 0.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawAsteroid(ctx, rock, t) {
  ctx.save();
  ctx.translate(rock.x, rock.y); ctx.rotate(rock.rot + t * rock.spin);
  ctx.fillStyle = "#5a6480";
  ctx.beginPath();
  const n = rock.verts.length;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = rock.r * rock.verts[i];
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(200,212,240,0.5)"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.arc(-rock.r * 0.25, rock.r * 0.15, rock.r * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The landing scene a survey plays over: sector sky, horizon, lander, props.
export function drawSurfaceScene(ctx, site, t, progress) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const c = SECTORS[site.sector];
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, c.sky[0]); sky.addColorStop(0.62, c.sky[1]); sky.addColorStop(1, "#05070f");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // A low sun and a sister world.
  const sun = ctx.createRadialGradient(w * 0.78, h * 0.24, 4, w * 0.78, h * 0.24, 130);
  sun.addColorStop(0, "rgba(255,240,200,0.95)"); sun.addColorStop(0.25, hexA(c.color, 0.5)); sun.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);
  drawPlanetBody(ctx, { ...site, art: site.art === "lava" ? "crater" : "banded" }, w * 0.16, h * 0.2, 44, t);
  // Distant ridge.
  ctx.fillStyle = "rgba(10,14,30,0.75)";
  ctx.beginPath(); ctx.moveTo(0, h * 0.66);
  for (let x = 0; x <= w; x += 60) ctx.lineTo(x, h * 0.66 - 26 - 22 * Math.sin(x * 0.013 + site.x));
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  // Ground.
  const ground = ctx.createLinearGradient(0, h * 0.72, 0, h);
  ground.addColorStop(0, c.deep); ground.addColorStop(1, "#05070f");
  ctx.fillStyle = ground;
  ctx.beginPath(); ctx.moveTo(0, h * 0.74);
  for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * 0.74 + 7 * Math.sin(x * 0.02 + site.y));
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  // Props by kind: sample cases, a flag, kind-specific silhouettes.
  const gy = h * 0.8;
  ctx.strokeStyle = "#e8ecf7"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(w * 0.62, gy); ctx.lineTo(w * 0.62, gy - 46); ctx.stroke();
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.moveTo(w * 0.62, gy - 46); ctx.lineTo(w * 0.62 + 26 + Math.sin(t * 3) * 2, gy - 39); ctx.lineTo(w * 0.62, gy - 32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd97a";
  for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.66 + i * 26, gy - 12, 20, 12);
  if (site.kind === "derelict") {
    ctx.fillStyle = "rgba(140,155,190,0.9)";
    ctx.beginPath(); ctx.moveTo(w * 0.08, gy); ctx.lineTo(w * 0.2, gy - 58); ctx.lineTo(w * 0.34, gy - 30); ctx.lineTo(w * 0.38, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff5470"; ctx.beginPath(); ctx.arc(w * 0.24, gy - 34, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "station" || site.kind === "depot") {
    ctx.strokeStyle = "#e8ecf7"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w * 0.12, gy); ctx.lineTo(w * 0.12, gy - 74); ctx.stroke();
    ctx.beginPath(); ctx.arc(w * 0.12, gy - 84, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(w * 0.12, gy - 84, 4, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "anomaly" || site.kind === "heart" || site.kind === "vault" || site.kind === "wormhole") {
    drawSiteGlyph(ctx, site, w * 0.2, h * 0.42, 54, { surveyed: {}, starKeys: 3 }, t);
  } else {
    ctx.fillStyle = hexA(c.color, 0.8);
    for (let i = 0; i < 6; i++) {
      const px = w * (0.1 + i * 0.07), ph = 16 + ((i * 37) % 26);
      ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + 5, gy - ph); ctx.lineTo(px + 10, gy); ctx.closePath(); ctx.fill();
    }
  }
  // The lander, settled on its legs.
  const lx = w * 0.5, ly = gy - 6;
  ctx.strokeStyle = "#e8ecf7"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx - 8, ly - 22); ctx.lineTo(lx - 24, ly); ctx.moveTo(lx + 8, ly - 22); ctx.lineTo(lx + 24, ly); ctx.stroke();
  drawShip(ctx, lx, ly - 30, -Math.PI / 2, 1.5, false, t);
  // Survey sweep.
  if (progress > 0 && progress < 1) {
    const sx = w * progress;
    ctx.strokeStyle = "rgba(87,230,201,0.8)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, h * 0.3); ctx.lineTo(sx, h * 0.86); ctx.stroke();
    ctx.fillStyle = "rgba(87,230,201,0.10)"; ctx.fillRect(0, h * 0.3, sx, h * 0.56);
  }
}
