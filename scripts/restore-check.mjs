import "dotenv/config";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { decryptBackup } from "./backup-crypto.mjs";
const directory = process.env.BACKUP_DIR || ".runtime/backups";
const latest = readdirSync(directory)
  .filter((f) => f.endsWith(".json") || f.endsWith(".json.enc"))
  .sort(
    (a, b) =>
      statSync(path.join(directory, b)).mtimeMs -
      statSync(path.join(directory, a)).mtimeMs,
  )[0];
if (!latest) throw new Error("Sauvegarde logique absente");
const file = path.join(directory, latest);
const data = readFileSync(file);
if (
  createHash("sha256").update(data).digest("hex") !==
  readFileSync(file + ".sha256", "utf8")
)
  throw new Error("Empreinte de sauvegarde incorrecte");
const serialized = file.endsWith(".enc")
  ? decryptBackup(data, process.env.BACKUP_ENCRYPTION_KEY)
  : data.toString("utf8");
const backup = JSON.parse(serialized);
if (backup.format !== "pharmaos-logical-v1") throw new Error("Format inconnu");
const migrations = readdirSync("packages/database/migrations").filter((n) =>
  /^\d/.test(n),
);
if (JSON.stringify(migrations) !== JSON.stringify(backup.migrations))
  throw new Error("Versions de schéma différentes");
const source = new PrismaClient();
const database = "pharmaos_restore_" + Date.now();
await source.$executeRawUnsafe("CREATE DATABASE " + database);
await source.$disconnect();
const u = new URL(process.env.DATABASE_URL);
u.pathname = "/" + database;
const migration = spawnSync(
  process.execPath,
  ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  { stdio: "inherit", env: { ...process.env, DATABASE_URL: u.toString() } },
);
if (migration.error) throw migration.error;
if (migration.status !== 0) throw new Error("Échec migration restauration");
const restored = new PrismaClient({ datasourceUrl: u.toString() });
const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
try {
  const dependencies =
    await restored.$queryRaw`SELECT cl.relname AS child, pa.relname AS parent FROM pg_constraint c JOIN pg_class cl ON c.conrelid=cl.oid JOIN pg_class pa ON c.confrelid=pa.oid WHERE c.contype='f'`;
  const remaining = [...backup.tables];
  const ordered = [];
  while (remaining.length) {
    const index = remaining.findIndex(
      (t) =>
        !dependencies.some(
          (d) =>
            d.child === t.name && remaining.some((p) => p.name === d.parent),
        ),
    );
    if (index < 0) throw new Error("Cycle de dépendances");
    ordered.push(...remaining.splice(index, 1));
  }
  const known =
    await restored.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  if (
    known.length !== ordered.length ||
    ordered.some((t) => !known.some((k) => k.tablename === t.name))
  )
    throw new Error("Tables inattendues");
  await restored.$transaction(
    async (tx) => {
      for (const table of ordered)
        if (table.rows.length)
          await tx.$executeRawUnsafe(
            "INSERT INTO " +
              quote(table.name) +
              " SELECT * FROM json_populate_recordset(NULL::" +
              quote(table.name) +
              ", $1::json)",
            JSON.stringify(table.rows),
          );
      const seqs =
        await tx.$queryRaw`SELECT table_name,column_name,pg_get_serial_sequence(quote_ident(table_name),column_name) AS seq FROM information_schema.columns WHERE table_schema='public' AND (column_default LIKE 'nextval%' OR is_identity='YES')`;
      for (const s of seqs)
        if (s.seq)
          await tx.$executeRawUnsafe(
            "SELECT setval($1::regclass, GREATEST(COALESCE((SELECT MAX(" +
              quote(s.column_name) +
              ") FROM " +
              quote(s.table_name) +
              "),0),1), EXISTS(SELECT 1 FROM " +
              quote(s.table_name) +
              "))",
            s.seq,
          );
    },
    { timeout: 60000 },
  );
  let count = 0;
  const stringify = (x) =>
    JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  const canonical = (rows) =>
    stringify(
      rows
        .map((r) =>
          Object.fromEntries(
            Object.entries(r).sort(([a], [b]) => a.localeCompare(b)),
          ),
        )
        .sort((a, b) => stringify(a).localeCompare(stringify(b))),
    );
  for (const table of ordered) {
    const rows = await restored.$queryRawUnsafe(
      "SELECT * FROM " + quote(table.name),
    );
    if (canonical(rows) !== canonical(table.rows))
      throw new Error("Contenu restauré différent : " + table.name);
    count += rows.length;
  }
  console.log(
    JSON.stringify({
      database,
      tables: ordered.length,
      rows: count,
      restored: true,
      verified: "all rows compared with backup",
    }),
  );
} finally {
  await restored.$disconnect();
}
