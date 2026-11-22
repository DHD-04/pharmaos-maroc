import { existsSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
let directory = process.cwd();
while (!existsSync(path.join(directory, "pnpm-workspace.yaml"))) {
  const parent = path.dirname(directory);
  if (parent === directory)
    throw new Error("Lancer depuis le monorepo PharmaOS");
  directory = parent;
}
dotenv.config({ path: path.join(directory, ".env"), quiet: true });
process.env.PHARMAOS_ROOT = directory;
