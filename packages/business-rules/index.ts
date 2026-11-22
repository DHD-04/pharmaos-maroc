export function cents(value: string | number): number {
  const s = String(value);
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s))
    throw new Error("Montant invalide (2 décimales maximum)");
  const [whole, fraction = ""] = s.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function money(value: number): string {
  if (!Number.isSafeInteger(value)) throw new Error("Montant hors limites");
  return (value / 100).toFixed(2);
}
export function fefo<
  T extends { id: string; quantity: number; expiresAt: Date },
>(batches: T[], quantity: number, now = new Date()) {
  let remaining = quantity;
  const allocations: { batchId: string; quantity: number }[] = [];
  for (const b of [...batches]
    .filter((b) => b.expiresAt > now && b.quantity > 0)
    .sort(
      (a, b) =>
        a.expiresAt.getTime() - b.expiresAt.getTime() ||
        a.id.localeCompare(b.id),
    )) {
    const take = Math.min(remaining, b.quantity);
    if (take) allocations.push({ batchId: b.id, quantity: take });
    remaining -= take;
    if (!remaining) break;
  }
  if (remaining) throw new Error("Stock valide insuffisant");
  return allocations;
}
