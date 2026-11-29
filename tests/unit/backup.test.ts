import { describe, it, expect } from "vitest";
import { randomBytes } from "node:crypto";
// @ts-expect-error JavaScript operational helper, exercised directly.
import { encryptBackup, decryptBackup } from "../../scripts/backup-crypto.mjs";
describe("sauvegarde chiffrée authentifiée", () => {
  it("restaure les caractères et refuse mauvaise clé ou contenu altéré", () => {
    const key = randomBytes(32).toString("hex");
    const content = JSON.stringify({ name: "صيدلية Démo", amount: "12.35" });
    const encrypted = encryptBackup(content, key);
    expect(encrypted.toString()).not.toContain(content);
    expect(decryptBackup(encrypted, key)).toBe(content);
    expect(() =>
      decryptBackup(encrypted, randomBytes(32).toString("hex")),
    ).toThrow();
    encrypted[encrypted.length - 1] ^= 1;
    expect(() => decryptBackup(encrypted, key)).toThrow();
    expect(() => encryptBackup(content, "short")).toThrow();
  });
});
