// shots.js — deterministic screenshot scenes (?shot=cover|chart|discovery|end).
// Each scene stages a real moment of play so screenshots show the game itself.
// One job: pose the game for its portraits.

export function applyShot(shot, api) {
  const { state, log, surveySiteInstant, endGame, drawChartNow, hud } = api;
  const world = state.world, ship = state.ship;
  const byKind = (kind) => world.sites.find((s) => s.kind === kind);
  const ruins = byKind('Ancient Ruins');
  const verdant = byKind('Verdant World');
  const iceGiant = byKind('Ice Giant');

  function stageProgress() {
    // A mid-survey pilot: two sites charted, more contacts revealed.
    state.elapsed = 96;
    surveySiteInstant(verdant);
    state.elapsed = 151;
    surveySiteInstant(iceGiant);
    for (const s of world.sites.slice(0, 7)) s.revealed = true;
    ship.fuel = 64; ship.hull = 88;
    state.elapsed = 187;
    log('Long-range scan: <b>3 new contacts</b> — the Reach opens up.');
    log('Ice shard harvested: <b>+18 fuel</b>.');
  }

  if (shot === 'cover') {
    stageProgress();
    // Ship in the ruins' orbit ring, mid-scan, course set onward.
    ship.x = ruins.x - ruins.radius - 60;
    ship.y = ruins.y + 30;
    ship.angle = 0.35; ship.vx = 60; ship.vy = 18;
    ship.thrustLevel = 0.55;
    ship.scanPulse = { x: ship.x, y: ship.y, r: 520 };
    ship.scanCooldown = 1.6;
    // Hold the pose: re-arm the pulse and flame every frame so the
    // screenshot catches the scan mid-sweep.
    const holdX = ship.x, holdY = ship.y;
    state.shotHold = () => {
      ship.x = holdX; ship.y = holdY; ship.vx = 0; ship.vy = 0;
      ship.scanPulse = { x: ship.x, y: ship.y, r: 520 };
      ship.scanCooldown = 1.6;
      ship.thrustLevel = 0.55;
    };
    const next = byKind('Derelict Ark');
    next.revealed = true;
    ship.course = { x: next.x, y: next.y };
    state.cam.x = ship.x + 120; state.cam.y = ship.y;
    state.cam.zoom = 0.92;
    hud.setPrompt(`Press E to survey ${ruins.name}`);
  } else if (shot === 'chart') {
    stageProgress();
    surveySiteInstant(ruins);
    ship.x = ruins.x + 140; ship.y = ruins.y - 90;
    state.cam.x = ship.x; state.cam.y = ship.y;
    drawChartNow();
    hud.showChart();
  } else if (shot === 'discovery') {
    stageProgress();
    surveySiteInstant(ruins);
    ship.x = ruins.x - ruins.radius - 55;
    ship.y = ruins.y + 20;
    ship.angle = 0.2;
    state.cam.x = ship.x + 100; state.cam.y = ship.y;
    state.cam.zoom = 0.95;
    hud.setPrompt('');
    hud.showDiscovery(ruins);
    state.mode = 'discovery';
  } else if (shot === 'end') {
    let t = 84;
    for (const s of world.sites) if (!s.home) { state.elapsed = t; t += 67; surveySiteInstant(s); }
    ship.fuel = 37; ship.hull = 81;
    state.elapsed = 754;
    state.cam.x = ship.x; state.cam.y = ship.y;
    endGame(true, 'The Reach is charted', 'Every site surveyed, every light named. The Meridian Survey Service stamps your chart COMPLETE — and somewhere out there, the Far Lantern still burns for the next cartographer.');
  }
}
