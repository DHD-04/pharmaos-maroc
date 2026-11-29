import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
const input = z
  .object({
    PHARMACY_ID: z.uuid(),
    PHARMACY_NAME: z.string().min(2),
    INITIAL_ADMIN_EMAIL: z.email(),
    INITIAL_ADMIN_PASSWORD: z
      .string()
      .min(16)
      .refine((v) => Buffer.byteLength(v) <= 72),
  })
  .parse(process.env);
const db = new PrismaClient();
try {
  await db.$transaction(async (tx) => {
    if (await tx.pharmacy.findUnique({ where: { id: input.PHARMACY_ID } }))
      throw Error(
        "Pharmacie existante : initialisation refusée sans modification",
      );
    const roles = {
      ADMIN: ["sell", "catalog", "stock", "cancel", "reports", "users"],
      PHARMACIST: ["sell", "catalog", "stock", "cancel", "reports"],
      CASHIER: ["sell"],
      STOCK: ["stock", "catalog"],
    };
    for (const name of roles.ADMIN)
      await tx.permission.upsert({
        where: { name },
        create: { name },
        update: {},
      });
    for (const [name, permissions] of Object.entries(roles))
      await tx.role.upsert({
        where: { name },
        create: {
          name,
          permissions: { connect: permissions.map((name) => ({ name })) },
        },
        update: {},
      });
    await tx.pharmacy.create({
      data: { id: input.PHARMACY_ID, name: input.PHARMACY_NAME },
    });
    const role = await tx.role.findUniqueOrThrow({ where: { name: "ADMIN" } });
    await tx.user.create({
      data: {
        pharmacyId: input.PHARMACY_ID,
        name: "Administrateur",
        email: input.INITIAL_ADMIN_EMAIL,
        passwordHash: await bcrypt.hash(input.INITIAL_ADMIN_PASSWORD, 12),
        roleId: role.id,
      },
    });
    await tx.cashRegister.create({
      data: { pharmacyId: input.PHARMACY_ID, name: "Caisse principale" },
    });
  });
  console.log(
    "Pharmacie vide et compte administrateur créés. Aucun produit ni vente de démonstration ajouté.",
  );
} finally {
  await db.$disconnect();
}
