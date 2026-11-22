import "dotenv/config";
import { spawnSync } from "node:child_process";
const url = new URL(process.env.DATABASE_URL);
url.pathname = "/pharmaos_test";
const migration = spawnSync(
  process.execPath,
  ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  { stdio: "inherit", env: { ...process.env, DATABASE_URL: url.toString() } },
);
if (migration.status) process.exit(migration.status);
const tests = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", "run"],
  { stdio: "inherit", env: process.env },
);
process.exit(tests.status ?? 1);
