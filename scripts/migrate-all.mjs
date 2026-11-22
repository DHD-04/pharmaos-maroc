import "dotenv/config";
import { spawnSync } from "node:child_process";
for (const variable of ["DATABASE_URL", "CLOUD_DATABASE_URL"]) {
  if (!process.env[variable]) throw new Error(variable + " absent");
  const r = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: process.env[variable] },
    },
  );
  if (r.status) process.exit(r.status);
}
