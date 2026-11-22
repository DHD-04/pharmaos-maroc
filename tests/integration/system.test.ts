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
      400,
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
          batches: [{ ...input.batches[0], quantity: 3 }],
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
    ).toBe(409);
    expect(
      await db.stockBatch.count({
        where: { receipt: { orderId: order.body.id } },
      }),
    ).toBe(1);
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
