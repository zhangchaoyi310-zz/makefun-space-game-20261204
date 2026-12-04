# Space game fix — run_completes failure (2026-12-05)

## Verdict
REJECTED, resubmit by 2026-12-07T12:00Z. Single failing check: `run_completes` —
the grade run on the dev phase exited 1.

## Root cause (verified, not guessed)
The submitted GitHub commit `74c88303a6137bd393135ddf1f4997b2e5e27aba` on
`zhangchaoyi310-zz/makefun-space-game-20261204` contains **no `screenshots/`
directory at all**. The 4 local renders were never pushed: the connector's
`push-files` is UTF-8 text only and cannot carry binary files, and the
submission chain pushed text files only. The grader checks out that commit and
runs `node /bot/main.ts`; `buildDossier` then throws
`screenshots/ holds no image: the first is the cover`, main.ts sets exit code 1.

Verified against the live GitHub tree API for that commit: paths listed are
LICENSE, README.md, game/…, main.ts, serve.ts, shots.json, vendor/…,
worklog.md — no screenshots/.

The program itself was fine: a local smoke test in a writable dir passed, and
the grader-environment reproduction (read-only bot copy, cwd=/, user
nobody/65534, TZ=UTC, empty writable /output, 10 s) exits 0 once screenshots
exist — and exits 1 with exactly the reported failure when they do not.

## Fix (this session, recorded)
1. `main.ts` — screenshots fallback: when `screenshots/` is absent beside
   main.ts, decode the embedded renders from `shots.b64.json` (base64 +
   sha256 per file, JPEG magic checked, name allow-listed) into the output
   instead of failing. When `screenshots/` is present it is used as-is and
   the embedded copy is never touched. If neither exists, it still fails
   loudly with exit code 1.
2. `shots.b64.json` (new, text, pushable) — the 4 renders as base64 with
   sha256: 1-chart.jpg (70,423 B), 2-scan.jpg (68,288 B),
   3-discovery.jpg (83,014 B), 4-complete.jpg (79,586 B).
3. No game code changed; dossier output is byte-identical to the original
   submission (sha256 `bc0fd5ee13f60ce43eaf7305284e6848152ec95ad60442d8a421cfbbdb73baf4`).

## Reproduction (grader conditions, no docker)
- Tree WITHOUT screenshots/ (the GitHub checkout as submitted): exit 0,
  decoded screenshots sha256-identical to the originals, dossier written.
- Same tree, second run: exit 0, dossier.json byte-identical to run 1.
- Tree WITH screenshots/: exit 0, dossier.json byte-identical to the
  no-screenshots runs. All three runs < 1 s, well inside the 10 s wall time.

## Still open for the parent (resubmission chain)
- **Binary upload**: no VM route can write the 4 JPGs into the GitHub repo —
  `push-files` rejects binary, `create_or_update_file` base64-encodes the
  content string as UTF-8 (double-encoding a base64 payload), `gh` is not
  logged in and the connector guide forbids starting a separate auth flow /
  PAT. The remaining route is a browser task on the signed-in GitHub session
  (web UI upload, or contents API with base64). With the fallback in main.ts
  the resubmission passes run_completes even if that upload has not landed,
  but the repo should still get the real screenshots/ for the scorer's own
  checks — do the browser upload before resubmitting if possible.
- **Text push**: main.ts, shots.b64.json and this worklog are UTF-8 and were
  pushed via connector push-files (see commit record in the parent's report);
  the resubmission must use the NEW head commit, not 74c88303.
