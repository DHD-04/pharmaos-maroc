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
  cashOpenSchema,
  cashCloseSchema,
  cashRegisterSchema,
  cashMovementSchema,
} from "../../../packages/validation";
import {
  db,
  transaction,
  requirePermission,
  hash,
  audit,
  event,
} from "./service";

export async function totals(
  tx: Prisma.TransactionClient,
  sessionId: string,
  opening: string,
) {
  const rows = await tx.payment.groupBy({
    by: ["method"],
    where: { sale: { cashSessionId: sessionId } },
    _sum: { amount: true },
  });
  const sum = (method: string) =>
    rows.find((r) => r.method === method)?._sum.amount?.toString() || "0";
  // Cancellation records REFUND_DUE only: it does not prove that money left the drawer.
  const cash = cents(sum("CASH"));
  const card = cents(sum("CARD"));
  const refund = String(sum("REFUND_DUE")).replace(/^-/, "");
  const paidRefunds = await tx.refundSettlement.findMany({
    where: { sale: { cashSessionId: sessionId } },
  });
  const remainingRefund = Math.max(
    0,
    cents(refund) -
      paidRefunds.reduce((n, r) => n + cents(r.amount.toString()), 0),
  );
  const movements = await tx.cashMovement.groupBy({
    by: ["kind"],
    where: { sessionId },
    _sum: { amount: true },
  });
  const movementSum = (kind: string) =>
    cents(
      movements.find((m) => m.kind === kind)?._sum.amount?.toString() || "0",
    );
  const cashIn = movementSum("IN");
  const cashOut = movementSum("OUT");
  return {
    cashIn: money(cashIn),
    cashOut: money(cashOut),
    cashSales: money(cash),
    cardSales: money(card),
    expectedAmount: money(cents(opening) + cash + cashIn - cashOut),
    refundDue: money(remainingRefund),
  };
}
export async function recordMovement(a: Actor, id: string, body: unknown) {
  requirePermission(a, "sell");
  const input = cashMovementSchema.parse(body);
  const amount = money(cents(input.amount));
  const requestHash = hash({
    sessionId: id,
    kind: input.kind,
    amount,
    reason: input.reason,
    userId: a.id,
  });
  return transaction(a, async (tx) => {
    const s = await tx.cashSession.findFirst({
      where: { id, register: { pharmacyId: a.pharmacyId } },
    });
    if (!s) throw new NotFoundException();
    if (s.openedBy !== a.id && a.role !== "ADMIN")
      throw new ForbiddenException(
        "Seul l’employé ayant ouvert la caisse ou un administrateur peut enregistrer un mouvement",
      );
    const prior = await tx.cashMovement.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (prior) {
      if (prior.sessionId !== id || prior.requestHash !== requestHash)
        throw new ConflictException("Clé de mouvement déjà utilisée");
      return prior;
    }
    if (s.closedAt) throw new ConflictException("Cette session est clôturée");
    const summary = await totals(tx, id, s.openingAmount.toString());
    if (input.kind === "OUT" && cents(amount) > cents(summary.expectedAmount))
      throw new ConflictException(
        "Retrait supérieur aux espèces attendues dans cette caisse",
      );
    const m = await tx.cashMovement.create({
      data: {
        sessionId: id,
        ...input,
        amount,
        requestHash,
        createdBy: a.id,
      },
    });
    await audit(tx, a, "CASH_MOVEMENT_RECORDED", m.id, {
      sessionId: id,
      kind: m.kind,
      amount,
      reason: m.reason,
    });
    await event(tx, a, "CASH_MOVEMENT_RECORDED", m);
    return m;
  });
}
export async function movementHistory(a: Actor, id: string, page: number) {
  requirePermission(a, "sell");
  return transaction(a, async (tx) => {
    const s = await tx.cashSession.findFirst({
      where: { id, register: { pharmacyId: a.pharmacyId } },
    });
    if (!s) throw new NotFoundException();
    const where = { sessionId: id };
    const items = await tx.cashMovement.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      skip: (page - 1) * 20,
    });
    return { items, total: await tx.cashMovement.count({ where }), page };
  });
}
export async function listRegisters(a: Actor) {
  requirePermission(a, "sell");
  return db.cashRegister.findMany({
    where: { pharmacyId: a.pharmacyId },
    include: { sessions: { where: { closedAt: null }, take: 1 } },
    orderBy: { name: "asc" },
  });
}
export async function createRegister(a: Actor, body: unknown) {
  requirePermission(a, "users");
  const input = cashRegisterSchema.parse(body);
  return transaction(a, async (tx) => {
    const r = await tx.cashRegister.create({
      data: { pharmacyId: a.pharmacyId, ...input },
    });
    await audit(tx, a, "CASH_REGISTER_CREATED", r.id);
    return r;
  });
}
export async function sessionDetail(a: Actor, id: string) {
  requirePermission(a, "sell");
  return transaction(a, async (tx) => {
    const session = await tx.cashSession.findFirst({
      where: { id, register: { pharmacyId: a.pharmacyId } },
      include: { register: true },
    });
    if (!session) throw new NotFoundException();
    return session.closedAt
      ? session
      : {
          ...session,
          ...(await totals(tx, id, session.openingAmount.toString())),
        };
  });
}
export async function sessionHistory(a: Actor, page: number) {
  requirePermission(a, "sell");
  const where = { register: { pharmacyId: a.pharmacyId } };
  const [items, total] = await Promise.all([
    db.cashSession.findMany({
      where,
      include: { register: true },
      orderBy: [{ openedAt: "desc" }, { id: "desc" }],
      take: 20,
      skip: (page - 1) * 20,
    }),
    db.cashSession.count({ where }),
  ]);
  return { items, total, page };
}
export async function openSession(a: Actor, body: unknown) {
  requirePermission(a, "sell");
  const input = cashOpenSchema.parse(body);
  const openingAmount = money(cents(input.openingAmount));
  const openingHash = hash({
    registerId: input.registerId,
    openingAmount,
    userId: a.id,
  });
  return transaction(a, async (tx) => {
    const register = await tx.cashRegister.findFirst({
      where: { id: input.registerId, pharmacyId: a.pharmacyId },
    });
    if (!register) throw new NotFoundException();
    const prior = await tx.cashSession.findUnique({
      where: { openingKey: input.openingKey },
    });
    if (prior) {
      if (prior.registerId !== register.id || prior.openingHash !== openingHash)
        throw new ConflictException("Clé d’ouverture déjà utilisée");
      return prior;
    }
    if (
      await tx.cashSession.findFirst({
        where: { registerId: register.id, closedAt: null },
      })
    )
      throw new ConflictException(
        "Une session est déjà ouverte sur cette caisse",
      );
    const s = await tx.cashSession.create({
      data: {
        registerId: register.id,
        openingKey: input.openingKey,
        openingHash,
        openingAmount,
        openedBy: a.id,
      },
    });
    await audit(tx, a, "CASH_SESSION_OPENED", s.id, {
      registerId: register.id,
      openingAmount,
    });
    await event(tx, a, "CASH_SESSION_OPENED", s);
    return s;
  });
}
export async function closeSession(a: Actor, id: string, body: unknown) {
  requirePermission(a, "sell");
  const input = cashCloseSchema.parse(body);
  const countedAmount = money(cents(input.countedAmount));
  const closingHash = hash({ countedAmount, reason: input.reason });
  return transaction(a, async (tx) => {
    const s = await tx.cashSession.findFirst({
      where: { id, register: { pharmacyId: a.pharmacyId } },
    });
    if (!s) throw new NotFoundException();
    if (s.openedBy !== a.id && a.role !== "ADMIN")
      throw new ForbiddenException(
        "Seul l’employé ayant ouvert la caisse ou un administrateur peut la clôturer",
      );
    if (s.closedAt) {
      if (s.closingHash !== closingHash)
        throw new ConflictException(
          "Clôture déjà enregistrée avec un autre comptage",
        );
      return s;
    }
    const summary = await totals(tx, id, s.openingAmount.toString());
    const difference = cents(countedAmount) - cents(summary.expectedAmount);
    if (difference !== 0 && input.reason.length < 5)
      throw new BadRequestException(
        "Justifiez l’écart de caisse (5 caractères minimum)",
      );
    const closed = await tx.cashSession.update({
      where: { id },
      data: {
        ...summary,
        countedAmount,
        difference: money(difference),
        closeReason: input.reason,
        closingHash,
        closedBy: a.id,
        closedAt: new Date(),
      },
    });
    await audit(tx, a, "CASH_SESSION_CLOSED", id, {
      ...summary,
      countedAmount,
      difference: money(difference),
      reason: input.reason,
    });
    await event(tx, a, "CASH_SESSION_CLOSED", closed);
    return closed;
  });
}
