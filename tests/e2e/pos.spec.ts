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
