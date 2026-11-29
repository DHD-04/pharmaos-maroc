import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaClient, Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import type { Actor } from "../../../packages/shared-types";
import { cents, money, fefo } from "../../../packages/business-rules";
import {
  saleSchema,
  productSchema,
  supplierSchema,
  orderSchema,
  receiptSchema,
  adjustmentSchema,
} from "../../../packages/validation";
export const db = new PrismaClient();
export const hash = (x: unknown) =>
  createHash("sha256")
    .update(typeof x === "string" ? x : JSON.stringify(x))
    .digest("hex");
const json = (x: unknown) => JSON.parse(JSON.stringify(x));
export const requirePermission = (a: Actor, p: string) => {
  if (!a.permissions.includes(p))
    throw new ForbiddenException("Permission requise : " + p);
};
export async function transaction<T>(
  a: Actor,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return db.$transaction(
    async (tx) => {
      // Every stock mutation takes the same pharmacy row lock BEFORE reading stock.
      await tx.$queryRaw`SELECT id FROM "Pharmacy" WHERE id=${a.pharmacyId}::uuid FOR UPDATE`;
      return fn(tx);
    },
    { timeout: 15000, maxWait: 15000, isolationLevel: "ReadCommitted" },
  );
}
export async function audit(
  tx: Prisma.TransactionClient,
  a: Actor,
  action: string,
  entityId: string,
  detail: unknown = {},
) {
  await tx.auditLog.create({
    data: {
      pharmacyId: a.pharmacyId,
      userId: a.id,
      action,
      entityId,
      detail: json(detail),
    },
  });
}
export async function event(
  tx: Prisma.TransactionClient,
  a: Actor,
  type: string,
  payload: unknown,
) {
  await tx.outboxEvent.create({
    data: { pharmacyId: a.pharmacyId, type, payload: json(payload) },
  });
}
const saleInclude = {
  items: { include: { batches: { include: { batch: true } } } },
  payments: true,
} as const;
export async function sell(a: Actor, body: unknown) {
  requirePermission(a, "sell");
  const input = saleSchema.parse(body);
  const requestHash = hash(input);
  return transaction(a, async (tx) => {
    const existing = await tx.sale.findUnique({
      where: {
        pharmacyId_idempotencyKey: {
          pharmacyId: a.pharmacyId,
          idempotencyKey: input.idempotencyKey,
        },
      },
      include: saleInclude,
    });
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new ConflictException("Clé déjà utilisée avec un autre panier");
      return existing;
    }
    if (!input.cashSessionId)
      throw new BadRequestException(
        "Ouvrez et sélectionnez une session de caisse avant de vendre",
      );
    const cashSession = await tx.cashSession.findFirst({
      where: {
        id: input.cashSessionId,
        register: { pharmacyId: a.pharmacyId },
      },
    });
    if (!cashSession)
      throw new NotFoundException("Session de caisse introuvable");
    if (cashSession.closedAt)
      throw new ConflictException("Cette session de caisse est clôturée");
    const plans = [];
    let total = 0;
    let restricted = false;
    for (const line of input.items) {
      const p = await tx.product.findFirst({
        where: { id: line.productId, pharmacyId: a.pharmacyId, active: true },
        include: { batches: true },
      });
      if (!p) throw new BadRequestException("Produit inactif ou introuvable");
      if (p.prescription) {
        if (a.role !== "PHARMACIST")
          throw new ForbiddenException(
            "Validation par un pharmacien habilité obligatoire",
          );
        if (!input.prescriptionReference)
          throw new BadRequestException(
            "Référence de contrôle ordonnance obligatoire",
          );
        restricted = true;
      }
      let allocations;
      try {
        allocations = fefo(p.batches, line.quantity);
      } catch {
        throw new ConflictException("Stock valide insuffisant : " + p.name);
      }
      total += cents(p.price.toString()) * line.quantity;
      plans.push({ p, quantity: line.quantity, allocations });
    }
    const received = cents(input.received);
    if (total > 9999999999) throw new BadRequestException("Total hors limites");
    if (input.method === "CASH" && received < total)
      throw new BadRequestException("Montant reçu insuffisant");
    if (
      input.method === "CARD" &&
      (!input.externalConfirmed || received !== total)
    )
      throw new BadRequestException(
        "Confirmer le terminal externe et le montant exact",
      );
    const sale = await tx.sale.create({
      data: {
        pharmacyId: a.pharmacyId,
        userId: a.id,
        idempotencyKey: input.idempotencyKey,
        cashSessionId: cashSession.id,
        requestHash,
        total: money(total),
        approvedBy: restricted ? a.id : null,
        prescriptionReference: restricted ? input.prescriptionReference : null,
        payments: {
          create: {
            method: input.method,
            amount: money(total),
            received: money(received),
            change: money(received - total),
            externalConfirmed: input.method === "CARD",
          },
        },
      },
    });
    for (const plan of plans) {
      const item = await tx.saleItem.create({
        data: {
          saleId: sale.id,
          productId: plan.p.id,
          name: plan.p.name,
          quantity: plan.quantity,
          unitPrice: plan.p.price,
        },
      });
      for (const allocation of plan.allocations) {
        const updated = await tx.stockBatch.updateMany({
          where: {
            id: allocation.batchId,
            quantity: { gte: allocation.quantity },
            expiresAt: { gt: new Date() },
          },
          data: { quantity: { decrement: allocation.quantity } },
        });
        if (updated.count !== 1)
          throw new ConflictException("Stock modifié, recommencez");
        await tx.saleItemBatch.create({
          data: { itemId: item.id, ...allocation },
        });
        await tx.stockMovement.create({
          data: {
            batchId: allocation.batchId,
            quantity: -allocation.quantity,
            kind: "SALE",
            reference: sale.id,
            userId: a.id,
          },
        });
      }
    }
    const result = await tx.sale.findUniqueOrThrow({
      where: { id: sale.id },
      include: saleInclude,
    });
    await audit(tx, a, "SALE_COMPLETED", sale.id);
    await event(tx, a, "SALE_COMPLETED", result);
    return result;
  });
}
export async function cancelSale(a: Actor, id: string, reason: string) {
  requirePermission(a, "cancel");
  if (reason.trim().length < 5)
    throw new BadRequestException("Motif obligatoire (5 caractères)");
  return transaction(a, async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id, pharmacyId: a.pharmacyId },
      include: saleInclude,
    });
    if (!sale) throw new NotFoundException();
    if (sale.status === "CANCELLED") return sale;
    if (await tx.saleReturn.count({ where: { saleId: id } }))
      throw new ConflictException(
        "Cette vente comporte déjà un retour. Utilisez les retours pour les quantités restantes.",
      );
    for (const item of sale.items)
      for (const b of item.batches) {
        await tx.stockBatch.update({
          where: { id: b.batchId },
          data: { quantity: { increment: b.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            batchId: b.batchId,
            quantity: b.quantity,
            kind: "CANCELLATION",
            reference: id,
            userId: a.id,
          },
        });
      }
    const result = await tx.sale.update({
      where: { id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    });
    await tx.payment.create({
      data: {
        saleId: id,
        method: "REFUND_DUE",
        amount: sale.total.negated(),
        received: 0,
        change: 0,
      },
    });
    await audit(tx, a, "SALE_CANCELLED", id, { reason });
    await event(tx, a, "SALE_CANCELLED", result);
    return result;
  });
}
export async function saveProduct(a: Actor, body: unknown, id?: string) {
  requirePermission(a, "catalog");
  const { barcode, ...input } = productSchema.parse(body);
  return transaction(a, async (tx) => {
    if (
      id &&
      !(await tx.product.findFirst({ where: { id, pharmacyId: a.pharmacyId } }))
    )
      throw new NotFoundException();
    if (
      input.supplierId &&
      !(await tx.supplier.findFirst({
        where: { id: input.supplierId, pharmacyId: a.pharmacyId },
      }))
    )
      throw new BadRequestException("Fournisseur invalide");
    if (
      input.categoryId &&
      !(await tx.category.findFirst({
        where: { id: input.categoryId, pharmacyId: a.pharmacyId },
      }))
    )
      throw new BadRequestException("Catégorie invalide");
    const previous = id
      ? await tx.product.findUniqueOrThrow({ where: { id } })
      : null;
    if (previous?.prescription && !input.prescription)
      throw new ForbiddenException(
        "La restriction d’ordonnance ne peut pas être retirée dans ce MVP",
      );
    const p = id
      ? await tx.product.update({ where: { id }, data: input })
      : await tx.product.create({
          data: { ...input, pharmacyId: a.pharmacyId },
        });
    await tx.productBarcode.deleteMany({ where: { productId: p.id } });
    await tx.productBarcode.create({
      data: { productId: p.id, pharmacyId: a.pharmacyId, code: barcode },
    });
    if (!previous || !previous.price.equals(input.price))
      await tx.productPrice.create({
        data: { productId: p.id, price: input.price },
      });
    await audit(tx, a, "PRODUCT_SAVED", p.id);
    return p;
  });
}
export async function saveSupplier(a: Actor, body: unknown, id?: string) {
  requirePermission(a, "stock");
  const input = supplierSchema.parse(body);
  return transaction(a, async (tx) => {
    if (
      id &&
      !(await tx.supplier.findFirst({
        where: { id, pharmacyId: a.pharmacyId },
      }))
    )
      throw new NotFoundException();
    const s = id
      ? await tx.supplier.update({ where: { id }, data: input })
      : await tx.supplier.create({
          data: { ...input, pharmacyId: a.pharmacyId },
        });
    await audit(tx, a, "SUPPLIER_SAVED", s.id);
    return s;
  });
}
export async function createOrder(a: Actor, body: unknown) {
  requirePermission(a, "stock");
  const input = orderSchema.parse(body);
  return transaction(a, async (tx) => {
    if (
      !(await tx.supplier.findFirst({
        where: { id: input.supplierId, pharmacyId: a.pharmacyId, active: true },
      }))
    )
      throw new BadRequestException("Fournisseur invalide");
    for (const i of input.items)
      if (
        !(await tx.product.findFirst({
          where: { id: i.productId, pharmacyId: a.pharmacyId, active: true },
        }))
      )
        throw new BadRequestException("Produit invalide");
    const order = await tx.purchaseOrder.create({
      data: {
        pharmacyId: a.pharmacyId,
        supplierId: input.supplierId,
        items: { create: input.items },
      },
      include: { items: true },
    });
    await audit(tx, a, "ORDER_CREATED", order.id);
    return order;
  });
}
export async function receive(a: Actor, id: string, body: unknown) {
  requirePermission(a, "stock");
  const input = receiptSchema.parse(body);
  const requestHash = hash({
    orderId: id,
    userId: a.id,
    batches: input.batches,
  });
  return transaction(a, async (tx) => {
    const order = await tx.purchaseOrder.findFirst({
      where: { id, pharmacyId: a.pharmacyId },
      include: { items: true, receipts: { include: { batches: true } } },
    });
    if (!order) throw new NotFoundException();
    const prior = await tx.purchaseReceipt.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (prior) {
      if (prior.orderId !== id || prior.requestHash !== requestHash)
        throw new ConflictException("Clé de réception déjà utilisée");
      return prior;
    }
    if (!["ORDERED", "PARTIALLY_RECEIVED"].includes(order.status))
      throw new ConflictException("Commande déjà réceptionnée");
    const received = (productId: string) =>
      order.receipts
        .flatMap((r) => r.batches)
        .filter((b) => b.productId === productId)
        .reduce((sum, b) => sum + b.receivedQuantity, 0);
    const incoming = (productId: string) =>
      input.batches
        .filter((b) => b.productId === productId)
        .reduce((sum, b) => sum + b.quantity, 0);
    for (const i of order.items)
      if (received(i.productId) + incoming(i.productId) > i.quantity)
        throw new BadRequestException(
          "La réception dépasse la quantité restant à recevoir",
        );
    for (const b of input.batches)
      if (
        !order.items.some((i) => i.productId === b.productId) ||
        new Date(b.expiresAt) <= new Date()
      )
        throw new BadRequestException("Lot périmé ou produit hors commande");
    const receipt = await tx.purchaseReceipt.create({
      data: {
        orderId: id,
        idempotencyKey: input.idempotencyKey,
        requestHash,
        createdBy: a.id,
      },
    });
    for (const b of input.batches) {
      const existing = await tx.stockBatch.findFirst({
        where: {
          productId: b.productId,
          number: b.number,
          expiresAt: { not: new Date(b.expiresAt) },
        },
      });
      if (existing)
        throw new ConflictException(
          "Ce numéro de lot possède déjà une autre date limite",
        );
      const batch = await tx.stockBatch.create({
        data: {
          ...b,
          expiresAt: new Date(b.expiresAt),
          receivedQuantity: b.quantity,
          receiptId: receipt.id,
        },
      });
      await tx.stockMovement.create({
        data: {
          batchId: batch.id,
          quantity: b.quantity,
          kind: "RECEIPT",
          reference: receipt.id,
          userId: a.id,
        },
      });
    }
    await tx.purchaseOrder.update({
      where: { id },
      data: {
        status: order.items.every(
          (i) => received(i.productId) + incoming(i.productId) === i.quantity,
        )
          ? "RECEIVED"
          : "PARTIALLY_RECEIVED",
      },
    });
    await audit(tx, a, "STOCK_RECEIVED", receipt.id);
    await event(tx, a, "STOCK_RECEIVED", {
      receipt,
      orderId: id,
      batches: input.batches,
    });
    return receipt;
  });
}
export async function adjust(a: Actor, body: unknown) {
  requirePermission(a, "stock");
  const input = adjustmentSchema.parse(body);
  return transaction(a, async (tx) => {
    const b = await tx.stockBatch.findFirst({
      where: { id: input.batchId, product: { pharmacyId: a.pharmacyId } },
    });
    if (!b) throw new NotFoundException();
    const delta = input.quantity - b.quantity;
    const updated = await tx.stockBatch.update({
      where: { id: b.id },
      data: { quantity: input.quantity },
    });
    const movement = await tx.stockMovement.create({
      data: {
        batchId: b.id,
        quantity: delta,
        kind: "INVENTORY",
        reference: input.reason,
        userId: a.id,
      },
    });
    await audit(tx, a, "STOCK_ADJUSTED", b.id, {
      before: b.quantity,
      after: input.quantity,
      reason: input.reason,
    });
    await event(tx, a, "STOCK_ADJUSTED", movement);
    return updated;
  });
}
