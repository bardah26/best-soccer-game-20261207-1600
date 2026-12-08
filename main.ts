// Monsoon Derby — Make.fun entrypoint (program/v1).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Standard library only, Node 22+.
// Deterministic: the copy is a plain file copy in directory order, no
// timestamps are written anywhere, and the output directory itself is
// never deleted — only its contents are cleared before the copy, so two
// runs into two different directories write byte-identical bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's own caps: only text_max_bytes shapes the dossier bytes;
// the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Clear the contents of a directory without deleting the directory
// itself (the grader owns /output; deleting it would break the run).
function clearContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

// A short pre-flight check of our own, so a local run names the problem
// instead of failing silently inside buildDossier.
function preflight(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, "game");
  if (!existsSync(join(gameDir, "index.html"))) {
    problems.push("game/index.html is missing");
  }
  const shotsDir = join(here, "screenshots");
  if (!existsSync(shotsDir)) {
    problems.push("screenshots/ is missing");
  } else {
    const shots = readdirSync(shotsDir)
      .filter((n) => !n.startsWith("."))
      .sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    }
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) {
        problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      }
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name} has an invalid name`);
      }
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  console.error("main.ts: entry is not ready:");
  for (const p of problems) console.error(`  ${p}`);
  process.exitCode = 1;
} else {
  clearContents(out);
  cpSync(join(here, "game"), join(out, "game"), { recursive: true });
  mkdirSync(join(out, "screenshots"), { recursive: true });
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });

  try {
    writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
    const gameCount = readdirSync(join(out, "game")).length;
    const shotCount = readdirSync(join(out, "screenshots")).length;
    console.log(
      `Monsoon Derby: ${gameCount} top-level game entries, ${shotCount} screenshots -> ${out}`,
    );
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
