// Canvas art helpers: starfield, nebula, the ship silhouette and site glyphs.

export const WORLD = { w: 1600, h: 1000 };

export function makeStarfield(count = 260) {
  const stars = [];
  let s = 987654321;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, r: 0.6 + rnd() * 1.8, p: rnd() * Math.PI * 2 });
  }
  return stars;
}

export function drawBackdrop(ctx, stars, t, camX = 0, camY = 0, scale = 1) {
  const g = ctx.createRadialGradient(500, 260, 60, 500, 300, 900);
  g.addColorStop(0, "#101a3e"); g.addColorStop(0.55, "#0a1028"); g.addColorStop(1, "#05081a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const neb = [
    { x: 300, y: 220, r: 260, c: "rgba(87,230,201,0.07)" },
    { x: 1150, y: 420, r: 330, c: "rgba(183,156,255,0.08)" },
    { x: 1450, y: 500, r: 240, c: "rgba(255,125,156,0.08)" },
    { x: 720, y: 700, r: 200, c: "rgba(255,180,84,0.06)" },
  ];
  for (const n of neb) {
    const x = (n.x - camX) * scale, y = (n.y - camY) * scale;
    const ng = ctx.createRadialGradient(x, y, 0, x, y, n.r * scale);
    ng.addColorStop(0, n.c); ng.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(x, y, n.r * scale, 0, Math.PI * 2); ctx.fill();
  }
  for (const st of stars) {
    const x = (st.x - camX * 0.4) * scale, y = (st.y - camY * 0.4) * scale;
    if (x < -4 || y < -4 || x > ctx.canvas.width + 4 || y > ctx.canvas.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + st.p);
    ctx.globalAlpha = tw;
    ctx.fillStyle = "#dfe8ff";
    ctx.beginPath(); ctx.arc(x, y, st.r * Math.max(0.7, scale), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The Kestrel of Hours: a swept dart with twin fins and a lantern prow.
export function drawShip(ctx, x, y, angle, scale = 1, thrust = 0, t = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  if (thrust > 0) {
    const flick = 0.75 + 0.35 * Math.sin(t * 31);
    const fl = 16 * thrust * flick;
    const fg = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
    fg.addColorStop(0, "rgba(255,217,122,0.95)"); fg.addColorStop(0.5, "rgba(255,140,60,0.7)"); fg.addColorStop(1, "rgba(255,80,60,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-10, -3.4); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-10, 3.4); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#2c3a66";
  ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-16, -11); ctx.lineTo(-13, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-16, 11); ctx.lineTo(-13, 2); ctx.closePath(); ctx.fill();
  const body = ctx.createLinearGradient(-12, 0, 16, 0);
  body.addColorStop(0, "#8fa3d9"); body.addColorStop(0.6, "#e8ecf7"); body.addColorStop(1, "#ffd97a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(4, -4.6); ctx.lineTo(-11, -3.2); ctx.lineTo(-13, 0); ctx.lineTo(-11, 3.2); ctx.lineTo(4, 4.6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#57e6c9";
  ctx.beginPath(); ctx.arc(6, 0, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb454";
  ctx.beginPath(); ctx.arc(15.6, 0, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

const GLYPH = { depot: "#ffd97a", planet: "#7fd0ff", derelict: "#b79cff", anomaly: "#ff7d9c", station: "#57e6c9", heart: "#ff9d5c" };

export function drawSiteGlyph(ctx, site, x, y, r, state) {
  const surveyed = !!state.surveyed[site.id];
  const scanned = !!state.scanned[site.id];
  const locked = site.sector >= 2 && !(site.sector === 2 ? state.keys.driftKey : state.keys.cinderCipher);
  const col = locked ? "#5a6a96" : GLYPH[site.kind];
  ctx.save();
  ctx.translate(x, y);
  if (site.kind === "planet" || site.kind === "heart") {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.25, col); g.addColorStop(1, "#16224d");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.45, r * 0.42, -0.35, 0, Math.PI * 2); ctx.stroke();
    if (site.kind === "heart") {
      ctx.strokeStyle = "rgba(255,157,92,0.8)";
      ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (site.kind === "depot") {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === "derelict") {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(r * 0.2, -r * 0.5); ctx.lineTo(-r * 0.9, -r * 0.35); ctx.lineTo(-r * 0.6, 0); ctx.lineTo(-r * 0.9, r * 0.35); ctx.lineTo(r * 0.2, r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#0a1028"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.4); ctx.lineTo(r * 0.3, r * 0.35); ctx.stroke();
  } else if (site.kind === "anomaly") {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(0, 0, r * (0.45 + i * 0.3), i * 0.7, i * 0.7 + Math.PI * 1.35); ctx.stroke();
    }
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
  } else { // station
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    ctx.beginPath(); ctx.moveTo(-r * 1.3, 0); ctx.lineTo(r * 1.3, 0); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  if (surveyed) {
    ctx.strokeStyle = "#57e6c9"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#57e6c9";
    ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("✓", 0, -r * 1.75 - 3);
  } else if (scanned) {
    ctx.strokeStyle = "rgba(255,217,122,0.75)"; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawAsteroid(ctx, a, t) {
  ctx.save();
  ctx.translate(a.x, a.y); ctx.rotate(a.rot + t * a.spin);
  ctx.fillStyle = "#6b7699";
  ctx.beginPath();
  const n = a.verts.length;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const rr = a.r * a.verts[i];
    const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.arc(-a.r * 0.25, -a.r * 0.25, a.r * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
