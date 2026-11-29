-- CreateTable
CREATE TABLE "SaleReturn" (
    "id" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "requestHash" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "SaleReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReturnLine" (
    "id" UUID NOT NULL,
    "returnId" UUID NOT NULL,
    "allocationId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUARANTINED',
    "resolutionReason" TEXT,
    "resolvedBy" UUID,
    "resolvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ReturnLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefundSettlement" (
    "id" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "requestHash" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" TEXT NOT NULL,
    "cashMovementId" UUID,
    "externalReference" TEXT,
    "reason" TEXT NOT NULL,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefundSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SaleReturn_idempotencyKey_key" ON "SaleReturn"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SaleReturn_saleId_createdAt_idx" ON "SaleReturn"("saleId", "createdAt");

-- CreateIndex
CREATE INDEX "ReturnLine_allocationId_idx" ON "ReturnLine"("allocationId");

-- CreateIndex
CREATE UNIQUE INDEX "ReturnLine_returnId_allocationId_key" ON "ReturnLine"("returnId", "allocationId");

-- CreateIndex
CREATE UNIQUE INDEX "RefundSettlement_idempotencyKey_key" ON "RefundSettlement"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "RefundSettlement_cashMovementId_key" ON "RefundSettlement"("cashMovementId");

-- CreateIndex
CREATE INDEX "RefundSettlement_saleId_createdAt_idx" ON "RefundSettlement"("saleId", "createdAt");

-- AddForeignKey
ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "SaleReturn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "SaleItemBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundSettlement" ADD CONSTRAINT "RefundSettlement_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_amount_check" CHECK ("amount" >= 0);
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_quantity_check" CHECK ("quantity" > 0);
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_status_check" CHECK ("status" IN ('QUARANTINED','RESTOCKED','DISPOSED'));
ALTER TABLE "RefundSettlement" ADD CONSTRAINT "RefundSettlement_amount_check" CHECK ("amount" > 0);
ALTER TABLE "RefundSettlement" ADD CONSTRAINT "RefundSettlement_method_check" CHECK (("method"='CASH' AND "cashMovementId" IS NOT NULL) OR ("method"='CARD' AND "cashMovementId" IS NULL AND "externalReference" IS NOT NULL));
ALTER TABLE "RefundSettlement" ADD CONSTRAINT "RefundSettlement_movement_fk" FOREIGN KEY ("cashMovementId") REFERENCES "CashMovement"("id");
ALTER TABLE "RefundSettlement" ADD CONSTRAINT "RefundSettlement_user_fk" FOREIGN KEY ("createdBy") REFERENCES "User"("id");
ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_user_fk" FOREIGN KEY ("createdBy") REFERENCES "User"("id");
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_user_fk" FOREIGN KEY ("resolvedBy") REFERENCES "User"("id");
