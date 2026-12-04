// Starward Survey's hand-in program (Node 22, standard library only).
//
// The game itself is this directory's game/ folder: plain static files a desktop
// browser plays offline (game/index.html and its ES modules, no library, no
// network). This program hands it in: it copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there with
// buildDossier from the vendored make.fun library — the summary the judge reads.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice into two directories and diff them before submitting: the two
// runs must write byte-identical output, dossier included.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as this bounty states them: the dossier's text is capped,
// at most 4 screenshots of at most 256 KiB, and game/ holds at most 993 entries
// and 48 MiB with no path over 1,000 bytes. buildDossier refuses anything over.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so a local run is where a
  // refusal is read: say what was refused and stop with a failing exit code.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
