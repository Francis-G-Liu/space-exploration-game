// Starlight Cartographer — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader; MAKEFUN_OUTPUT_DIR stands in for it locally) and
// writes dossier.json there with the vendored make.fun library, so the judge
// reads exactly the game and screenshots in this repository.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree(join(repoDir, 'game'), join(outDir, 'game'));
copyTree(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));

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
