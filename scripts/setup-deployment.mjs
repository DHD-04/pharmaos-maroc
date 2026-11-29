import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
const file = ".runtime/deployment.env";
if (existsSync(file))
  throw Error("Configuration déjà présente : aucun écrasement");
mkdirSync(".runtime", { recursive: true });
writeFileSync(
  file,
  [
    "PHARMACY_ID=" + randomUUID(),
    "PHARMACY_NAME=Pharmacie à configurer",
    "PHARMAOS_HOSTNAME=pharmaos.localhost",
    "LAN_IP=127.0.0.1",
    "POSTGRES_PASSWORD=" + randomBytes(24).toString("hex"),
    "SYNC_TOKEN=" + randomBytes(32).toString("hex"),
    "INITIAL_ADMIN_EMAIL=admin@example.invalid",
    "INITIAL_ADMIN_PASSWORD=" + randomBytes(24).toString("base64url"),
    "BACKUP_ENCRYPTION_KEY=" + randomBytes(32).toString("hex"),
    "BACKUP_HOST_DIR=./.runtime/external-backups",
  ].join("\n") + "\n",
  { mode: 0o600 },
);
console.log(
  "Configuration privée créée dans " +
    file +
    ". Renseigner nom, e-mail, DNS/IP et chemin absolu de sauvegarde externe avant déploiement.",
);
