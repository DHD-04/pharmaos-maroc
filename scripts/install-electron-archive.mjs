import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const dir = path.dirname(require.resolve("electron/package.json"));
const version = JSON.parse(
  readFileSync(path.join(dir, "package.json"), "utf8"),
).version;
const name = `electron-v${version}-win32-x64.zip`;
const zip = path.resolve(".runtime", name);
const expected = JSON.parse(
  readFileSync(path.join(dir, "checksums.json"), "utf8"),
)[name];
const actual = createHash("sha256").update(readFileSync(zip)).digest("hex");
if (actual !== expected)
  throw new Error(
    "Empreinte Electron incorrecte : archive incomplète ou modifiée",
  );
const extract = require(require.resolve("extract-zip", { paths: [dir] }));
mkdirSync(path.join(dir, "dist"), { recursive: true });
await extract(zip, { dir: path.join(dir, "dist") });
writeFileSync(path.join(dir, "path.txt"), "electron.exe");
console.log("Archive officielle Electron vérifiée SHA-256 et extraite.");
