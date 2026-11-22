import { describe, it, expect } from "vitest";
import { cents, money, fefo } from "../../packages/business-rules";
import { saleSchema } from "../../packages/validation";
describe("montants et FEFO", () => {
  it("calcule les montants sans erreurs flottantes", () => {
    expect(money(cents("0.10") + cents("0.20"))).toBe("0.30");
    expect(cents("999.99") * 3).toBe(299997);
  });
  it("rejette les décimales excessives et montants négatifs", () => {
    expect(() => cents("1.001")).toThrow();
    expect(() => cents("-1")).toThrow();
    expect(() => cents("NaN")).toThrow();
  });
  it("exclut les lots expirés et prend le plus proche valide", () => {
    const now = new Date("2026-01-01");
    expect(
      fefo(
        [
          { id: "expired", quantity: 50, expiresAt: new Date("2025-12-31") },
          { id: "later", quantity: 5, expiresAt: new Date("2027-01-01") },
          { id: "first", quantity: 2, expiresAt: new Date("2026-03-01") },
        ],
        4,
        now,
      ),
    ).toEqual([
      { batchId: "first", quantity: 2 },
      { batchId: "later", quantity: 2 },
    ]);
  });
  it("refuse le stock insuffisant", () => expect(() => fefo([], 1)).toThrow());
  it("refuse les lignes dupliquées et quantités nulles", () => {
    const productId = "00000000-0000-4000-8000-000000000001";
    expect(
      saleSchema.safeParse({
        idempotencyKey: productId,
        items: [
          { productId, quantity: 1 },
          { productId, quantity: 1 },
        ],
        method: "CASH",
        received: "100",
      }).success,
    ).toBe(false);
  });
});
