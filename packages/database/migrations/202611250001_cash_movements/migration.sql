ALTER TABLE "CashSession"
ADD COLUMN "cashIn" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "cashOut" DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TABLE "CashMovement" (
  "id" UUID NOT NULL,
  "sessionId" UUID NOT NULL,
  "idempotencyKey" UUID NOT NULL,
  "requestHash" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "reason" TEXT NOT NULL,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashMovement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CashMovement_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CashSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CashMovement_createdBy_fk" FOREIGN KEY ("createdBy") REFERENCES "User"("id"),
  CONSTRAINT "CashMovement_positive" CHECK ("amount" > 0),
  CONSTRAINT "CashMovement_kind" CHECK ("kind" IN ('IN', 'OUT')),
  CONSTRAINT "CashMovement_reason" CHECK (length(btrim("reason")) BETWEEN 5 AND 500)
);
CREATE UNIQUE INDEX "CashMovement_idempotencyKey_key" ON "CashMovement"("idempotencyKey");
CREATE INDEX "CashMovement_sessionId_createdAt_idx" ON "CashMovement"("sessionId", "createdAt");
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_movements_nonnegative" CHECK ("cashIn" >= 0 AND "cashOut" >= 0);
