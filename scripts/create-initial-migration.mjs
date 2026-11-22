import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
const folder = "packages/database/migrations/202611210001_initial";
if (existsSync(folder + "/migration.sql"))
  throw new Error("Migration existante");
const result = spawnSync(
  process.execPath,
  [
    "node_modules/prisma/build/index.js",
    "migrate",
    "diff",
    "--from-empty",
    "--to-schema-datamodel",
    "packages/database/schema.prisma",
    "--script",
  ],
  { encoding: "utf8" },
);
if (result.status) {
  console.error(result.stderr);
  process.exit(1);
}
mkdirSync(folder, { recursive: true });
const checks = `
-- Database invariants, also enforced if a future service bypasses application checks.
ALTER TABLE "StockBatch" ADD CONSTRAINT "batch_nonnegative" CHECK ("quantity" >= 0 AND "receivedQuantity" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "product_nonnegative" CHECK ("price" >= 0 AND "purchasePrice" >= 0 AND "minStock" >= 0);
ALTER TABLE "SaleItem" ADD CONSTRAINT "sale_item_positive" CHECK ("quantity" > 0 AND "unitPrice" >= 0);
ALTER TABLE "SaleItemBatch" ADD CONSTRAINT "allocation_positive" CHECK ("quantity" > 0);
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "order_item_positive" CHECK ("quantity" > 0);
ALTER TABLE "Sale" ADD CONSTRAINT "sale_total_nonnegative" CHECK ("total" >= 0);
`;
writeFileSync(folder + "/migration.sql", result.stdout + checks);
writeFileSync(
  "packages/database/migrations/migration_lock.toml",
  'provider = "postgresql"\n',
);
console.log("Migration initiale générée avec contraintes SQL.");
