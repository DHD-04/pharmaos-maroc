import { test, expect } from "@playwright/test";
test("connexion, scan clavier, encaissement, ticket, stock et navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Bienvenue dans votre officine" }),
  ).toBeVisible();
  await page.screenshot({
    path: "output/playwright/login.png",
    fullPage: true,
  });
  await page.getByLabel("Mot de passe").fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Votre officine, en un regard" }),
  ).toBeVisible();
  await page.screenshot({
    path: "output/playwright/dashboard.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Caisse", exact: true }).click();
  const registerResponse = await page.request.post("/api/v1/cash/registers", {
    headers: { "x-pharmaos-request": "1" },
    data: { name: "Caisse scan E2E " + Date.now() },
  });
  expect(registerResponse.ok()).toBeTruthy();
  const register = await registerResponse.json();
  const openResponse = await page.request.post("/api/v1/cash/sessions", {
    headers: { "x-pharmaos-request": "1" },
    data: {
      registerId: register.id,
      openingKey: crypto.randomUUID(),
      openingAmount: "100.00",
    },
  });
  expect(openResponse.ok()).toBeTruthy();
  await page.reload();
  await page.getByLabel("Caisse utilisée").selectOption(register.id);
  await page.getByLabel("Code-barres", { exact: true }).fill("DEMO0001");
  await page.getByLabel("Code-barres", { exact: true }).press("Enter");
  await expect(page.getByLabel("Quantité Sérum Démo 100 ml")).toHaveValue("1");
  await page.getByLabel("Code-barres", { exact: true }).fill("DEMO0001");
  await page.getByLabel("Code-barres", { exact: true }).press("Enter");
  await expect(page.getByLabel("Quantité Sérum Démo 100 ml")).toHaveValue("2");
  await page.getByLabel("Montant reçu", { exact: true }).fill("100.00");
  await page.screenshot({ path: "output/playwright/pos.png", fullPage: true });
  await page.getByRole("button", { name: "Confirmer le paiement" }).click();
  await expect(
    page.getByRole("dialog", { name: "Reçu de vente" }),
  ).toBeVisible();
  await expect(page.locator(".receipt")).toContainText("25,00");
  await expect(page.locator(".receipt")).toContainText("DEMO-1-1");
  await page.screenshot({
    path: "output/playwright/receipt.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  for (const [link, heading] of [
    ["Produits", "Catalogue produits"],
    ["Stock & lots", "Gestion du stock"],
    ["Fournisseurs", "Fournisseurs"],
    ["Commandes & réceptions", "Commandes & réceptions"],
    ["Historique des ventes", "Historique des ventes"],
    ["Équipe & permissions", "Équipe & permissions"],
    ["Synchronisation", "Synchronisation cloud"],
  ]) {
    await page.getByRole("link", { name: link, exact: true }).click();
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    await expect(page.locator(".error")).toHaveCount(0);
  }
  await page.getByLabel("Langue").selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("Langue").selectOption("fr");
  expect(errors).toEqual([]);
});
test("session de caisse : ouverture, vente, comptage avec écart et clôture", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Mot de passe").fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await page
    .getByRole("link", { name: "Sessions de caisse", exact: true })
    .click();
  const name = "Caisse clôture E2E " + Date.now();
  await page.getByLabel("Nom de la nouvelle caisse").fill(name);
  await page.getByRole("button", { name: "Créer", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Ouvrir une session" }),
  ).toBeVisible();
  await page.getByLabel("Fond initial en espèces (MAD)").fill("200.00");
  await page
    .getByRole("button", { name: "Ouvrir la caisse", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Session en cours · " + name }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Utiliser cette caisse pour les ventes" })
    .click();
  await page.getByLabel("Code-barres", { exact: true }).fill("DEMO0001");
  await page.getByLabel("Code-barres", { exact: true }).press("Enter");
  await page.getByLabel("Montant reçu", { exact: true }).fill("100.00");
  await page
    .getByRole("button", { name: "Confirmer le paiement", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Reçu de vente" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page
    .getByRole("link", { name: "Sessions de caisse", exact: true })
    .click();
  await expect(page.locator(".cash-report")).toContainText("212,50");
  await page.getByLabel("Espèces réellement comptées (MAD)").fill("210.00");
  await page
    .getByRole("button", { name: "Confirmer la clôture", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Justifiez");
  await page
    .getByLabel("Justification de l’écart")
    .fill("Écart fictif confirmé après recomptage");
  await page
    .getByRole("button", { name: "Confirmer la clôture", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Rapport de clôture · " + name }),
  ).toBeVisible();
  await expect(page.locator(".cash-report")).toContainText("-2,50");
  await expect(
    page.getByRole("button", { name: "Confirmer la clôture", exact: true }),
  ).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "output/playwright/cash-close.png",
    fullPage: true,
  });
  await page.emulateMedia({ media: "print" });
  await expect(page.locator('.app aside')).toBeHidden();
  await expect(page.getByRole('heading',{name:'Historique des sessions'})).toBeHidden();
  await page.locator('.cash-report').screenshot({
    path: "output/playwright/cash-close-print.png",
  });
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("link", { name: "Caisse", exact: true }).click();
  await expect(page.getByText("Ouverture de caisse requise")).toBeVisible();
  await page.getByLabel("Code-barres", { exact: true }).fill("DEMO0001");
  await page.getByLabel("Code-barres", { exact: true }).press("Enter");
  await expect(
    page.getByRole("button", { name: "Confirmer le paiement", exact: true }),
  ).toBeDisabled();
});
test("formulaire produit : création, modification et recherche persistée", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Mot de passe").fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Votre officine, en un regard" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Produits", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter un produit" }).click();
  const name = "Produit E2E " + Date.now();
  await page.getByLabel("Nom du produit", { exact: true }).fill(name);
  await page
    .getByLabel("Code-barres", { exact: true })
    .fill("E2E" + Date.now());
  await page.getByLabel("Prix de vente / PPV (MAD)").fill("19.50");
  await page.getByLabel("Prix d’achat (MAD)").fill("10.00");
  await page.getByRole("button", { name: "Enregistrer le produit" }).click();
  await expect(
    page.getByRole("heading", { name: "Catalogue produits" }),
  ).toBeVisible();
  await page.getByLabel("Rechercher un produit").fill(name);
  await expect(page.getByRole("cell", { name: name + " Actif" })).toBeVisible();
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page.getByLabel("Prix de vente / PPV (MAD)").fill("20.00");
  await page.getByRole("button", { name: "Enregistrer le produit" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("tbody")).toContainText("20,00");
});
