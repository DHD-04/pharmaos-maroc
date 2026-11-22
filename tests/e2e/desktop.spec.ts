import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import { existsSync } from "node:fs";
test("client Electron Windows : lancement, connexion et isolation du renderer", async () => {
  const executablePath = path.resolve(
    "release/win-unpacked/PharmaOS Maroc.exe",
  );
  test.skip(
    !existsSync(executablePath),
    "Construire avec pnpm desktop:build pour exécuter ce test.",
  );
  const app = await electron.launch({
    executablePath,
    env: { ...process.env, PHARMAOS_URL: "http://127.0.0.1:4310" },
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole("heading", { name: "Bienvenue dans votre officine" }),
    ).toBeVisible();
    const prefs = await app.evaluate(({ BrowserWindow }) =>
      (
        BrowserWindow.getAllWindows()[0].webContents as any
      ).getLastWebPreferences(),
    );
    expect(prefs?.nodeIntegration).toBe(false);
    expect(prefs?.contextIsolation).toBe(true);
    expect(prefs?.sandbox).toBe(true);
    expect(await page.evaluate(() => typeof (globalThis as any).require)).toBe(
      "undefined",
    );
    await page.getByLabel("Mot de passe").fill(process.env.SEED_PASSWORD!);
    await page
      .getByRole("button", { name: "Se connecter", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Votre officine, en un regard" }),
    ).toBeVisible();
    await page.screenshot({
      path: "output/playwright/desktop.png",
      fullPage: true,
    });
  } finally {
    await app.close();
  }
});
