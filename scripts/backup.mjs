import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { encryptBackup } from "./backup-crypto.mjs";
const db = new PrismaClient();
const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
try {
  const snapshot = await db.$transaction(
    async (tx) => {
      const names =
        await tx.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename`;
      const result = [];
      for (const { tablename } of names)
        result.push({
          name: tablename,
          rows: await tx.$queryRawUnsafe("SELECT * FROM " + quote(tablename)),
        });
      const migrations =
        await tx.$queryRaw`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`;
      return {
        tables: result,
        migrations: migrations.map((m) => m.migration_name),
      };
    },
    { isolationLevel: "RepeatableRead", timeout: 60000 },
  );
  const backup = {
    format: "pharmaos-logical-v1",
    createdAt: new Date().toISOString(),
    ...snapshot,
  };
  const serialized = JSON.stringify(
    backup,
    (_key, value) => (typeof value === "bigint" ? value.toString() : value),
    2,
  );
  const directory = process.env.BACKUP_DIR || ".runtime/backups";
  mkdirSync(directory, { recursive: true });
  const encrypted = !!process.env.BACKUP_ENCRYPTION_KEY;
  const output = encrypted
    ? encryptBackup(serialized, process.env.BACKUP_ENCRYPTION_KEY)
    : Buffer.from(serialized);
  const file = path.resolve(
    directory +
      "/pharmaos-" +
      new Date().toISOString().replace(/[:.]/g, "-") +
      (encrypted ? ".json.enc" : ".json"),
  );
  writeFileSync(file, output, { mode: 0o600 });
  writeFileSync(
    file + ".sha256",
    createHash("sha256").update(output).digest("hex"),
  );
  console.log(
    "Sauvegarde logique écrite : " +
      file +
      " (" +
      snapshot.tables.reduce((n, t) => n + t.rows.length, 0) +
      " lignes).",
  );
} finally {
  await db.$disconnect();
}
