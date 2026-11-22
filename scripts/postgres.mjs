import "dotenv/config";
import EmbeddedPostgres from "embedded-postgres";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
if (!process.env.POSTGRES_PASSWORD)
  throw new Error("Exécuter node scripts/setup-env.mjs");
const databaseDir = path.resolve(".runtime/postgres");
mkdirSync(".runtime", { recursive: true });
const pg = new EmbeddedPostgres({
  databaseDir,
  user: "pharmaos",
  password: process.env.POSTGRES_PASSWORD,
  port: 55432,
  persistent: true,
  authMethod: "scram-sha-256",
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
});
if (!existsSync(path.join(databaseDir, "PG_VERSION"))) await pg.initialise();
await pg.start();
const client = pg.getPgClient("postgres", "127.0.0.1");
await client.connect();
for (const name of ["pharmaos_local", "pharmaos_cloud", "pharmaos_test"]) {
  const found = await client.query(
    "SELECT 1 FROM pg_database WHERE datname=$1",
    [name],
  );
  if (!found.rowCount) await client.query("CREATE DATABASE " + name);
}
await client.end();
console.log("PostgreSQL prêt sur 127.0.0.1:55432 (local, cloud, test).");
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await pg.stop();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60000);
