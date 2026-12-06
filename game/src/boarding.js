// Derelict boarding: at the three dead ships, surveying means going
// inside. Choose an approach (dock, EVA, or hail with a probe), then work
// three rooms of risk and reward. Withdraw at any room and keep the
// salvage; finish the third room and the site is surveyed, gate keys and
// all. Outcomes roll on the run's seeded RNG, so a run replays exactly.

import { rng, applyDelta, addLog } from "./state.js";
import { SECTORS } from "./sites.js";
import { drawStarfield, drawNebula, drawShip, hexA } from "./scenes.js";

// Approach trade-offs: dock is steady, EVA reaches sealed lockers at a
// price in risk, hail spends a probe to map the wreck before entering.
export const APPROACHES = [
  { id: "dock", label: "Dock at the ring", detail: "slow and steady — mishap risk halved", riskMul: 0.5, bonus: null },
  { id: "eva", label: "EVA on a tether", detail: "exposed, but sealed lockers open: bonus salvage each room, mishap risk up", riskMul: 1.4, bonus: { samples: 1 } },
  { id: "hail", label: "Hail with a probe", detail: "spend 1 probe to map stress fractures — mishap risk quartered, risks shown", riskMul: 0.25, bonus: null, probe: true },
];

// Room choices: loot lands on success; a mishap roll can cost hull (and
// sometimes still yields a consolation). Every room also offers withdrawal.
const BOARDINGS = {
  bell: {
    intro: "The Bellwether hangs silent but for her bell, tolling once a minute in the solar wind. Her drift key sleeps in the nav shrine, three decks in.",
    rooms: [
      {
        name: "The Torn Chapel", text: "Pews drift in a slow procession. Something glints under the altar cloth.",
        choices: [
          { label: "Search the pews", loot: { samples: 1, credits: 10 }, risk: 0.12, mishap: { hull: -4 }, ok: "Under the altar cloth: a sealed case of communion silver, still bright. +1 sample, +10 credits.", bad: "A pew, rotten through, folds under the searcher (−4 hull). The glint was only foil." },
          { label: "Climb the bell rope", loot: { credits: 20, probes: 1 }, risk: 0.28, mishap: { hull: -8, credits: 8 }, ok: "The rope leads to the ringer's loft: a cash tin and a charged probe. +20 credits, +1 probe.", bad: "The rope parts at the top (−8 hull). The falling tin still spills +8 credits." },
        ],
      },
      {
        name: "Crew Quarters", text: "Bunks made, boots paired, a century of dust holding its breath.",
        choices: [
          { label: "Open the sealed lockers", loot: { samples: 2, credits: 12 }, risk: 0.3, mishap: { hull: -8, samples: 1 }, ok: "Lockers yield specimen jars and a pay packet. +2 samples, +12 credits.", bad: "A locker seal blows in a faceful of frozen grit (−8 hull). One jar survives: +1 sample." },
          { label: "Rest in the quiet bunks", loot: { hull: 6 }, risk: 0, ok: "An hour of stillness in a dead ship's bunks. The crew patches seams and breathes. +6 hull.", bad: "" },
        ],
      },
      {
        name: "The Nav Shrine", text: "Charts pinned like prayers. On the altar: the drift key, still warm.",
        choices: [
          { label: "Take the drift key and go", loot: {}, risk: 0, ok: "The drift key lifts free. Behind us, the bell tolls once — for departure.", bad: "" },
          { label: "Pry the shrine cache", loot: { samples: 2, credits: 30 }, risk: 0.35, mishap: { hull: -10, credits: 10 }, ok: "The cache holds first-edition charts and sealed samples. +2 samples, +30 credits — and the key.", bad: "The cache lid springs a counterweight (−10 hull). We take the key and +10 credits of loose coin." },
        ],
      },
    ],
  },
  archive: {
    intro: "The Drowned Archive: a library ship flooded with frozen coolant, every shelf still in order, every book a block of ice.",
    rooms: [
      {
        name: "The Frozen Atrium", text: "A reading room under glassy ice. The index lectern still glows, faintly.",
        choices: [
          { label: "Chip the ice shelves", loot: { samples: 2, credits: 10 }, risk: 0.2, mishap: { hull: -6, samples: 1 }, ok: "Ice-core books, each a frozen ecosystem. +2 samples, +10 credits of salvage rights.", bad: "An ice shelf calves onto the deck (−6 hull). One core book survives: +1 sample." },
          { label: "Read the frozen index", loot: { probes: 1, credits: 15 }, risk: 0.06, mishap: { hull: -3 }, ok: "The index names every vault. We pocket a probe and the catalogue fees. +1 probe, +15 credits.", bad: "The lectern shorts in a spray of sparks (−3 hull). The index, mostly, was memorised." },
        ],
      },
      {
        name: "Coolant Vaults", text: "Tanks of blue ice that was once the ship's blood. Some still hold pressure.",
        choices: [
          { label: "Drain a coolant cell", loot: { fuel: 14, samples: 1 }, risk: 0.3, mishap: { hull: -8, fuel: 5 }, ok: "Refined on the spot: +14 fuel and a case of coolant salts. The vault exhales.", bad: "A cell vents sideways (−8 hull). We still bottle +5 fuel from the spill." },
          { label: "Salvage the chart tubes", loot: { credits: 25, samples: 1 }, risk: 0.15, mishap: { hull: -5 }, ok: "Brass tubes of hand-drawn charts, collectors' gold. +25 credits, +1 sample.", bad: "A tube rack topples in slow motion (−5 hull). The charts, annoyingly, are pulp." },
        ],
      },
      {
        name: "The Reading Room", text: "One lamp still burns here, somehow. The master chart lies open, mid-voyage.",
        choices: [
          { label: "Copy the master chart", loot: { credits: 35 }, risk: 0.1, mishap: { hull: -4, credits: 15 }, ok: "A chart older than the charter itself, copied line by line. +35 credits in guild bounties.", bad: "The lamp dies mid-copy (−4 hull from a falling beam). Half a chart still fetches +15 credits." },
          { label: "Break the sealed stacks", loot: { samples: 3, probes: 1 }, risk: 0.4, mishap: { hull: -12, samples: 1 }, ok: "Sealed stacks: specimen drawers untouched for a century. +3 samples, +1 probe.", bad: "The stacks were sealed for a reason — pressure, and teeth of ice (−12 hull). +1 sample salvaged." },
        ],
      },
    ],
  },
  secondbell: {
    intro: "The Second Bell, sister to the Bellwether, broken on the Crown's outer reef. Her bell has no clapper. The silence is the loudest thing aboard.",
    rooms: [
      {
        name: "The Broken Reef Dock", text: "Reef growth has grown through the docking ring like slow coral through a ribcage.",
        choices: [
          { label: "Cut through the reef growth", loot: { samples: 2, credits: 15 }, risk: 0.3, mishap: { hull: -9, samples: 1 }, ok: "The reef is full of trapped minerals — and one trapped cache. +2 samples, +15 credits.", bad: "Reef spines score the hull (−9). We cut free with +1 sample of reef core." },
          { label: "Follow the old guide lights", loot: { credits: 18, probes: 1 }, risk: 0.1, mishap: { hull: -4 }, ok: "Guide lights, patient for ninety years, lead to a stores locker. +18 credits, +1 probe.", bad: "A guide light bursts at close range (−4 hull). The locker beyond is empty." },
        ],
      },
      {
        name: "The Silent Chapel", text: "A bell with no clapper hangs over empty pews. Someone left a wrench on the altar, like an invitation.",
        choices: [
          { label: "Ring the clapperless bell", loot: { hull: 4, credits: 10 }, risk: 0, ok: "One clear note, struck with the wrench. The crew stands straighter. +4 hull in careful repairs, +10 credits of altar coin.", bad: "" },
          { label: "Strip the chapel brass", loot: { credits: 32 }, risk: 0.25, mishap: { hull: -7, credits: 10 }, ok: "Brass fittings, bell-metal, a century of polish. +32 credits at any depot.", bad: "The bell shifts on its beam (−7 hull). We take +10 credits of brass and an apology to no one." },
        ],
      },
      {
        name: "The Captain's Crypt", text: "The captain kept her strongbox and her log in the same sealed niche. The niche is still sealed.",
        choices: [
          { label: "Take the captain's strongbox", loot: { credits: 50, samples: 2 }, risk: 0.35, mishap: { hull: -10, credits: 15 }, ok: "Pay chests and specimen cases, sealed against exactly this day. +50 credits, +2 samples.", bad: "The niche was trapped with a spring ram (−10 hull). +15 credits spill from the cracked lid." },
          { label: "Leave an offering, take the log", loot: { probes: 2, credits: 20 }, risk: 0.05, mishap: { hull: -3, credits: 10 }, ok: "We leave a sample case on the altar and take the log: routes, wrecks, warnings. +2 probes, +20 credits.", bad: "The niche seal sighs out a century of dust (−3 hull). The log's last pages still read: +10 credits." },
        ],
      },
    ],
  },
};

export function isBoardable(site) {
  return !!BOARDINGS[site.id];
}

export function startBoarding(state, site) {
  return {
    site, def: BOARDINGS[site.id],
    approach: null, room: 0, loot: {}, lootLines: [],
    lastText: "", lastKind: "", done: false, withdrew: false,
  };
}

// The choices on offer right now: three approaches, then per-room choices
// plus withdrawal. Hail shows each room choice's true mishap risk.
export function boardingChoices(state, b) {
  if (!b.approach) {
    return APPROACHES.map((a) => ({
      label: a.label,
      detail: a.probe && state.probes <= 0 ? "no probes left" : a.detail,
      disabled: !!(a.probe && state.probes <= 0),
    }));
  }
  const room = b.def.rooms[b.room];
  const out = room.choices.map((c) => {
    let detail = lootText(c.loot) || "no salvage — a quiet moment";
    if (b.approach.id === "hail" && c.risk > 0) detail += ` · mishap risk ${Math.round(effectiveRisk(b, c) * 100)}%`;
    else if (c.risk >= 0.3) detail += " · risky";
    else if (c.risk > 0) detail += " · some risk";
    else detail += " · safe";
    if (b.approach.bonus) detail += " · +EVA bonus";
    return { label: c.label, detail };
  });
  out.push({ label: "Withdraw with the salvage", detail: b.lootLines.length ? `keep ${b.lootLines.join(", ")} — site stays unsurveyed` : "leave empty-handed — site stays unsurveyed" });
  return out;
}

function effectiveRisk(b, choice) {
  return Math.min(0.85, choice.risk * b.approach.riskMul);
}

function lootText(loot) {
  const parts = [];
  if (loot.samples) parts.push(`+${loot.samples} samples`);
  if (loot.fuel) parts.push(`+${loot.fuel} fuel`);
  if (loot.probes) parts.push(`+${loot.probes} probes`);
  if (loot.hull) parts.push(`+${loot.hull} hull`);
  if (loot.credits) parts.push(`+${loot.credits} credits`);
  return parts.join(", ");
}

function addLoot(b, delta) {
  for (const [k, v] of Object.entries(delta || {})) {
    b.loot[k] = (b.loot[k] || 0) + v;
  }
}

function refreshLootLines(b) {
  b.lootLines = [];
  const text = lootText(b.loot);
  if (text) b.lootLines.push(text);
}

// Resolves one boarding choice. Returns "approach" | "room" | "done" |
// "withdrew". Loot accumulates in b.loot; the caller applies it (with the
// site's survey haul on completion, alone on withdrawal).
export function chooseBoarding(state, b, index) {
  if (!b.approach) {
    const a = APPROACHES[index];
    if (!a || (a.probe && state.probes <= 0)) return "approach";
    b.approach = a;
    if (a.probe) {
      state.probes -= 1;
      state.stats.scans += 1;
      b.lastText = "The probe drifts the wreck's spine, mapping every stress fracture. The rooms ahead hold no surprises we cannot price.";
    } else if (a.id === "eva") {
      b.lastText = "Tethers out, lamps on. Open space is honest about its risks; sealed lockers are not.";
    } else {
      b.lastText = "Clamps bite the docking ring. The wreck takes our weight like an old house takes a guest.";
    }
    b.lastKind = "";
    addLog(state, `Boarding the ${b.site.name} — ${a.label.toLowerCase()}.`, "");
    return "approach";
  }
  const room = b.def.rooms[b.room];
  if (index >= room.choices.length) {
    b.withdrew = true;
    b.done = true;
    return "withdrew";
  }
  const choice = room.choices[index];
  const mishap = choice.risk > 0 && rng(state) < effectiveRisk(b, choice);
  // Hull changes land at once (a wreck can kill you mid-boarding, and a
  // rest should heal before the next room); cargo accumulates as salvage
  // and is only truly yours when you leave the wreck.
  const settle = (delta) => {
    const { hull, ...cargo } = delta || {};
    if (hull) applyDelta(state, { hull });
    addLoot(b, cargo);
  };
  if (mishap) {
    settle(choice.mishap);
    b.lastText = choice.bad;
    b.lastKind = "bad";
    addLog(state, `${room.name}: ${choice.bad}`, "bad");
  } else {
    settle(choice.loot);
    if (b.approach.bonus) addLoot(b, b.approach.bonus);
    b.lastText = choice.ok + (b.approach.bonus ? " The EVA tether reaches one sealed locker more: +1 sample." : "");
    b.lastKind = "find";
    addLog(state, `${room.name}: ${choice.ok}`, "find");
  }
  refreshLootLines(b);
  b.room += 1;
  if (b.room >= b.def.rooms.length) {
    b.done = true;
    return "done";
  }
  return "room";
}

// The boarding scene: the dead ship in cross-section, rooms lighting up
// as the party works deeper, the Lumen docked or tethered alongside.
export function drawBoarding(ctx, state, b, stars, t) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const c = SECTORS[b.site.sector];
  ctx.fillStyle = "#05070f"; ctx.fillRect(0, 0, w, h);
  drawStarfield(ctx, stars, t, 0, 0, 1, b.site.sector);
  drawNebula(ctx, b.site.sector, w * 0.5, h * 0.42, 340, t);

  const hx = w * 0.14, hy = h * 0.34, hw = w * 0.72, hh = h * 0.3;
  // Hull silhouette, broken at the stern.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.fillStyle = "#232c4d";
  ctx.strokeStyle = hexA(c.color, 0.8); ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, hh * 0.55);
  ctx.lineTo(hw * 0.06, hh * 0.18);
  ctx.lineTo(hw * 0.62, 0);
  ctx.lineTo(hw * 0.94, hh * 0.3);
  ctx.lineTo(hw, hh * 0.62);
  ctx.lineTo(hw * 0.8, hh);
  ctx.lineTo(hw * 0.14, hh);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#161e3a";
  ctx.fillRect(hw * 0.02, hh * 0.62, hw * 0.96, hh * 0.1);
  // Rooms.
  const rooms = b.def.rooms;
  for (let i = 0; i < rooms.length; i++) {
    const rx = hw * (0.08 + i * 0.31), ry = hh * 0.16, rw = hw * 0.27, rh = hh * 0.66;
    const cleared = b.approach && i < b.room;
    const current = b.approach && i === b.room && !b.done;
    ctx.fillStyle = current ? hexA(c.color, 0.22 + 0.06 * Math.sin(t * 3)) : cleared ? "rgba(87,230,201,0.13)" : "rgba(10,15,34,0.55)";
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = current ? "#ffd97a" : cleared ? "#57e6c9" : "#3a4d8f";
    ctx.lineWidth = current ? 2.4 : 1.4;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.fillStyle = current ? "#ffd97a" : cleared ? "#57e6c9" : "#9aa7c7";
    ctx.font = "700 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(`ROOM ${i + 1}`, rx + rw / 2, ry + 16);
    ctx.font = "600 10px sans-serif"; ctx.fillStyle = "#cfd8f2";
    ctx.fillText(rooms[i].name.replace(/^The /, ""), rx + rw / 2, ry + 31);
    if (cleared) { ctx.font = "bold 15px sans-serif"; ctx.fillStyle = "#57e6c9"; ctx.fillText("✓", rx + rw / 2, ry + rh - 10); }
    if (current) {
      // Party lamps moving inside the room.
      for (let k = 0; k < 3; k++) {
        const lx = rx + rw * (0.3 + 0.2 * k) + Math.sin(t * 1.4 + k * 2.1) * 6;
        const ly = ry + rh * 0.62 + Math.cos(t * 1.1 + k) * 4;
        ctx.fillStyle = "#fff3d6";
        ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,240,190,0.18)";
        ctx.beginPath(); ctx.arc(lx, ly, 9, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.textAlign = "left";
  }
  // Blinking beacon on the wreck.
  ctx.fillStyle = Math.sin(t * 2.4) > 0 ? "#ff5470" : "rgba(255,84,112,0.25)";
  ctx.beginPath(); ctx.arc(hw * 0.97, hh * 0.3, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // The Lumen alongside: docked clamp or EVA tether.
  const sx = w * 0.1, sy = h * 0.24;
  drawShip(ctx, sx, sy, 0.35, 1.5, false, t);
  ctx.strokeStyle = "rgba(255,217,122,0.75)"; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(sx + 12, sy + 6);
  ctx.quadraticCurveTo(w * 0.2, h * 0.34, hx + hw * (b.approach ? 0.08 + Math.min(b.room, 2) * 0.31 + 0.1 : 0.05), hy + hh * 0.3);
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "#ffd97a"; ctx.font = "700 10px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(b.approach && b.approach.id === "eva" ? "EVA TETHER" : "LUMEN OF HOURS", sx, sy - 20);
  ctx.textAlign = "left";

  // HUD strip: where we are, what we carry.
  ctx.fillStyle = "rgba(10,16,40,0.9)";
  ctx.fillRect(12, 12, 470, 62);
  ctx.strokeStyle = "#2c3a66"; ctx.strokeRect(12, 12, 470, 62);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "700 14px sans-serif";
  ctx.fillText(`BOARDING — ${b.site.name.toUpperCase()}`, 22, 36);
  ctx.font = "12px sans-serif"; ctx.fillStyle = "#9aa7c7";
  const where = !b.approach ? "choose an approach" : b.done ? (b.withdrew ? "withdrawing with the salvage" : "the wreck is ours") : `room ${b.room + 1} of 3 · ${b.approach.label.toLowerCase()}`;
  ctx.fillText(where, 22, 56);
  ctx.fillStyle = "#ffd97a"; ctx.font = "700 12px sans-serif";
  ctx.fillText(`salvage so far: ${b.lootLines.join(", ") || "nothing yet"}`, 22, 70);

  // Room progress pips.
  for (let i = 0; i < 3; i++) {
    const px = w - 150 + i * 44, py = 34;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fillStyle = b.approach && i < b.room ? "#57e6c9" : b.approach && i === b.room ? "#ffd97a" : "#141d3d";
    ctx.fill();
    ctx.strokeStyle = "#3a4d8f"; ctx.stroke();
    ctx.fillStyle = "#0a0f22"; ctx.font = "800 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(String(i + 1), px, py + 4);
    ctx.textAlign = "left";
  }
}
