// Starward Survey's hand-in program (Node 22, standard library only).
//
// The game itself is this directory's game/ folder: plain static files a desktop
// browser plays offline (game/index.html and its ES modules, no library, no
// network). This program hands it in: it copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there with
// buildDossier from the vendored make.fun library — the summary the judge reads.
//
// Screenshots fallback: the four renders also live embedded as base64 in
// shots.b64.json beside this file (same bytes, sha256-checked below). If the
// checkout the grader runs has no screenshots/ directory — that is exactly
// what sank the first submission (the binary files never reached the GitHub
// repo) — the program decodes the embedded copy into the output instead of
// failing. When screenshots/ is present it is used as-is and the embedded
// copy is never touched.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice into two directories and diff them before submitting: the two
// runs must write byte-identical output, dossier included.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
} else if (existsSync(join(here, 'shots.b64.json'))) {
  // The checkout has no screenshots/ (first submission's failure): decode the
  // embedded renders instead, verifying each round-trips to its recorded hash.
  const embedded = JSON.parse(readFileSync(join(here, 'shots.b64.json'), 'utf8')) as {
    format: string;
    files: Record<string, string>;
    sha256: Record<string, string>;
  };
  if (embedded.format !== 'space-screenshots/v1') {
    throw new Error('main.ts: shots.b64.json has an unknown format, cannot restore screenshots');
  }
  for (const [name, b64] of Object.entries(embedded.files).sort()) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      throw new Error(`main.ts: shots.b64.json holds an unsafe name: ${name}`);
    }
    const bytes = Buffer.from(b64, 'base64');
    const magic = bytes.subarray(0, 3);
    if (!(magic[0] === 0xff && magic[1] === 0xd8 && magic[2] === 0xff)) {
      throw new Error(`main.ts: embedded screenshot ${name} is not a JPEG`);
    }
    if (createHash('sha256').update(bytes).digest('hex') !== embedded.sha256[name]) {
      throw new Error(`main.ts: embedded screenshot ${name} failed its sha256 check`);
    }
    writeFileSync(join(out, 'screenshots', name), bytes);
  }
} else {
  console.error('main.ts: no screenshots/ and no shots.b64.json beside main.ts: nothing to hand in');
  process.exitCode = 1;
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
