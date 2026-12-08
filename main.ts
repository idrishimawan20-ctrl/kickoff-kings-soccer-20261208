// main.ts — hands in the Kickoff Kings soccer game (Node 22, stdlib only).
//
// It copies this repository's game/ and screenshots/ to /output (or to
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, so the judge can
// read the game from the dossier alone. Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for a game entry: the text budget shapes the dossier's
// bytes; the rest refuse an entry the gate would refuse (too many or too
// large screenshots, too many files or bytes under game/, a path too long).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry:\n${listProblems(out, caps)}`);
    console.error(`(buildDossier stopped at: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Walk the copied tree and name every problem buildDossier could refuse,
// one line each, so a local run shows all of them at once instead of
// stopping at the first.
function listProblems(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const shotDir = join(dir, 'screenshots');

  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const walk = (path: string, rel: string): void => {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`  dossier: ${rel || 'game/'} cannot be read`);
      return;
    }
    for (const item of items) {
      const childRel = rel ? `${rel}/${item.name}` : item.name;
      entries += 1;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
        problems.push(`  dossier cap: game/${childRel} is a path of ${Buffer.byteLength(childRel)} bytes (max ${caps.game_path_max_bytes ?? 1000})`);
      }
      const child = join(path, item.name);
      const st = lstatSync(child);
      if (st.isDirectory()) walk(child, childRel);
      else if (st.isFile()) {
        bytes += st.size;
        if (childRel === 'index.html') indexBytes = st.size;
      } else {
        problems.push(`  dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files only)`);
      }
    }
  };
  if (!existsSync(gameDir)) problems.push('  dossier: game/ is missing (it holds the static game files)');
  else walk(gameDir, '');
  if (entries > (caps.game_max_files ?? 993)) {
    problems.push(`  dossier cap: game/ has ${entries} files and directories (max ${caps.game_max_files ?? 993})`);
  }
  if (bytes > (caps.game_max_bytes ?? 50331648)) {
    problems.push(`  dossier cap: game/'s files come to ${bytes} bytes (max ${caps.game_max_bytes ?? 50331648})`);
  }
  if (indexBytes === -1) problems.push('  dossier: game/index.html is missing (the page a browser opens)');
  else if (indexBytes > 1024 * 1024) problems.push(`  dossier cap: game/index.html is ${indexBytes} bytes (max 1048576)`);

  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (!existsSync(shotDir)) {
    problems.push('  dossier: screenshots/ is missing (it holds your game screenshots)');
  } else {
    const shots = readdirSync(shotDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('  dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`  dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`  dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = lstatSync(join(shotDir, name)).size;
      if (size > maxShotBytes) problems.push(`  dossier cap: screenshots/${name} is ${size} bytes (max ${maxShotBytes})`);
    }
  }
  return problems.length > 0 ? problems : ['  dossier: (no problem found by the local walk; see buildDossier above)'];
}
