// Veröffentlicht dasselbe Programm zusätzlich als öffentlichen Worker "ftg-portal".
// Workers Builds setzt WRANGLER_CI_OVERRIDE_NAME und würde den Namen sonst auf den
// Büro-Worker zurückbiegen; deshalb wird die Variable hier gezielt entfernt.
import { spawnSync } from "node:child_process";
const env = { ...process.env };
for (const key of Object.keys(env)) if (key.startsWith("WRANGLER_CI_")) delete env[key];
const run = spawnSync("wrangler", ["deploy", "--name", "ftg-portal"], { stdio: "inherit", env, shell: process.platform === "win32" });
process.exit(run.status ?? 1);
