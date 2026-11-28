DROP INDEX "PurchaseReceipt_orderId_key";
ALTER TABLE "PurchaseReceipt" ADD COLUMN "idempotencyKey" UUID,
ADD COLUMN "requestHash" TEXT, ADD COLUMN "createdBy" UUID;
CREATE UNIQUE INDEX "PurchaseReceipt_idempotencyKey_key" ON "PurchaseReceipt"("idempotencyKey");
CREATE INDEX "PurchaseReceipt_orderId_idx" ON "PurchaseReceipt"("orderId");
ALTER TABLE "PurchaseReceipt" ADD CONSTRAINT "PurchaseReceipt_createdBy_fk" FOREIGN KEY ("createdBy") REFERENCES "User"("id");
