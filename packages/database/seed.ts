import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
const db = new PrismaClient();
async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 12)
    throw new Error("SEED_PASSWORD doit contenir au moins 12 caractères");
  const pharmacyId = process.env.PHARMACY_ID!;
  if (await db.pharmacy.findUnique({ where: { id: pharmacyId } })) {
    console.log("Pharmacie existante : seed ignoré (aucune donnée écrasée).");
    return;
  }
  await db.$transaction(async (tx) => {
    const permissions = [
      "sell",
      "catalog",
      "stock",
      "cancel",
      "reports",
      "users",
    ];
    for (const name of permissions)
      await tx.permission.upsert({
        where: { name },
        create: { name },
        update: {},
      });
    const roles: Record<string, string[]> = {
      ADMIN: permissions,
      PHARMACIST: ["sell", "catalog", "stock", "cancel", "reports"],
      CASHIER: ["sell"],
      STOCK: ["stock", "catalog"],
    };
    for (const [name, allowed] of Object.entries(roles))
      await tx.role.upsert({
        where: { name },
        create: {
          name,
          permissions: { connect: allowed.map((name) => ({ name })) },
        },
        update: { permissions: { set: allowed.map((name) => ({ name })) } },
      });
    await tx.pharmacy.create({
      data: {
        id: pharmacyId,
        name: "Officine Démonstration PharmaOS",
        address: "Adresse fictive · Maroc",
        phone: "Démonstration",
      },
    });
    const passwordHash = await bcrypt.hash(password, 12);
    const users = [];
    for (const [role, name, email] of [
      ["ADMIN", "Admin Démo", "admin"],
      ["PHARMACIST", "Pharmacien Démo", "pharmacien"],
      ["CASHIER", "Caisse Démo", "caisse"],
      ["STOCK", "Stock Démo", "stock"],
    ]) {
      const r = await tx.role.findUniqueOrThrow({ where: { name: role } });
      users.push(
        await tx.user.create({
          data: {
            pharmacyId,
            name,
            email: email + "@demo.pharmaos.test",
            passwordHash,
            roleId: r.id,
          },
        }),
      );
    }
    const supplier = await tx.supplier.create({
      data: {
        pharmacyId,
        name: "Distribution Atlas Fictive",
        email: "contact@atlas.example",
        phone: "Fictif",
        address: "Maroc — données de test",
      },
    });
    await tx.supplier.create({
      data: {
        pharmacyId,
        name: "Laboratoire Démo Nord",
        email: "contact@nord.example",
      },
    });
    const category = await tx.category.create({
      data: { pharmacyId, name: "Catalogue fictif" },
    });
    const names = [
      "Sérum Démo 100 ml",
      "Compresses Démo",
      "Gel Mains Démo",
      "Vitamine Fictive",
      "Crème Démo 50 ml",
      "Solution Démo ORDO",
      "Pansements Démo",
      "Thermomètre Démo",
      "Savon Démo",
      "Protection Démo",
    ];
    for (let i = 0; i < names.length; i++) {
      const price = (12.5 + i * 7.25).toFixed(2);
      const p = await tx.product.create({
        data: {
          pharmacyId,
          name: names[i],
          description:
            "Produit entièrement fictif, sans correspondance avec un médicament réel.",
          price,
          purchasePrice: (Number(price) * 0.7).toFixed(2),
          minStock: 8,
          prescription: i === 5,
          supplierId: supplier.id,
          categoryId: category.id,
          barcodes: {
            create: {
              pharmacyId,
              code: "DEMO" + String(i + 1).padStart(4, "0"),
            },
          },
          prices: { create: { price } },
        },
      });
      for (let j = 0; j < 2; j++) {
        const quantity = i === 3 ? 3 : 20 + j * 15;
        const b = await tx.stockBatch.create({
          data: {
            productId: p.id,
            number: `DEMO-${i + 1}-${j + 1}`,
            expiresAt: new Date(Date.now() + (j ? 365 : 45) * 86400000),
            quantity,
            receivedQuantity: quantity,
          },
        });
        await tx.stockMovement.create({
          data: {
            batchId: b.id,
            quantity,
            kind: "SEED",
            reference: "Initialisation fictive",
            userId: users[0].id,
          },
        });
      }
      if (i === 0) {
        const b = await tx.stockBatch.create({
          data: {
            productId: p.id,
            number: "DEMO-EXPIRE",
            expiresAt: new Date(Date.now() - 86400000),
            quantity: 9,
            receivedQuantity: 9,
          },
        });
        await tx.stockMovement.create({
          data: {
            batchId: b.id,
            quantity: 9,
            kind: "SEED",
            reference: "Lot périmé de test",
            userId: users[0].id,
          },
        });
      }
    }
    await tx.cashRegister.create({
      data: { pharmacyId, name: "Caisse de démonstration" },
    });
    await tx.auditLog.create({
      data: {
        pharmacyId,
        userId: users[0].id,
        action: "SEED",
        entityId: pharmacyId,
        detail: { fictitious: true, run: randomUUID() },
      },
    });
  });
  // Use the real sale service so demonstration sales have the same stock and outbox invariants.
  const { sell, db: serviceDb } =
    await import("../../apps/local-api/src/service");
  const user = await db.user.findFirstOrThrow({
    where: { pharmacyId, email: "admin@demo.pharmaos.test" },
  });
  const products = await db.product.findMany({
    where: { pharmacyId, prescription: false },
    take: 3,
  });
  const { openSession } = await import("../../apps/local-api/src/cash");
  const register = await db.cashRegister.findFirstOrThrow({
    where: { pharmacyId },
  });
  const session = await openSession(
    {
      id: user.id,
      pharmacyId,
      name: user.name,
      role: "ADMIN",
      permissions: ["sell"],
    },
    {
      registerId: register.id,
      openingKey: randomUUID(),
      openingAmount: "200.00",
    },
  );
  for (const p of products)
    await sell(
      {
        id: user.id,
        pharmacyId,
        name: user.name,
        role: "ADMIN",
        permissions: ["sell"],
      },
      {
        idempotencyKey: randomUUID(),
        cashSessionId: session.id,
        items: [{ productId: p.id, quantity: 1 }],
        method: "CASH",
        received: "100.00",
      },
    );
  await serviceDb.$disconnect();
  console.log("Seed fictif créé : 4 comptes, 10 produits, 21 lots, 3 ventes.");
}
main().finally(() => db.$disconnect());
