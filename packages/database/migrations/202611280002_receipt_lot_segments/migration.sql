-- Each delivery retains its own stock segment and receipt reference.
DROP INDEX "StockBatch_productId_number_key";
CREATE INDEX "StockBatch_productId_number_idx" ON "StockBatch"("productId", "number");
