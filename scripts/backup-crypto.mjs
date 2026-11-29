import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
const header = Buffer.from("PHARMAOS-AESGCM-v1\n");
function key(value) {
  if (!/^[a-f0-9]{64}$/i.test(value || ""))
    throw new Error(
      "BACKUP_ENCRYPTION_KEY doit contenir 64 caractères hexadécimaux",
    );
  return Buffer.from(value, "hex");
}
export function encryptBackup(text, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  cipher.setAAD(header);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([header, iv, cipher.getAuthTag(), data]);
}
export function decryptBackup(data, secret) {
  if (
    !data.subarray(0, header.length).equals(header) ||
    data.length < header.length + 28
  )
    throw new Error("Format de sauvegarde chiffrée invalide");
  const offset = header.length;
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(secret),
    data.subarray(offset, offset + 12),
  );
  decipher.setAAD(header);
  decipher.setAuthTag(data.subarray(offset + 12, offset + 28));
  return Buffer.concat([
    decipher.update(data.subarray(offset + 28)),
    decipher.final(),
  ]).toString("utf8");
}
