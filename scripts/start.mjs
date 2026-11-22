import "dotenv/config";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { createInterface } from "node:readline";
if (!existsSync(".env") || !existsSync("apps/admin-web/dist/index.html"))
  throw new Error(
    "Suivre docs/INSTALLATION.md : configuration et build requis.",
  );
const children = [];
let stopping = false;
let ownsPostgres = false;
function launch(args) {
  const p = spawn(process.execPath, args, {
    stdio: "inherit",
    env: process.env,
  });
  children.push(p);
  p.on("exit", (code) => {
    if (!stopping) {
      console.error("Service arrêté, code :", code);
      stop();
    }
  });
  return p;
}
async function stop() {
  if (stopping) return;
  stopping = true;
  if (ownsPostgres) {
    const require = createRequire(import.meta.url);
    const platform =
      process.platform === "win32"
        ? "windows-x64"
        : `${process.platform}-${process.arch}`;
    const modulePath = require.resolve("@embedded-postgres/" + platform, {
      paths: [path.dirname(require.resolve("embedded-postgres"))],
    });
    const executable = path.resolve(
      path.dirname(modulePath),
      "../native/bin/pg_ctl" + (process.platform === "win32" ? ".exe" : ""),
    );
    const result = spawnSync(
      executable,
      ["-D", path.resolve(".runtime/postgres"), "-m", "fast", "stop"],
      { stdio: "inherit" },
    );
    if (result.error || result.status !== 0)
      console.error(
        "Vérifier l’arrêt PostgreSQL :",
        result.error?.message || result.status,
      );
  }
  for (const p of children.reverse()) p.kill("SIGTERM");
  setTimeout(() => process.exit(0), 1000);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
if (process.env.PHARMAOS_EXTERNAL_DB !== "true") {
  if (existsSync(".runtime/postgres/postmaster.pid"))
    throw new Error(
      "PostgreSQL de ce projet semble déjà actif. Ne pas lancer deux instances ; vérifier son état ou utiliser PHARMAOS_EXTERNAL_DB=true.",
    );
  ownsPostgres = true;
  const pg = launch(["scripts/postgres.mjs"]);
  for (let i = 0; i < 60; i++) {
    if (pg.exitCode !== null) throw new Error("PostgreSQL a échoué");
    try {
      const { PrismaClient } = await import("@prisma/client");
      const db = new PrismaClient();
      try {
        await db.$queryRaw`SELECT 1`;
        break;
      } finally {
        await db.$disconnect();
      }
    } catch {
      if (i === 59) throw new Error("PostgreSQL indisponible");
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}
launch(["--import", "tsx", "apps/cloud-api/src/main.ts"]);
launch(["--import", "tsx", "apps/local-api/src/main.ts"]);
console.log(
  "PharmaOS : http://127.0.0.1:4310 — Q puis Entrée arrête proprement les services.",
);
createInterface({ input: process.stdin }).on("line", (line) => {
  if (line.trim().toLowerCase() === "q") void stop();
});
