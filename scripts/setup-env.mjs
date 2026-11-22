import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env"))
  throw new Error(".env existe déjà : aucune modification effectuée");
mkdirSync(".runtime", { recursive: true });
const password = randomBytes(24).toString("hex");
const seed = randomBytes(16).toString("base64url");
writeFileSync(
  ".env",
  `DATABASE_URL=postgresql://pharmaos:${password}@127.0.0.1:55432/pharmaos_local\nCLOUD_DATABASE_URL=postgresql://pharmaos:${password}@127.0.0.1:55432/pharmaos_cloud\nPOSTGRES_PASSWORD=${password}\nSEED_PASSWORD=${seed}\nSYNC_TOKEN=${randomBytes(32).toString("hex")}\nPHARMACY_ID=00000000-0000-4000-8000-000000000001\nPORT=4310\nCLOUD_PORT=4311\nCLOUD_URL=http://127.0.0.1:4311\nWEB_ORIGIN=http://localhost:5173\n`,
  { mode: 0o600 },
);
console.log(
  "Configuration privée créée dans .env. Mot de passe de démonstration : variable SEED_PASSWORD (non affichée).",
);
