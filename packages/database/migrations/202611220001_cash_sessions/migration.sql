-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "cashSessionId" UUID;

-- AlterTable
ALTER TABLE "CashSession" ADD COLUMN     "cardSales" DECIMAL(12,2),
ADD COLUMN     "cashSales" DECIMAL(12,2),
ADD COLUMN     "closeReason" TEXT,
ADD COLUMN     "closedBy" UUID,
ADD COLUMN     "closingHash" TEXT,
ADD COLUMN     "countedAmount" DECIMAL(12,2),
ADD COLUMN     "difference" DECIMAL(12,2),
ADD COLUMN     "expectedAmount" DECIMAL(12,2),
ADD COLUMN     "openedBy" UUID,
ADD COLUMN     "openingAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "openingHash" TEXT,
ADD COLUMN     "openingKey" UUID NOT NULL DEFAULT gen_random_uuid(),
ADD COLUMN     "refundDue" DECIMAL(12,2);

-- CreateIndex
CREATE INDEX "Sale_cashSessionId_idx" ON "Sale"("cashSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "CashSession_openingKey_key" ON "CashSession"("openingKey");

-- CreateIndex
CREATE INDEX "CashSession_registerId_openedAt_idx" ON "CashSession"("registerId", "openedAt");

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_cashSessionId_fkey" FOREIGN KEY ("cashSessionId") REFERENCES "CashSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashRegister" ADD CONSTRAINT "CashRegister_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One active session per physical register. Historical sales remain unassigned.
CREATE UNIQUE INDEX "CashSession_one_open_per_register" ON "CashSession" ("registerId") WHERE "closedAt" IS NULL;
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_nonnegative" CHECK ("openingAmount">=0 AND ("countedAmount" IS NULL OR "countedAmount">=0) AND ("expectedAmount" IS NULL OR "expectedAmount">=0));
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_difference_consistent" CHECK ("difference" IS NULL OR "difference" = "countedAmount" - "expectedAmount");
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_openedBy_fk" FOREIGN KEY ("openedBy") REFERENCES "User"("id");
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_closedBy_fk" FOREIGN KEY ("closedBy") REFERENCES "User"("id");
