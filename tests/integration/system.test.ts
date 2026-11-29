import "dotenv/config";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { PrismaClient } from "@prisma/client";
import { randomUUID, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
const testUrl = new URL(process.env.DATABASE_URL!);
testUrl.pathname = "/pharmaos_test";
const db = new PrismaClient({ datasourceUrl: testUrl.toString() });
const pharmacyId = randomUUID();
const otherId = randomUUID();
const secret = randomBytes(32).toString("hex");
const password = randomBytes(16).toString("hex");
const base = "http://127.0.0.1:4410/api/v1/";
const cloudBase = "http://127.0.0.1:4411/api/v1/sync/";
let cloud: ChildProcess;
let admin = "";
let cashier = "";
let pharmacist = "";
let stock = "";
let other = "";
let supplierId = "";
let defaultCashSessionId = "";
const children: ChildProcess[] = [];
function start(which: "local" | "cloud") {
  const p = spawn(
    process.execPath,
    ["--import", "tsx", `apps/${which}-api/src/main.ts`],
    {
      env: {
        ...process.env,
        DATABASE_URL: testUrl.toString(),
        CLOUD_DATABASE_URL: testUrl.toString(),
        PORT: "4410",
        CLOUD_PORT: "4411",
        CLOUD_URL: "http://127.0.0.1:4411",
        PHARMACY_ID: pharmacyId,
        SYNC_TOKEN: secret,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  p.stderr?.on("data", (data) => {
    if (process.env.TEST_VERBOSE) process.stderr.write(data);
  });
  children.push(p);
  return p;
}
async function ready(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error("Service indisponible : " + url);
}
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  cookie = admin,
  extra: Record<string, string> = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      "x-pharmaos-request": "1",
      cookie,
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers.get("set-cookie")?.split(";")[0] || "",
  };
}
async function login(email: string, id = pharmacyId) {
  return request("auth/login", "POST", { pharmacyId: id, email, password }, "");
}
async function product(
  options: {
    qty?: number;
    expired?: boolean;
    prescription?: boolean;
    price?: string;
    tenant?: string;
  } = {},
) {
  const tenant = options.tenant || pharmacyId;
  const p = await db.product.create({
    data: {
      pharmacyId: tenant,
      name: "Produit test " + randomUUID().slice(0, 6),
      price: options.price || "12.35",
      purchasePrice: "8.00",
      prescription: !!options.prescription,
      barcodes: {
        create: { pharmacyId: tenant, code: "TEST-" + randomUUID() },
      },
      batches: {
        create: {
          number: "TEST-" + randomUUID(),
          expiresAt: new Date(
            Date.now() + (options.expired ? -1 : 100) * 86400000,
          ),
          quantity: options.qty ?? 10,
          receivedQuantity: options.qty ?? 10,
        },
      },
    },
    include: { batches: true, barcodes: true },
  });
  return p;
}
const saleBody = (id: string, quantity = 1, key = randomUUID()) => ({
  idempotencyKey: key,
  cashSessionId: defaultCashSessionId,
  items: [{ productId: id, quantity }],
  method: "CASH",
  received: "100.00",
});
async function cloudRequest(
  path: string,
  method = "GET",
  body?: unknown,
  token = secret,
  tenant = pharmacyId,
) {
  const r = await fetch(cloudBase + path, {
    method,
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
      "x-pharmacy-id": tenant,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
}
beforeAll(async () => {
  await db.$connect();
  const all = ["sell", "catalog", "stock", "cancel", "reports", "users"];
  for (const name of all)
    await db.permission.upsert({
      where: { name },
      create: { name },
      update: {},
    });
  for (const [name, perms] of Object.entries({
    ADMIN: all,
    PHARMACIST: ["sell", "catalog", "stock", "cancel", "reports"],
    CASHIER: ["sell"],
    STOCK: ["stock", "catalog"],
  }))
    await db.role.upsert({
      where: { name },
      create: {
        name,
        permissions: { connect: perms.map((name) => ({ name })) },
      },
      update: { permissions: { set: perms.map((name) => ({ name })) } },
    });
  await db.pharmacy.createMany({
    data: [
      { id: pharmacyId, name: "TEST officine A" },
      { id: otherId, name: "TEST officine B" },
    ],
  });
  for (const role of ["ADMIN", "PHARMACIST", "CASHIER", "STOCK"]) {
    const r = await db.role.findUniqueOrThrow({ where: { name: role } });
    await db.user.create({
      data: {
        pharmacyId,
        name: role,
        email: role.toLowerCase() + "@test.example",
        passwordHash: await bcrypt.hash(password, 4),
        roleId: r.id,
      },
    });
  }
  const r = await db.role.findUniqueOrThrow({ where: { name: "ADMIN" } });
  await db.user.create({
    data: {
      pharmacyId: otherId,
      name: "Autre",
      email: "admin@test.example",
      passwordHash: await bcrypt.hash(password, 4),
      roleId: r.id,
    },
  });
  supplierId = (
    await db.supplier.create({ data: { pharmacyId, name: "TEST fournisseur" } })
  ).id;
  start("local");
  cloud = start("cloud");
  await Promise.all([ready(base + "auth/me"), ready(cloudBase + "status")]);
  admin = (await login("admin@test.example")).cookie;
  cashier = (await login("cashier@test.example")).cookie;
  pharmacist = (await login("pharmacist@test.example")).cookie;
  stock = (await login("stock@test.example")).cookie;
  other = (await login("admin@test.example", otherId)).cookie;
  expect(admin).toContain("pharmaos_session=");
  const register = await request("cash/registers", "POST", {
    name: "Caisse tests standard",
  });
  const session = await request("cash/sessions", "POST", {
    registerId: register.body.id,
    openingKey: randomUUID(),
    openingAmount: "100.00",
  });
  expect(session.status).toBe(201);
  defaultCashSessionId = session.body.id;
}, 30000);
afterAll(async () => {
  for (const p of children)
    if (p.exitCode === null) {
      p.kill();
      await Promise.race([
        once(p, "exit"),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
    }
  await db.$disconnect();
});
describe("API réelle avec PostgreSQL", () => {
  async function freshCash(openingAmount = "100.00", owner = admin) {
    const r = await request("cash/registers", "POST", {
      name: "Caisse " + randomUUID(),
    });
    expect(r.status).toBe(201);
    const s = await request(
      "cash/sessions",
      "POST",
      { registerId: r.body.id, openingKey: randomUUID(), openingAmount },
      owner,
    );
    expect(s.status).toBe(201);
    return { register: r.body, session: s.body };
  }
  it("caisse : ouverture idempotente et une seule session ouverte par caisse", async () => {
    const r = await request("cash/registers", "POST", {
      name: "Caisse double clic " + randomUUID(),
    });
    const input = {
      registerId: r.body.id,
      openingKey: randomUUID(),
      openingAmount: "150.00",
    };
    const [a, b] = await Promise.all([
      request("cash/sessions", "POST", input),
      request("cash/sessions", "POST", input),
    ]);
    expect(a.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(
      (
        await request("cash/sessions", "POST", {
          ...input,
          openingAmount: "151.00",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request("cash/sessions", "POST", {
          ...input,
          openingKey: randomUUID(),
        })
      ).status,
    ).toBe(409);
    await expect(
      db.cashSession.create({
        data: { registerId: r.body.id, openingAmount: "0" },
      }),
    ).rejects.toThrow();
    expect(
      await db.auditLog.count({
        where: { entityId: a.body.id, action: "CASH_SESSION_OPENED" },
      }),
    ).toBe(1);
  });
  it("mouvements : addition exacte, clôture figée et répétition après clôture", async () => {
    const { session } = await freshCash("200.00");
    const path = `cash/sessions/${session.id}`;
    const input = {
      idempotencyKey: randomUUID(),
      kind: "IN",
      amount: "50.10",
      reason: "Apport de monnaie",
    };
    const added = await request(path + "/movements", "POST", input);
    expect(added.status).toBe(201);
    expect(
      (
        await request(path + "/movements", "POST", {
          ...input,
          idempotencyKey: randomUUID(),
          kind: "OUT",
          amount: "20.05",
          reason: "Dépôt au coffre",
        })
      ).status,
    ).toBe(201);
    const p = await product();
    expect(
      (
        await request("sales", "POST", {
          ...saleBody(p.id),
          cashSessionId: session.id,
        })
      ).status,
    ).toBe(201);
    const detail = await request(path);
    expect(detail.body.expectedAmount).toBe("242.40");
    expect(detail.body.cashIn).toBe("50.10");
    expect(detail.body.cashOut).toBe("20.05");
    const closed = await request(path + "/close", "POST", {
      countedAmount: "242.40",
    });
    expect(closed.status).toBe(201);
    expect(Number(closed.body.difference)).toBe(0);
    expect(Number(closed.body.cashIn)).toBe(50.1);
    expect(Number(closed.body.cashOut)).toBe(20.05);
    expect((await request(path + "/movements", "POST", input)).body.id).toBe(
      added.body.id,
    );
    expect(
      (
        await request(path + "/movements", "POST", {
          ...input,
          idempotencyKey: randomUUID(),
        })
      ).status,
    ).toBe(409);
    expect((await request(path)).body).toMatchObject(closed.body);
  });
  it("mouvements : double clic, conflit de clé, audit unique et livraison cloud", async () => {
    const { session } = await freshCash();
    const path = `cash/sessions/${session.id}/movements`;
    const input = {
      idempotencyKey: randomUUID(),
      kind: "IN",
      amount: "25.00",
      reason: "Apport de monnaie",
    };
    const results = await Promise.all([
      request(path, "POST", input),
      request(path, "POST", input),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    const id = results[0].body.id;
    expect(results[1].body.id).toBe(id);
    expect(
      (await request(path, "POST", { ...input, amount: "26.00" })).status,
    ).toBe(409);
    expect(
      await db.cashMovement.count({ where: { sessionId: session.id } }),
    ).toBe(1);
    expect(
      await db.auditLog.count({
        where: { entityId: id, action: "CASH_MOVEMENT_RECORDED" },
      }),
    ).toBe(1);
    const events = await db.outboxEvent.findMany({
      where: {
        pharmacyId,
        type: "CASH_MOVEMENT_RECORDED",
        payload: { path: ["id"], equals: id },
      },
    });
    expect(events).toHaveLength(1);
    const e = events[0];
    const envelope = { id: e.id, pharmacyId, type: e.type, payload: e.payload };
    expect(
      (await cloudRequest("events", "POST", { events: [envelope] })).status,
    ).toBe(201);
    expect(
      (await cloudRequest("events", "POST", { events: [envelope] })).status,
    ).toBe(201);
    expect(await db.inboxEvent.count({ where: { id: e.id } })).toBe(1);
  });
  it("mouvements : isolation, auteur de session et validation des montants", async () => {
    const { session } = await freshCash("100", cashier);
    const path = `cash/sessions/${session.id}/movements`;
    const input = {
      idempotencyKey: randomUUID(),
      kind: "IN",
      amount: "10.00",
      reason: "Apport de monnaie",
    };
    for (const [cookie, status] of [
      [other, 404],
      [stock, 403],
      [pharmacist, 403],
    ] as const)
      expect((await request(path, "POST", input, cookie)).status).toBe(status);
    expect((await request(path, "GET", undefined, other)).status).toBe(404);
    expect((await request(path, "GET", undefined, stock)).status).toBe(403);
    for (const amount of ["0", "-1", "1.001", "100000000.00", "NaN"])
      expect(
        (await request(path, "POST", { ...input, amount }, cashier)).status,
      ).toBe(400);
    expect(
      (await request(path, "POST", { ...input, reason: "     " }, cashier))
        .status,
    ).toBe(400);
    expect(
      (await request(path, "POST", { ...input, kind: "INVALID" }, cashier))
        .status,
    ).toBe(400);
    expect((await request(path, "POST", input, cashier)).status).toBe(201);
    expect(
      (
        await request(
          path,
          "POST",
          { ...input, idempotencyKey: randomUUID() },
          admin,
        )
      ).status,
    ).toBe(201);
    const m = await db.cashMovement.findFirstOrThrow({
      where: { sessionId: session.id },
    });
    await expect(
      db.cashMovement.create({
        data: {
          ...m,
          id: randomUUID(),
          idempotencyKey: randomUUID(),
          amount: "-1",
        },
      }),
    ).rejects.toThrow();
  });
  it("mouvements : deux retraits concurrents ne rendent jamais le solde négatif", async () => {
    const { session } = await freshCash("100");
    const path = `cash/sessions/${session.id}/movements`;
    const input = { kind: "OUT", amount: "70.00", reason: "Dépôt au coffre" };
    const results = await Promise.all([
      request(path, "POST", { ...input, idempotencyKey: randomUUID() }),
      request(path, "POST", { ...input, idempotencyKey: randomUUID() }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      (await request(`cash/sessions/${session.id}`)).body.expectedAmount,
    ).toBe("30.00");
    expect(
      await db.cashMovement.count({ where: { sessionId: session.id } }),
    ).toBe(1);
    expect(
      (
        await request(path, "POST", {
          ...input,
          amount: "30.00",
          idempotencyKey: randomUUID(),
        })
      ).status,
    ).toBe(201);
    expect(
      (await request(`cash/sessions/${session.id}`)).body.expectedAmount,
    ).toBe("0.00");
  });
  it("mouvements : concurrence avec clôture sans mouvement perdu", async () => {
    const { session } = await freshCash("100");
    const path = `cash/sessions/${session.id}`;
    const [movement, closed] = await Promise.all([
      request(path + "/movements", "POST", {
        idempotencyKey: randomUUID(),
        kind: "IN",
        amount: "20.00",
        reason: "Apport concurrent",
      }),
      request(path + "/close", "POST", {
        countedAmount: "100.00",
        reason: "Test de concurrence",
      }),
    ]);
    expect(closed.status).toBe(201);
    expect([201, 409]).toContain(movement.status);
    expect(Number(closed.body.expectedAmount)).toBe(
      movement.status === 201 ? 120 : 100,
    );
    expect(Number(closed.body.cashIn)).toBe(movement.status === 201 ? 20 : 0);
    expect(
      await db.cashMovement.count({ where: { sessionId: session.id } }),
    ).toBe(movement.status === 201 ? 1 : 0);
  });
  it("mouvements : historique paginé sans doublons", async () => {
    const { session } = await freshCash();
    const path = `cash/sessions/${session.id}/movements`;
    for (let i = 0; i < 21; i++)
      expect(
        (
          await request(path, "POST", {
            idempotencyKey: randomUUID(),
            kind: "IN",
            amount: "0.01",
            reason: "Apport test pagination",
          })
        ).status,
      ).toBe(201);
    const a = await request(path);
    const b = await request(path + "?page=2");
    expect(a.body.total).toBe(21);
    expect(a.body.items).toHaveLength(20);
    expect(b.body.items).toHaveLength(1);
    expect(
      new Set([...a.body.items, ...b.body.items].map((m) => m.id)).size,
    ).toBe(21);
    expect((await request(path + "?page=0")).status).toBe(400);
  });
  it("caisse : isole les sessions et applique les permissions", async () => {
    const c = await freshCash("0", cashier);
    expect(
      (
        await request(
          "cash/registers",
          "POST",
          { name: "Non autorisé" },
          cashier,
        )
      ).status,
    ).toBe(403);
    expect(
      (await request("cash/registers", "GET", undefined, stock)).status,
    ).toBe(403);
    expect(
      (await request("cash/sessions/" + c.session.id, "GET", undefined, other))
        .status,
    ).toBe(404);
    expect(
      (
        await request(
          "cash/sessions/" + c.session.id + "/close",
          "POST",
          { countedAmount: "0" },
          other,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await request(
          "cash/sessions/" + c.session.id + "/close",
          "POST",
          { countedAmount: "0" },
          pharmacist,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await request(
          "cash/sessions/" + c.session.id + "/close",
          "POST",
          { countedAmount: "0" },
          admin,
        )
      ).status,
    ).toBe(201);
  });
  it("caisse : bloque les nouvelles ventes sans session et après clôture, mais permet leur répétition idempotente", async () => {
    const c = await freshCash();
    const p = await product();
    const input = { ...saleBody(p.id), cashSessionId: c.session.id };
    const noSession = { ...input, cashSessionId: undefined };
    expect((await request("sales", "POST", noSession)).status).toBe(400);
    const sale = await request("sales", "POST", input);
    expect(sale.status).toBe(201);
    expect(
      (
        await request("cash/sessions/" + c.session.id + "/close", "POST", {
          countedAmount: "112.35",
        })
      ).status,
    ).toBe(201);
    expect((await request("sales", "POST", input)).body.id).toBe(sale.body.id);
    expect(
      (
        await request("sales", "POST", {
          ...input,
          idempotencyKey: randomUUID(),
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(9);
  });
  it("caisse : sépare les cartes, la monnaie rendue et les remboursements seulement dus", async () => {
    const c = await freshCash("200.00");
    const p = await product();
    const sale = await request("sales", "POST", {
      ...saleBody(p.id),
      cashSessionId: c.session.id,
    });
    await request("sales", "POST", {
      ...saleBody(p.id),
      cashSessionId: c.session.id,
      method: "CARD",
      received: "12.35",
      externalConfirmed: true,
    });
    await request("sales/" + sale.body.id + "/cancel", "POST", {
      reason: "Annulation test caisse",
    });
    const d = await request("cash/sessions/" + c.session.id);
    expect(d.body.expectedAmount).toBe("212.35");
    expect(d.body.cashSales).toBe("12.35");
    expect(d.body.cardSales).toBe("12.35");
    expect(d.body.refundDue).toBe("12.35");
  });
  it("caisse : exige une justification et fige une clôture idempotente", async () => {
    const c = await freshCash();
    const path = "cash/sessions/" + c.session.id + "/close";
    expect((await request(path, "POST", { countedAmount: "-1" })).status).toBe(
      400,
    );
    expect(
      (await request(path, "POST", { countedAmount: "95.00" })).status,
    ).toBe(400);
    expect(
      (await db.cashSession.findUniqueOrThrow({ where: { id: c.session.id } }))
        .closedAt,
    ).toBeNull();
    const input = {
      countedAmount: "95.00",
      reason: "Écart après double comptage",
    };
    const results = await Promise.all([
      request(path, "POST", input),
      request(path, "POST", input),
    ]);
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(results[0].body.difference).toBe("-5");
    expect(
      (await request(path, "POST", { ...input, countedAmount: "100.00" }))
        .status,
    ).toBe(409);
    expect(
      await db.auditLog.count({
        where: { entityId: c.session.id, action: "CASH_SESSION_CLOSED" },
      }),
    ).toBe(1);
    expect(
      await db.outboxEvent.count({
        where: {
          pharmacyId,
          type: "CASH_SESSION_CLOSED",
          payload: { path: ["id"], equals: c.session.id },
        },
      }),
    ).toBe(1);
    const next = await request("cash/sessions", "POST", {
      registerId: c.register.id,
      openingKey: randomUUID(),
      openingAmount: "95.00",
    });
    expect(next.status).toBe(201);
    expect(next.body.id).not.toBe(c.session.id);
  });
  it("caisse : une vente concurrente à la clôture est incluse ou refusée sans perte", async () => {
    const c = await freshCash();
    const p = await product();
    const [sale, closed] = await Promise.all([
      request("sales", "POST", {
        ...saleBody(p.id),
        cashSessionId: c.session.id,
      }),
      request("cash/sessions/" + c.session.id + "/close", "POST", {
        countedAmount: "100.00",
        reason: "Contrôle concurrence deux postes",
      }),
    ]);
    expect(closed.status).toBe(201);
    expect([201, 409]).toContain(sale.status);
    expect(Number(closed.body.expectedAmount)).toBe(
      sale.status === 201 ? 112.35 : 100,
    );
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(sale.status === 201 ? 9 : 10);
  });
  it("authentification, refus des mauvais mots de passe et session révocable", async () => {
    expect((await request("auth/me", "GET", undefined, "")).status).toBe(401);
    expect(
      (
        await request(
          "auth/login",
          "POST",
          { pharmacyId, email: "admin@test.example", password: "incorrect" },
          "",
        )
      ).status,
    ).toBe(401);
    const c = (await login("admin@test.example")).cookie;
    expect((await request("auth/me", "GET", undefined, c)).status).toBe(200);
    expect((await request("auth/logout", "POST", {}, c)).status).toBe(201);
    expect((await request("auth/me", "GET", undefined, c)).status).toBe(401);
  });
  it("vérifie les permissions serveur et la protection CSRF", async () => {
    expect((await request("users", "GET", undefined, cashier)).status).toBe(
      403,
    );
    const p = await product();
    expect((await request("sales", "POST", saleBody(p.id), stock)).status).toBe(
      403,
    );
    expect(
      (
        await request("sales", "POST", saleBody(p.id), admin, {
          "x-pharmaos-request": "",
        })
      ).status,
    ).toBe(403);
  });
  it("recherche par code-barres et isolation entre pharmacies", async () => {
    const p = await product();
    expect(
      (await request("products/barcode/" + p.barcodes[0].code)).body.id,
    ).toBe(p.id);
    expect(
      (
        await request(
          "products/barcode/" + p.barcodes[0].code,
          "GET",
          undefined,
          other,
        )
      ).status,
    ).toBe(400);
    expect((await request("sales", "POST", saleBody(p.id), other)).status).toBe(
      404,
    );
    expect(
      (
        await request(
          "stock/adjust",
          "POST",
          { batchId: p.batches[0].id, quantity: 99, reason: "test isolation" },
          other,
        )
      ).status,
    ).toBe(404);
  });
  it("enregistre vente, paiement, allocations, audit et outbox atomiquement", async () => {
    const p = await product();
    const r = await request("sales", "POST", saleBody(p.id, 3));
    expect(r.status).toBe(201);
    expect(r.body.total).toBe("37.05");
    expect(r.body.payments[0].change).toBe("62.95");
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(7);
    expect(
      await db.stockMovement.count({
        where: { reference: r.body.id, kind: "SALE" },
      }),
    ).toBe(1);
    expect(
      await db.outboxEvent.count({
        where: { pharmacyId, payload: { path: ["id"], equals: r.body.id } },
      }),
    ).toBe(1);
  });
  it("bloque les lots périmés et ne persiste aucune vente rejetée", async () => {
    const p = await product({ expired: true });
    const input = saleBody(p.id);
    expect((await request("sales", "POST", input)).status).toBe(409);
    expect(
      await db.sale.count({
        where: { pharmacyId, idempotencyKey: input.idempotencyKey },
      }),
    ).toBe(0);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(10);
  });
  it("prend les lots en FEFO avec affectations explicites", async () => {
    const p = await product({ qty: 5 });
    const early = await db.stockBatch.create({
      data: {
        productId: p.id,
        number: "EARLY",
        quantity: 2,
        receivedQuantity: 2,
        expiresAt: new Date(Date.now() + 10 * 86400000),
      },
    });
    const r = await request("sales", "POST", saleBody(p.id, 3));
    expect(r.status).toBe(201);
    expect(
      r.body.items[0].batches.find((b: any) => b.batchId === early.id).quantity,
    ).toBe(2);
    expect(
      r.body.items[0].batches.find((b: any) => b.batchId === p.batches[0].id)
        .quantity,
    ).toBe(1);
  });
  it("annule la transaction entière si un article manque", async () => {
    const p = await product();
    const missing = await product({ qty: 0 });
    const input = {
      ...saleBody(p.id),
      items: [
        { productId: p.id, quantity: 1 },
        { productId: missing.id, quantity: 1 },
      ],
    };
    expect((await request("sales", "POST", input)).status).toBe(409);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(10);
    expect(
      await db.sale.count({
        where: { pharmacyId, idempotencyKey: input.idempotencyKey },
      }),
    ).toBe(0);
  });
  it("deux caisses ne peuvent vendre la dernière unité simultanément", async () => {
    const p = await product({ qty: 1 });
    const results = await Promise.all([
      request("sales", "POST", saleBody(p.id)),
      request("sales", "POST", saleBody(p.id), cashier),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(0);
  });
  it("répéter simultanément une vente ne déduit le stock qu’une fois", async () => {
    const p = await product({ qty: 5 });
    const input = saleBody(p.id);
    const results = await Promise.all([
      request("sales", "POST", input),
      request("sales", "POST", input),
    ]);
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(4);
    expect(
      (
        await request("sales", "POST", {
          ...input,
          items: [{ productId: p.id, quantity: 2 }],
        })
      ).status,
    ).toBe(409);
  });
  it("contrôle l’ordonnance sans privilège implicite administrateur", async () => {
    const p = await product({ prescription: true });
    const input = {
      ...saleBody(p.id),
      prescriptionReference: "Contrôle TEST sans identité",
    };
    expect((await request("sales", "POST", input, cashier)).status).toBe(403);
    expect((await request("sales", "POST", input, admin)).status).toBe(403);
    expect(
      (await request("sales", "POST", saleBody(p.id), pharmacist)).status,
    ).toBe(400);
    const r = await request("sales", "POST", input, pharmacist);
    expect(r.status).toBe(201);
    expect(r.body.approvedBy).toBeTruthy();
  });
  it("interdit de contourner le contrôle d’ordonnance par l’édition du catalogue", async () => {
    const p = await product({ prescription: true });
    const result = await request("products/" + p.id, "PUT", {
      name: p.name,
      barcode: p.barcodes[0].code,
      price: "12.35",
      purchasePrice: "8.00",
      prescription: false,
    });
    expect(result.status).toBe(403);
    expect(
      (await db.product.findUniqueOrThrow({ where: { id: p.id } }))
        .prescription,
    ).toBe(true);
  });
  it("refuse espèces insuffisantes et carte sans confirmation externe", async () => {
    const p = await product();
    expect(
      (await request("sales", "POST", { ...saleBody(p.id), received: "0.10" }))
        .status,
    ).toBe(400);
    expect(
      (
        await request("sales", "POST", {
          ...saleBody(p.id),
          method: "CARD",
          received: "12.35",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request("sales", "POST", {
          ...saleBody(p.id),
          method: "CARD",
          received: "12.35",
          externalConfirmed: true,
        })
      ).status,
    ).toBe(201);
  });
  it("réception fournisseur atomique et refus des réceptions répétées", async () => {
    const p = await product({ qty: 0 });
    const order = await request("orders", "POST", {
      supplierId,
      items: [{ productId: p.id, quantity: 4 }],
    });
    expect(order.status).toBe(201);
    const input = {
      idempotencyKey: randomUUID(),
      batches: [
        {
          productId: p.id,
          number: "RECEIVED-" + randomUUID(),
          quantity: 4,
          expiresAt: new Date(Date.now() + 100 * 86400000).toISOString(),
        },
      ],
    };
    expect(
      (
        await request("orders/" + order.body.id + "/receive", "POST", {
          ...input,
          batches: [{ ...input.batches[0], quantity: 5 }],
        })
      ).status,
    ).toBe(400);
    expect(
      await db.purchaseReceipt.count({ where: { orderId: order.body.id } }),
    ).toBe(0);
    expect(
      (await request("orders/" + order.body.id + "/receive", "POST", input))
        .status,
    ).toBe(201);
    expect(
      (await request("orders/" + order.body.id + "/receive", "POST", input))
        .status,
    ).toBe(201);
    expect(
      await db.stockBatch.count({
        where: { receipt: { orderId: order.body.id } },
      }),
    ).toBe(1);
  });
  it("réceptions partielles : reliquat indépendant du stock vendu, plusieurs articles et clôture", async () => {
    const p = await product({ qty: 0 });
    const q = await product({ qty: 0 });
    const order = await request("orders", "POST", {
      supplierId,
      items: [
        { productId: p.id, quantity: 4 },
        { productId: q.id, quantity: 2 },
      ],
    });
    const path = `orders/${order.body.id}/receive`;
    const batch = {
      productId: p.id,
      number: "PARTIAL",
      quantity: 2,
      expiresAt: new Date(Date.now() + 8640000000).toISOString(),
    };
    const first = await request(path, "POST", {
      idempotencyKey: randomUUID(),
      batches: [batch],
    });
    expect(first.status).toBe(201);
    expect(
      (
        await request(path, "POST", {
          idempotencyKey: randomUUID(),
          batches: [{ ...batch, expiresAt: "2031-01-01T00:00:00Z" }],
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await db.purchaseOrder.findUniqueOrThrow({
          where: { id: order.body.id },
        })
      ).status,
    ).toBe("PARTIALLY_RECEIVED");
    expect((await request("sales", "POST", saleBody(p.id))).status).toBe(201);
    expect(
      (
        await request(path, "POST", {
          idempotencyKey: randomUUID(),
          batches: [{ ...batch, quantity: 3 }],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(path, "POST", {
          idempotencyKey: randomUUID(),
          batches: [batch, { ...batch, productId: q.id }],
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await db.purchaseOrder.findUniqueOrThrow({
          where: { id: order.body.id },
        })
      ).status,
    ).toBe("RECEIVED");
    expect(
      (
        await request(path, "POST", {
          idempotencyKey: randomUUID(),
          batches: [batch],
        })
      ).status,
    ).toBe(409);
    const rows = (await request("orders")).body.find(
      (o: any) => o.id === order.body.id,
    );
    expect(rows.receipts).toHaveLength(2);
    expect(
      rows.receipts
        .flatMap((r: any) => r.batches)
        .reduce((n: number, b: any) => n + b.receivedQuantity, 0),
    ).toBe(6);
  });
  it("réceptions partielles : doublons concurrents, conflits et audit unique", async () => {
    const p = await product({ qty: 0 });
    const o = await request("orders", "POST", {
      supplierId,
      items: [{ productId: p.id, quantity: 4 }],
    });
    const path = `orders/${o.body.id}/receive`;
    const input = {
      idempotencyKey: randomUUID(),
      batches: [
        {
          productId: p.id,
          number: "DOUBLE",
          quantity: 2,
          expiresAt: new Date(Date.now() + 8640000000).toISOString(),
        },
      ],
    };
    const results = await Promise.all([
      request(path, "POST", input),
      request(path, "POST", input),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(
      (
        await request(path, "POST", {
          ...input,
          batches: [{ ...input.batches[0], quantity: 1 }],
        })
      ).status,
    ).toBe(409);
    expect(
      await db.auditLog.count({
        where: { entityId: results[0].body.id, action: "STOCK_RECEIVED" },
      }),
    ).toBe(1);
    expect(
      await db.outboxEvent.count({
        where: {
          pharmacyId,
          type: "STOCK_RECEIVED",
          payload: { path: ["receipt", "id"], equals: results[0].body.id },
        },
      }),
    ).toBe(1);
    const competing = await Promise.all([
      request(path, "POST", { ...input, idempotencyKey: randomUUID() }),
      request(path, "POST", { ...input, idempotencyKey: randomUUID() }),
    ]);
    expect(competing.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      await db.purchaseReceipt.count({ where: { orderId: o.body.id } }),
    ).toBe(2);
  });
  it("réceptions partielles : droits, isolation et rejet atomique d’un lot invalide", async () => {
    const p = await product({ qty: 0 });
    const q = await product({ qty: 0 });
    const o = await request("orders", "POST", {
      supplierId,
      items: [{ productId: p.id, quantity: 4 }],
    });
    const path = `orders/${o.body.id}/receive`;
    const input = {
      idempotencyKey: randomUUID(),
      batches: [
        {
          productId: p.id,
          number: "VALID",
          quantity: 1,
          expiresAt: new Date(Date.now() + 8640000000).toISOString(),
        },
      ],
    };
    expect((await request(path, "POST", input, cashier)).status).toBe(403);
    expect((await request(path, "POST", input, other)).status).toBe(404);
    for (const invalid of [
      { ...input.batches[0], productId: q.id },
      { ...input.batches[0], expiresAt: "2020-01-01T00:00:00Z" },
      { ...input.batches[0], quantity: 0 },
    ])
      expect(
        (
          await request(path, "POST", {
            ...input,
            batches: [input.batches[0], invalid],
          })
        ).status,
      ).toBe(400);
    expect(
      (await request(path, "POST", { batches: input.batches })).status,
    ).toBe(400);
    expect(
      await db.purchaseReceipt.count({ where: { orderId: o.body.id } }),
    ).toBe(0);
    expect(
      (await db.purchaseOrder.findUniqueOrThrow({ where: { id: o.body.id } }))
        .status,
    ).toBe("ORDERED");
    expect((await request(path, "POST", input, stock)).status).toBe(201);
  });
  it("retours : quarantaine, doublon concurrent, quantité maximale et annulation bloquée", async () => {
    const p = await product({ qty: 4 });
    const sale = await request("sales", "POST", saleBody(p.id, 2));
    const allocation = sale.body.items[0].batches[0];
    const path = `sales/${sale.body.id}/returns`;
    const beforeReturn = await request("dashboard");
    const input = {
      idempotencyKey: randomUUID(),
      reason: "Retour client fictif",
      lines: [{ allocationId: allocation.id, quantity: 1 }],
    };
    const results = await Promise.all([
      request(path, "POST", input),
      request(path, "POST", input),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: allocation.batchId },
        })
      ).quantity,
    ).toBe(2);
    expect((await request(path)).body.refundDue).toBe("12.35");
    const afterReturn = await request("dashboard");
    expect(
      Number(beforeReturn.body.total) - Number(afterReturn.body.total),
    ).toBeCloseTo(12.35, 2);
    expect(
      Number(afterReturn.body.grossTotal) -
        Number(afterReturn.body.returnedTotal),
    ).toBeCloseTo(Number(afterReturn.body.total), 2);
    expect(
      (
        await request(path, "POST", {
          ...input,
          idempotencyKey: randomUUID(),
          lines: [{ allocationId: allocation.id, quantity: 2 }],
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(path, "POST", {
          ...input,
          reason: "Autre motif de retour",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(`sales/${sale.body.id}/cancel`, "POST", {
          reason: "Annulation interdite",
        })
      ).status,
    ).toBe(409);
    expect(
      await db.auditLog.count({
        where: { action: "SALE_RETURNED", entityId: results[0].body.id },
      }),
    ).toBe(1);
    expect(
      (
        await request(
          path,
          "POST",
          { ...input, idempotencyKey: randomUUID() },
          cashier,
        )
      ).status,
    ).toBe(403);
    expect((await request(path, "GET", undefined, other)).status).toBe(404);
    const lastUnit = await Promise.all([
      request(path, "POST", { ...input, idempotencyKey: randomUUID() }),
      request(path, "POST", { ...input, idempotencyKey: randomUUID() }),
    ]);
    expect(lastUnit.map((r) => r.status).sort()).toEqual([201, 409]);
  });
  it("quarantaine : contrôle pharmacien, remise unique et dates périmées", async () => {
    const p = await product({ qty: 2 });
    const sale = await request("sales", "POST", saleBody(p.id, 2));
    const allocation = sale.body.items[0].batches[0];
    const r = await request(`sales/${sale.body.id}/returns`, "POST", {
      idempotencyKey: randomUUID(),
      reason: "Retour pour contrôle",
      lines: [{ allocationId: allocation.id, quantity: 1 }],
    });
    const path = `quarantine/${r.body.lines[0].id}/resolve`;
    const input = { status: "RESTOCKED", reason: "Contrôle physique effectué" };
    expect((await request(path, "POST", input)).status).toBe(403);
    expect((await request(path, "POST", input, stock)).status).toBe(403);
    const results = await Promise.all([
      request(path, "POST", input, pharmacist),
      request(path, "POST", input, pharmacist),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: allocation.batchId },
        })
      ).quantity,
    ).toBe(1);
    expect(
      await db.stockMovement.count({
        where: { reference: r.body.lines[0].id, kind: "RETURN_RELEASE" },
      }),
    ).toBe(1);
    expect(
      (
        await request(
          path,
          "POST",
          { ...input, status: "DISPOSED" },
          pharmacist,
        )
      ).status,
    ).toBe(409);
    const second = await request(`sales/${sale.body.id}/returns`, "POST", {
      idempotencyKey: randomUUID(),
      reason: "Deuxième retour test",
      lines: [{ allocationId: allocation.id, quantity: 1 }],
    });
    await db.stockBatch.update({
      where: { id: allocation.batchId },
      data: { expiresAt: new Date("2020-01-01") },
    });
    const secondPath = `quarantine/${second.body.lines[0].id}/resolve`;
    expect((await request(secondPath, "POST", input, pharmacist)).status).toBe(
      409,
    );
    expect(
      (
        await request(
          secondPath,
          "POST",
          { ...input, status: "DISPOSED" },
          pharmacist,
        )
      ).status,
    ).toBe(201);
    expect(
      (await request("quarantine", "GET", undefined, other)).body.items.some(
        (l: any) => l.id === r.body.lines[0].id,
      ),
    ).toBe(false);
  });
  it("remboursement espèces : montant dû, sortie unique, clôture et répétition", async () => {
    const c = await freshCash("100");
    const p = await product();
    const sale = await request("sales", "POST", {
      ...saleBody(p.id),
      cashSessionId: c.session.id,
    });
    await request(`sales/${sale.body.id}/cancel`, "POST", {
      reason: "Annulation test remboursement",
    });
    const path = `sales/${sale.body.id}/refunds`;
    const input = {
      idempotencyKey: randomUUID(),
      amount: "12.35",
      method: "CASH",
      cashSessionId: c.session.id,
      reason: "Règlement espèces confirmé",
    };
    expect(
      (await request(path, "POST", { ...input, amount: "13.00" })).status,
    ).toBe(409);
    const results = await Promise.all([
      request(path, "POST", input),
      request(path, "POST", input),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(
      (await request(`sales/${sale.body.id}/returns`)).body.refundDue,
    ).toBe("0.00");
    const detail = await request(`cash/sessions/${c.session.id}`);
    expect(detail.body.expectedAmount).toBe("100.00");
    expect(detail.body.cashOut).toBe("12.35");
    expect(detail.body.refundDue).toBe("0.00");
    expect(
      (await request(path, "POST", { ...input, idempotencyKey: randomUUID() }))
        .status,
    ).toBe(409);
    expect(
      (
        await request(`cash/sessions/${c.session.id}/close`, "POST", {
          countedAmount: "100.00",
        })
      ).status,
    ).toBe(201);
    expect((await request(path, "POST", input)).body.id).toBe(
      results[0].body.id,
    );
    expect(
      await db.cashMovement.count({
        where: { id: results[0].body.cashMovementId },
      }),
    ).toBe(1);
  });
  it("remboursement : refus caisse vide/fermée, isolation et confirmation carte", async () => {
    const c = await freshCash("0");
    const p = await product();
    const sale = await request("sales", "POST", saleBody(p.id));
    await request(`sales/${sale.body.id}/cancel`, "POST", {
      reason: "Erreur test remboursement",
    });
    const path = `sales/${sale.body.id}/refunds`;
    const input = {
      idempotencyKey: randomUUID(),
      amount: "12.35",
      method: "CASH",
      cashSessionId: c.session.id,
      reason: "Règlement de démonstration",
    };
    expect((await request(path, "POST", input)).status).toBe(409);
    expect((await request(path, "POST", input, other)).status).toBe(404);
    expect((await request(path, "POST", input, cashier)).status).toBe(403);
    await request(`cash/sessions/${c.session.id}/close`, "POST", {
      countedAmount: "0",
    });
    expect((await request(path, "POST", input)).status).toBe(409);
    const card = {
      ...input,
      cashSessionId: undefined,
      method: "CARD",
      externalReference: "TPE-TEST-1",
    };
    expect((await request(path, "POST", card)).status).toBe(400);
    expect(
      (
        await request(path, "POST", {
          ...card,
          amount: "5.00",
          externalConfirmed: true,
        })
      ).status,
    ).toBe(201);
    expect(
      (await request(`sales/${sale.body.id}/returns`)).body.refundDue,
    ).toBe("7.35");
    expect(
      (
        await request(path, "POST", {
          ...card,
          idempotencyKey: randomUUID(),
          amount: "7.35",
          externalConfirmed: true,
          externalReference: "TPE-TEST-2",
        })
      ).status,
    ).toBe(201);
    expect(
      (await request(`sales/${sale.body.id}/returns`)).body.refundDue,
    ).toBe("0.00");
  });
  it("remboursement concurrent à clôture : sortie incluse ou refusée", async () => {
    const c = await freshCash("100");
    const p = await product();
    const sale = await request("sales", "POST", saleBody(p.id));
    await request(`sales/${sale.body.id}/cancel`, "POST", {
      reason: "Erreur test concurrence",
    });
    const [refund, closed] = await Promise.all([
      request(`sales/${sale.body.id}/refunds`, "POST", {
        idempotencyKey: randomUUID(),
        amount: "12.35",
        method: "CASH",
        cashSessionId: c.session.id,
        reason: "Règlement concurrent",
      }),
      request(`cash/sessions/${c.session.id}/close`, "POST", {
        countedAmount: "100",
        reason: "Test de concurrence",
      }),
    ]);
    expect(closed.status).toBe(201);
    expect([201, 409]).toContain(refund.status);
    expect(Number(closed.body.expectedAmount)).toBe(
      refund.status === 201 ? 87.65 : 100,
    );
  });
  it("annulation traçable, compensatrice et répétable sans surstock", async () => {
    const p = await product();
    const sale = await request("sales", "POST", saleBody(p.id, 2));
    expect(
      (
        await request(
          "sales/" + sale.body.id + "/cancel",
          "POST",
          { reason: "Erreur de caisse" },
          cashier,
        )
      ).status,
    ).toBe(403);
    await request("sales/" + sale.body.id + "/cancel", "POST", {
      reason: "Erreur de caisse",
    });
    await request("sales/" + sale.body.id + "/cancel", "POST", {
      reason: "Erreur de caisse",
    });
    expect(
      (
        await db.stockBatch.findUniqueOrThrow({
          where: { id: p.batches[0].id },
        })
      ).quantity,
    ).toBe(10);
    expect(
      await db.stockMovement.count({
        where: { reference: sale.body.id, kind: "CANCELLATION" },
      }),
    ).toBe(1);
    expect(
      (await db.sale.findUniqueOrThrow({ where: { id: sale.body.id } })).status,
    ).toBe("CANCELLED");
    expect(
      await db.payment.count({
        where: { saleId: sale.body.id, method: "REFUND_DUE" },
      }),
    ).toBe(1);
  });
  it("la contrainte SQL interdit un stock négatif", async () => {
    const p = await product();
    await expect(
      db.stockBatch.update({
        where: { id: p.batches[0].id },
        data: { quantity: -1 },
      }),
    ).rejects.toThrow();
  });
  it("cloud : authentification, répétitions, conflits et isolation", async () => {
    const event = {
      id: randomUUID(),
      pharmacyId,
      type: "STOCK_ADJUSTED",
      payload: { test: true },
    };
    expect(
      (await cloudRequest("events", "POST", { events: [event] }, "bad")).status,
    ).toBe(401);
    expect(
      (
        await cloudRequest("events", "POST", {
          events: [{ ...event, pharmacyId: otherId }],
        })
      ).status,
    ).toBe(401);
    expect(
      (await cloudRequest("events", "POST", { events: [event] })).status,
    ).toBe(201);
    expect(
      (await cloudRequest("events", "POST", { events: [event] })).status,
    ).toBe(201);
    expect(await db.inboxEvent.count({ where: { id: event.id } })).toBe(1);
    expect(
      (
        await cloudRequest("events", "POST", {
          events: [{ ...event, payload: { changed: true } }],
        })
      ).status,
    ).toBe(409);
    expect(
      (await cloudRequest("changes")).body.events.every(
        (e: any) => e.pharmacyId === pharmacyId,
      ),
    ).toBe(true);
    expect(
      (await cloudRequest("status", "GET", undefined, secret, otherId)).status,
    ).toBe(401);
  });
  it("coupure cloud, vente locale, reprise et accusé de réception", async () => {
    cloud.kill();
    await once(cloud, "exit");
    const p = await product();
    const sale = await request("sales", "POST", saleBody(p.id));
    expect(sale.status).toBe(201);
    await request("sync/run", "POST", {});
    const event = await db.outboxEvent.findFirstOrThrow({
      where: { pharmacyId, payload: { path: ["id"], equals: sale.body.id } },
    });
    expect(event.acknowledgedAt).toBeNull();
    expect(event.lastError).toBeTruthy();
    cloud = start("cloud");
    await ready(cloudBase + "status");
    await request("sync/run", "POST", {});
    expect(
      (await db.outboxEvent.findUniqueOrThrow({ where: { id: event.id } }))
        .acknowledgedAt,
    ).not.toBeNull();
    await request("sync/run", "POST", {});
    expect(await db.inboxEvent.count({ where: { id: event.id } })).toBe(1);
  });
});
