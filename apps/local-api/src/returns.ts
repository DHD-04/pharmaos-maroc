import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Actor } from "../../../packages/shared-types";
import { cents, money } from "../../../packages/business-rules";
import {
  returnSchema,
  resolutionSchema,
  refundSchema,
} from "../../../packages/validation";
import {
  db,
  transaction,
  requirePermission,
  hash,
  audit,
  event,
} from "./service";
import { totals } from "./cash";

async function due(tx: Prisma.TransactionClient, saleId: string) {
  const payments = await tx.payment.findMany({
    where: { saleId, method: "REFUND_DUE" },
  });
  const refunds = await tx.refundSettlement.findMany({ where: { saleId } });
  return (
    payments.reduce((n, p) => n + cents(p.amount.abs().toString()), 0) -
    refunds.reduce((n, r) => n + cents(r.amount.toString()), 0)
  );
}
export async function returnDetail(a: Actor, saleId: string) {
  requirePermission(a, "cancel");
  return transaction(a, async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id: saleId, pharmacyId: a.pharmacyId },
      include: {
        items: {
          include: { batches: { include: { batch: true, returns: true } } },
        },
        returns: { include: { lines: true }, orderBy: { createdAt: "desc" } },
        refunds: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!sale) throw new NotFoundException();
    return { ...sale, refundDue: money(await due(tx, saleId)) };
  });
}
export async function createReturn(a: Actor, saleId: string, body: unknown) {
  requirePermission(a, "cancel");
  const input = returnSchema.parse(body);
  const requestHash = hash({ saleId, userId: a.id, ...input });
  return transaction(a, async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id: saleId, pharmacyId: a.pharmacyId },
      include: {
        items: { include: { batches: { include: { returns: true } } } },
      },
    });
    if (!sale) throw new NotFoundException();
    const prior = await tx.saleReturn.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { lines: true },
    });
    if (prior) {
      if (prior.saleId !== saleId || prior.requestHash !== requestHash)
        throw new ConflictException("Clé de retour déjà utilisée");
      return prior;
    }
    if (sale.status !== "COMPLETED")
      throw new ConflictException("Vente annulée : retour impossible");
    let amount = 0;
    for (const line of input.lines) {
      const item = sale.items.find((i) =>
        i.batches.some((b) => b.id === line.allocationId),
      );
      const allocation = item?.batches.find((b) => b.id === line.allocationId);
      if (!item || !allocation)
        throw new BadRequestException("Lot absent de cette vente");
      if (
        line.quantity + allocation.returns.reduce((n, r) => n + r.quantity, 0) >
        allocation.quantity
      )
        throw new ConflictException(
          "Quantité retournée supérieure à la quantité vendue restante",
        );
      amount += cents(item.unitPrice.toString()) * line.quantity;
    }
    const r = await tx.saleReturn.create({
      data: {
        saleId,
        idempotencyKey: input.idempotencyKey,
        requestHash,
        reason: input.reason,
        createdBy: a.id,
        amount: money(amount),
        lines: { create: input.lines },
      },
      include: { lines: true },
    });
    await tx.payment.create({
      data: {
        saleId,
        method: "REFUND_DUE",
        amount: money(-amount),
        received: 0,
        change: 0,
      },
    });
    // Returned units are physically segregated; they never enter sellable stock here.
    await audit(tx, a, "SALE_RETURNED", r.id, r);
    await event(tx, a, "SALE_RETURNED", r);
    return r;
  });
}
export async function listQuarantine(a: Actor, page: number) {
  requirePermission(a, "stock");
  const where = {
    status: "QUARANTINED",
    return: { sale: { pharmacyId: a.pharmacyId } },
  };
  const [items, total] = await Promise.all([
    db.returnLine.findMany({
      where,
      include: {
        return: true,
        allocation: { include: { batch: { include: { product: true } } } },
      },
      orderBy: { id: "asc" },
      take: 20,
      skip: (page - 1) * 20,
    }),
    db.returnLine.count({ where }),
  ]);
  return { items, total, page };
}
export async function resolveReturn(a: Actor, id: string, body: unknown) {
  requirePermission(a, "stock");
  if (a.role !== "PHARMACIST")
    throw new ForbiddenException("Décision réservée au pharmacien");
  const input = resolutionSchema.parse(body);
  return transaction(a, async (tx) => {
    const line = await tx.returnLine.findFirst({
      where: { id, return: { sale: { pharmacyId: a.pharmacyId } } },
      include: { allocation: { include: { batch: true } } },
    });
    if (!line) throw new NotFoundException();
    if (line.status !== "QUARANTINED") {
      if (
        line.status !== input.status ||
        line.resolutionReason !== input.reason
      )
        throw new ConflictException("Retour déjà traité");
      return line;
    }
    if (input.status === "RESTOCKED") {
      if (line.allocation.batch.expiresAt <= new Date())
        throw new ConflictException("Lot périmé : remise en stock interdite");
      await tx.stockBatch.update({
        where: { id: line.allocation.batchId },
        data: { quantity: { increment: line.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          batchId: line.allocation.batchId,
          quantity: line.quantity,
          kind: "RETURN_RELEASE",
          reference: id,
          userId: a.id,
        },
      });
    }
    const result = await tx.returnLine.update({
      where: { id },
      data: {
        status: input.status,
        resolutionReason: input.reason,
        resolvedBy: a.id,
        resolvedAt: new Date(),
      },
    });
    await audit(tx, a, "RETURN_RESOLVED", id, result);
    await event(tx, a, "RETURN_RESOLVED", result);
    return result;
  });
}
export async function settleRefund(a: Actor, saleId: string, body: unknown) {
  requirePermission(a, "cancel");
  const input = refundSchema.parse(body);
  const amount = money(cents(input.amount));
  const requestHash = hash({ ...input, amount, saleId, userId: a.id });
  return transaction(a, async (tx) => {
    if (
      !(await tx.sale.findFirst({
        where: { id: saleId, pharmacyId: a.pharmacyId },
      }))
    )
      throw new NotFoundException();
    const prior = await tx.refundSettlement.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (prior) {
      if (prior.saleId !== saleId || prior.requestHash !== requestHash)
        throw new ConflictException("Clé de remboursement déjà utilisée");
      return prior;
    }
    if (cents(amount) > (await due(tx, saleId)))
      throw new ConflictException(
        "Montant supérieur au remboursement restant dû",
      );
    let cashMovementId: string | undefined;
    if (input.method === "CASH") {
      requirePermission(a, "sell");
      if (!input.cashSessionId)
        throw new BadRequestException("Session de caisse requise");
      const session = await tx.cashSession.findFirst({
        where: {
          id: input.cashSessionId,
          register: { pharmacyId: a.pharmacyId },
        },
      });
      if (!session) throw new NotFoundException();
      if (session.closedAt)
        throw new ConflictException("Cette session est clôturée");
      if (session.openedBy !== a.id && a.role !== "ADMIN")
        throw new ForbiddenException("Utilisez votre session de caisse");
      const summary = await totals(
        tx,
        session.id,
        session.openingAmount.toString(),
      );
      if (cents(amount) > cents(summary.expectedAmount))
        throw new ConflictException("Espèces insuffisantes dans cette caisse");
      const movement = await tx.cashMovement.create({
        data: {
          sessionId: session.id,
          idempotencyKey: input.idempotencyKey,
          requestHash,
          kind: "OUT",
          amount,
          reason:
            "Remboursement " + saleId + " : " + input.reason.slice(0, 440),
          createdBy: a.id,
        },
      });
      cashMovementId = movement.id;
      await audit(tx, a, "CASH_MOVEMENT_RECORDED", movement.id, movement);
      await event(tx, a, "CASH_MOVEMENT_RECORDED", movement);
    } else if (
      !input.externalConfirmed ||
      !input.externalReference ||
      input.cashSessionId
    ) {
      throw new BadRequestException(
        "Confirmez le remboursement externe avec sa référence, sans caisse espèces",
      );
    }
    const refund = await tx.refundSettlement.create({
      data: {
        saleId,
        idempotencyKey: input.idempotencyKey,
        requestHash,
        amount,
        method: input.method,
        cashMovementId,
        externalReference:
          input.method === "CARD" ? input.externalReference : null,
        reason: input.reason,
        createdBy: a.id,
      },
    });
    await audit(tx, a, "REFUND_SETTLED", refund.id, refund);
    await event(tx, a, "REFUND_SETTLED", refund);
    return refund;
  });
}
