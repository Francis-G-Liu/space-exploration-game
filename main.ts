// Starlight Cartographer — the hand-in program (Node 22, stdlib only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory (/output under the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there with the vendored make.fun library, so the
// judge reads exactly the game and screenshots committed here.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

// Fail fast with a plain-language fix when the hand-in is malformed,
// instead of leaving the maker to decode a dossier refusal.
function checkHandIn(): void {
  const shotsDir = join(repoDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name) && !name.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > 4) {
    console.error(`main.ts: screenshots/ must hold 3 or 4 PNG/JPEG renders (found ${shots.length}).`);
    console.error('Retake the portraits with the shot harness, then run main.ts again.');
    process.exitCode = 1;
    return;
  }
  if (!existsSync(join(repoDir, 'game', 'index.html'))) {
    console.error('main.ts: game/index.html is missing — the game cannot be handed in.');
    process.exitCode = 1;
  }
}

checkHandIn();
if (process.exitCode) process.exit(process.exitCode);

mkdirSync(outDir, { recursive: true });
stageTree(join(repoDir, 'game'), join(outDir, 'game'));
stageTree(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));

// The gate's caps: dossier text budget, screenshot count/size, and the
// game tree's file-count, total-size and path-length limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    console.error('Fix the named file or cap, then run main.ts again locally to re-check.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
