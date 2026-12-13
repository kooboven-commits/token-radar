// Token Radar, a token-radar-01 entry (Node 22, standard library only).
//
// Reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), scores every pre-token
// protocol with lib/model.ts, writes the ranked board to /output/board.json, writes /output/data.js,
// copies dashboard/ and screenshots/ to /output, and writes /output/dossier.json via vendor/makefun-board.ts.
//
// dashboard/a-model.js and dashboard/b-farm.js are the exact files lib/model.ts runs to write board.json,
// so the browser recomputes every implied value, range, peer-odds figure and farm plan from the same code.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const DOSSIER_MAX_BYTES = 1_572_864;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy a directory's regular files into `to`, its subdirectories included, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (statSync(path).isDirectory()) copied.push(...copyFiles(path, join(to, name)).map((f) => `${name}/${f}`));
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const pages = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3 || shots.length > SCREENSHOT_CAPS.max) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3 or 4\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
const dossierBytes = buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } });
if (dossierBytes.length > DOSSIER_MAX_BYTES) {
  process.stderr.write(`token radar: dossier.json is ${dossierBytes.length} bytes, over the ${DOSSIER_MAX_BYTES} byte (1.5 MiB) gate limit\n`);
  process.exit(1);
}
const dossierDoc = JSON.parse(Buffer.from(dossierBytes).toString('utf8')) as { text?: unknown };
const dossierText = typeof dossierDoc.text === 'string' ? dossierDoc.text : '';
const textBytes = Buffer.byteLength(dossierText, 'utf8');
if (dossierText.includes('[Cut at ') || textBytes > TEXT_MAX_BYTES) {
  process.stderr.write(`token radar: dossier source text was truncated (${textBytes} of ${TEXT_MAX_BYTES} bytes); shrink dashboard/ before shipping\n`);
  process.exit(1);
}
writeFileSync(join(out, 'dossier.json'), dossierBytes);

const C = radar.counts, O = radar.odds_cv;
process.stdout.write(
  `token radar: ${C.protocols} protocols = ${C.ranked} ranked + ${C.live} with a token on record + ${C.product} house-rule products; ${C.watchlist_covered}/${C.watchlist} watchlist, ${C.clean} clean, ${C.flagged} flagged (${C.family} family, ${C.pegged} pegged, ${C.chain_native} chain-native, ${C.wrapper} wrapper, ${C.parent} parent)\n` +
    `token radar: token-on-record odds ${O.reps}x${O.folds} CV on ${O.peers} peers: AUC ${O.auc} (sd ${O.auc_sd}), Brier ${O.brier} vs ${O.brier_base} base, ECE ${O.ece}\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${pages.length} files, ${textBytes}/${TEXT_MAX_BYTES} dossier text bytes), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')} (${dossierBytes.length}/${DOSSIER_MAX_BYTES} bytes)\n`,
);
