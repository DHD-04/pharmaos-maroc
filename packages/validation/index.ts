import { z } from "zod";
const uuid = z.string().uuid();
const amount = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/);
export const returnSchema = z
  .object({
    idempotencyKey: uuid,
    reason: z.string().trim().min(5).max(500),
    lines: z
      .array(
        z
          .object({
            allocationId: uuid,
            quantity: z.number().int().min(1).max(10000),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict()
  .refine(
    (v) => new Set(v.lines.map((l) => l.allocationId)).size === v.lines.length,
    "Lots dupliqués",
  );
export const resolutionSchema = z
  .object({
    status: z.enum(["RESTOCKED", "DISPOSED"]),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();
export const refundSchema = z
  .object({
    idempotencyKey: uuid,
    amount: amount.refine((v) => Number(v) > 0),
    method: z.enum(["CASH", "CARD"]),
    cashSessionId: uuid.optional(),
    externalReference: z.string().trim().min(3).max(120).optional(),
    externalConfirmed: z.boolean().default(false),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();
export const cashMovementSchema = z
  .object({
    idempotencyKey: uuid,
    kind: z.enum(["IN", "OUT"]),
    amount: amount.refine((v) => Number(v) > 0, "Le montant doit être positif"),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();
export const cashOpenSchema = z
  .object({ registerId: uuid, openingKey: uuid, openingAmount: amount })
  .strict();
export const cashCloseSchema = z
  .object({
    countedAmount: amount,
    reason: z.string().trim().max(500).default(""),
  })
  .strict();
export const cashRegisterSchema = z
  .object({ name: z.string().trim().min(2).max(100) })
  .strict();
export const loginSchema = z
  .object({
    pharmacyId: uuid,
    email: z.email(),
    password: z
      .string()
      .min(1)
      .max(72)
      .refine(
        (v) => new TextEncoder().encode(v).length <= 72,
        "Mot de passe limité à 72 octets",
      ),
  })
  .strict();
export const productSchema = z
  .object({
    name: z.string().min(2).max(160),
    barcode: z.string().min(3).max(64),
    description: z.string().max(2000).default(""),
    price: amount,
    purchasePrice: amount,
    minStock: z.number().int().min(0).max(100000).default(5),
    active: z.boolean().default(true),
    prescription: z.boolean().default(false),
    supplierId: uuid.nullable().optional(),
    categoryId: uuid.nullable().optional(),
  })
  .strict();
export const saleSchema = z
  .object({
    idempotencyKey: uuid,
    cashSessionId: uuid.optional(),
    items: z
      .array(
        z
          .object({
            productId: uuid,
            quantity: z.number().int().min(1).max(10000),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    method: z.enum(["CASH", "CARD"]),
    received: amount,
    externalConfirmed: z.boolean().default(false),
    prescriptionReference: z.string().min(3).max(120).optional(),
  })
  .strict()
  .refine(
    (x) => new Set(x.items.map((i) => i.productId)).size === x.items.length,
    "Articles dupliqués",
  );
export const supplierSchema = z
  .object({
    name: z.string().min(2).max(160),
    email: z.string().max(160).default(""),
    phone: z.string().max(40).default(""),
    address: z.string().max(500).default(""),
    active: z.boolean().default(true),
  })
  .strict();
export const orderSchema = z
  .object({
    supplierId: uuid,
    items: z
      .array(
        z.object({
          productId: uuid,
          quantity: z.number().int().min(1).max(100000),
        }),
      )
      .min(1)
      .max(100),
  })
  .strict()
  .refine(
    (x) => new Set(x.items.map((i) => i.productId)).size === x.items.length,
    "Articles dupliqués",
  );
export const receiptSchema = z
  .object({
    idempotencyKey: uuid,
    batches: z
      .array(
        z.object({
          productId: uuid,
          number: z.string().min(1).max(80),
          quantity: z.number().int().min(1).max(100000),
          expiresAt: z.iso.datetime(),
        }),
      )
      .min(1)
      .max(200),
  })
  .strict();
export const adjustmentSchema = z
  .object({
    batchId: uuid,
    quantity: z.number().int().min(0).max(1000000),
    reason: z.string().min(5).max(500),
  })
  .strict();
export const userSchema = z
  .object({
    name: z.string().min(2).max(100),
    email: z.email(),
    password: z
      .string()
      .min(12)
      .max(72)
      .refine(
        (v) => new TextEncoder().encode(v).length <= 72,
        "Mot de passe limité à 72 octets",
      ),
    role: z.enum(["ADMIN", "PHARMACIST", "CASHIER", "STOCK"]),
  })
  .strict();
