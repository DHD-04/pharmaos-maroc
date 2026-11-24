import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
const dir = "packages/database/migrations/202611220001_cash_sessions";
if (existsSync(dir + "/migration.sql"))
  throw new Error("Migration déjà présente");
const r = spawnSync(
  process.execPath,
  [
    "node_modules/prisma/build/index.js",
    "migrate",
    "diff",
    "--from-schema-datamodel",
    ".runtime/schema-before-cash.prisma",
    "--to-schema-datamodel",
    "packages/database/schema.prisma",
    "--script",
  ],
  { encoding: "utf8" },
);
if (r.error || r.status !== 0) throw new Error(r.stderr || String(r.error));
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + "/migration.sql",
  r.stdout.replace(
    '"openingKey" UUID NOT NULL',
    '"openingKey" UUID NOT NULL DEFAULT gen_random_uuid()',
  ) +
    `
-- One active session per physical register. Historical sales remain unassigned.
CREATE UNIQUE INDEX "CashSession_one_open_per_register" ON "CashSession" ("registerId") WHERE "closedAt" IS NULL;
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_nonnegative" CHECK ("openingAmount">=0 AND ("countedAmount" IS NULL OR "countedAmount">=0) AND ("expectedAmount" IS NULL OR "expectedAmount">=0));
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_difference_consistent" CHECK ("difference" IS NULL OR "difference" = "countedAmount" - "expectedAmount");
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_openedBy_fk" FOREIGN KEY ("openedBy") REFERENCES "User"("id");
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_closedBy_fk" FOREIGN KEY ("closedBy") REFERENCES "User"("id");
`,
);
console.log("Migration caisse générée.");
