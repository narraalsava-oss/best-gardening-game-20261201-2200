// Moonpetal Acres — the hand-in program for the best gardening game bounty.
// Node 22, standard library only. It copies game/ and screenshots/ from beside
// this file to /output (or $MAKEFUN_OUTPUT_DIR) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, which is the summary
// the judge reads. Run it locally first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, from the kit's gate: game/ at most 993 entries and
// 48 MiB, index.html at most 1 MiB, screenshots at most 4 files of 256 KiB,
// and the dossier text at most 160 KiB. buildDossier refuses anything over.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  // The gate refuses an entry with no screenshots, so fail loudly here
  // instead of handing in a dossier the scorer would reject.
  if (!existsSync(join(here, 'screenshots'))) {
    console.error('main.ts: screenshots/ is missing — take 3 or 4 screenshots of the game first');
    process.exitCode = 1;
    return;
  }
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  console.log(`main.ts: wrote ${out}/game, ${out}/screenshots and ${out}/dossier.json`);
}

handIn();
