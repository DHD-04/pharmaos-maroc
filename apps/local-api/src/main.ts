import "reflect-metadata";
import "../../../packages/config";
import { NestFactory } from "@nestjs/core";
import {
  Module,
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  Catch,
  ExceptionFilter,
  ArgumentsHost,
  HttpException,
} from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import express from "express";
import path from "node:path";
import type { Response } from "express";
import { ZodError, z } from "zod";
import { AuthGuard } from "./auth";
import { ReturnsController } from "./returns.controller";
import { CashController } from "./cash.controller";
import {
  db,
  hash,
  requirePermission,
  sell,
  cancelSale,
  saveProduct,
  saveSupplier,
  createOrder,
  receive,
  adjust,
} from "./service";
import { synchronize } from "./sync";
import { loginSchema, userSchema } from "../../../packages/validation";
import { cents, money } from "../../../packages/business-rules";
const attempts = new Map<string, { count: number; until: number }>();
@Controller("api/v1/auth")
class AuthController {
  @Post("login") async login(
    @Body() body: unknown,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.headers["x-pharmaos-request"] !== "1")
      throw new ForbiddenException();
    const input = loginSchema.parse(body);
    const key = req.ip + ":" + input.pharmacyId + ":" + input.email;
    const previous = attempts.get(key);
    const count = previous && previous.until > Date.now() ? previous.count : 0;
    if (count >= 10)
      throw new HttpException(
        "Trop de tentatives. Réessayez dans 15 minutes.",
        429,
      );
    attempts.set(key, { count: count + 1, until: Date.now() + 900000 });
    const user = await db.user.findUnique({
      where: {
        pharmacyId_email: { pharmacyId: input.pharmacyId, email: input.email },
      },
      include: { role: true },
    });
    if (
      !user?.active ||
      !(await bcrypt.compare(input.password, user.passwordHash))
    )
      throw new UnauthorizedException("Identifiants invalides");
    attempts.delete(key);
    const token = randomBytes(32).toString("hex");
    await db.session.create({
      data: {
        tokenHash: hash(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + 8 * 3600000),
      },
    });
    res.cookie("pharmaos_session", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.COOKIE_SECURE === "true",
      maxAge: 8 * 3600000,
      path: "/",
    });
    return { id: user.id, name: user.name, role: user.role.name };
  }
  @Get("me") @UseGuards(AuthGuard) me(@Req() req: any) {
    return req.actor;
  }
  @Post("logout") @UseGuards(AuthGuard) async logout(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    await db.session.deleteMany({
      where: { tokenHash: hash(req.cookies.pharmaos_session) },
    });
    res.clearCookie("pharmaos_session", { path: "/" });
    return { ok: true };
  }
}
@Controller("api/v1")
@UseGuards(AuthGuard)
class ApiController {
  @Get("products") async products(@Req() r: any, @Query() q: any) {
    const page = Math.max(1, Math.min(100000, Number(q.page) || 1));
    const search = String(q.q || "").slice(0, 160);
    const where = {
      pharmacyId: r.actor.pharmacyId,
      ...(q.active === "true" ? { active: true } : {}),
      ...(q.prescription === "true" ? { prescription: true } : {}),
      OR: [
        { name: { contains: search, mode: "insensitive" as const } },
        { barcodes: { some: { code: { contains: search } } } },
      ],
    };
    const [items, total] = await Promise.all([
      db.product.findMany({
        where,
        include: {
          barcodes: true,
          batches: true,
          prices: { orderBy: { createdAt: "desc" }, take: 10 },
        },
        orderBy: { name: "asc" },
        skip: (page - 1) * 20,
        take: 20,
      }),
      db.product.count({ where }),
    ]);
    return { items, total, page };
  }
  @Get("products/barcode/:code") async barcode(
    @Req() r: any,
    @Param("code") code: string,
  ) {
    const p = await db.productBarcode.findUnique({
      where: { pharmacyId_code: { pharmacyId: r.actor.pharmacyId, code } },
      include: { product: { include: { barcodes: true, batches: true } } },
    });
    if (!p) throw new BadRequestException("Code-barres inconnu");
    return p.product;
  }
  @Post("products") product(@Req() r: any, @Body() b: unknown) {
    return saveProduct(r.actor, b);
  }
  @Put("products/:id") updateProduct(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return saveProduct(r.actor, b, z.uuid().parse(id));
  }
  @Get("categories") categories(@Req() r: any) {
    return db.category.findMany({ where: { pharmacyId: r.actor.pharmacyId } });
  }
  @Get("stock") stock(@Req() r: any) {
    return db.stockBatch.findMany({
      where: { product: { pharmacyId: r.actor.pharmacyId } },
      include: { product: true },
      orderBy: { expiresAt: "asc" },
      take: 1000,
    });
  }
  @Get("stock/movements") movements(@Req() r: any) {
    return db.stockMovement.findMany({
      where: { batch: { product: { pharmacyId: r.actor.pharmacyId } } },
      include: { batch: { include: { product: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }
  @Post("stock/adjust") adjustment(@Req() r: any, @Body() b: unknown) {
    return adjust(r.actor, b);
  }
  @Post("sales") sale(@Req() r: any, @Body() b: unknown) {
    return sell(r.actor, b);
  }
  @Post("sales/:id/cancel") cancel(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return cancelSale(
      r.actor,
      z.uuid().parse(id),
      z.object({ reason: z.string().min(5).max(500) }).parse(b).reason,
    );
  }
  @Get("sales") sales(@Req() r: any) {
    requirePermission(r.actor, "sell");
    return db.sale.findMany({
      where: { pharmacyId: r.actor.pharmacyId },
      include: {
        items: { include: { batches: { include: { batch: true } } } },
        payments: true,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }
  @Get("suppliers") suppliers(@Req() r: any) {
    return db.supplier.findMany({
      where: { pharmacyId: r.actor.pharmacyId },
      orderBy: { name: "asc" },
    });
  }
  @Post("suppliers") supplier(@Req() r: any, @Body() b: unknown) {
    return saveSupplier(r.actor, b);
  }
  @Put("suppliers/:id") updateSupplier(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return saveSupplier(r.actor, b, z.uuid().parse(id));
  }
  @Get("orders") orders(@Req() r: any) {
    requirePermission(r.actor, "stock");
    return db.purchaseOrder.findMany({
      where: { pharmacyId: r.actor.pharmacyId },
      include: {
        supplier: true,
        items: { include: { product: true } },
        receipts: {
          include: { batches: true },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }
  @Post("orders") order(@Req() r: any, @Body() b: unknown) {
    return createOrder(r.actor, b);
  }
  @Post("orders/:id/receive") receipt(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return receive(r.actor, z.uuid().parse(id), b);
  }
  @Get("dashboard") async dashboard(
    @Req() r: any,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    requirePermission(r.actor, "reports");
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Casablanca",
    }).format(new Date());
    const start = from ? z.iso.date().parse(from) : today;
    const end = to ? z.iso.date().parse(to) : today;
    if (start > end) throw new BadRequestException("Période invalide");
    // Exact local-day filtering handles Morocco's variable UTC offset, including Ramadan.
    const all = await db.sale.findMany({
      where: {
        pharmacyId: r.actor.pharmacyId,
        status: "COMPLETED",
        createdAt: {
          gte: new Date(new Date(start + "T00:00:00Z").getTime() - 86400000),
          lt: new Date(new Date(end + "T00:00:00Z").getTime() + 86400000),
        },
      },
      include: {
        items: true,
        returns: { include: { lines: { include: { allocation: true } } } },
      },
      orderBy: { createdAt: "asc" },
    });
    const date = (d: Date) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Casablanca",
      }).format(d);
    const selected = all.filter(
      (s) => date(s.createdAt) >= start && date(s.createdAt) <= end,
    );
    const products = await db.product.findMany({
      where: { pharmacyId: r.actor.pharmacyId, active: true },
      include: { batches: true },
    });
    const chart: Record<string, number> = {};
    const returned = (s: (typeof selected)[number]) =>
      s.returns.reduce((n, r) => n + cents(r.amount.toString()), 0);
    const top: Record<string, { name: string; quantity: number }> = {};
    for (const s of selected) {
      const day = date(s.createdAt);
      chart[day] = (chart[day] || 0) + cents(s.total.toString()) - returned(s);
      for (const i of s.items) {
        top[i.productId] ??= { name: i.name, quantity: 0 };
        top[i.productId].quantity +=
          i.quantity -
          s.returns
            .flatMap((r) => r.lines)
            .filter((l) => l.allocation.itemId === i.id)
            .reduce((n, l) => n + l.quantity, 0);
      }
    }
    return {
      total: money(
        selected.reduce(
          (sum, s) => sum + cents(s.total.toString()) - returned(s),
          0,
        ),
      ),
      grossTotal: money(
        selected.reduce((sum, s) => sum + cents(s.total.toString()), 0),
      ),
      returnedTotal: money(selected.reduce((sum, s) => sum + returned(s), 0)),
      transactions: selected.length,
      lowStock: products.filter(
        (p) =>
          p.batches
            .filter((b) => b.expiresAt > new Date())
            .reduce((sum, b) => sum + b.quantity, 0) <= p.minStock,
      ),
      expiring: products.flatMap((p) =>
        p.batches
          .filter(
            (b) =>
              b.quantity > 0 &&
              b.expiresAt < new Date(Date.now() + 90 * 86400000),
          )
          .map((b) => ({ ...b, name: p.name })),
      ),
      chart: Object.entries(chart).map(([day, total]) => ({
        day,
        total: total / 100,
      })),
      top: Object.values(top)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5),
      recent: selected.slice(-5).reverse(),
    };
  }
  @Get("users") users(@Req() r: any) {
    requirePermission(r.actor, "users");
    return db.user.findMany({
      where: { pharmacyId: r.actor.pharmacyId },
      select: {
        id: true,
        name: true,
        email: true,
        active: true,
        role: { select: { name: true } },
      },
    });
  }
  @Post("users") async user(@Req() r: any, @Body() b: unknown) {
    requirePermission(r.actor, "users");
    const { password, role, ...input } = userSchema.parse(b);
    const ro = await db.role.findUniqueOrThrow({ where: { name: role } });
    const u = await db.user.create({
      data: {
        ...input,
        pharmacyId: r.actor.pharmacyId,
        passwordHash: await bcrypt.hash(password, 12),
        roleId: ro.id,
      },
      select: { id: true, name: true, email: true },
    });
    await db.auditLog.create({
      data: {
        pharmacyId: r.actor.pharmacyId,
        userId: r.actor.id,
        action: "USER_CREATED",
        entityId: u.id,
        detail: { role },
      },
    });
    return u;
  }
  @Put("users/:id") async userActive(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    requirePermission(r.actor, "users");
    const input = z.object({ active: z.boolean() }).strict().parse(b);
    if (id === r.actor.id)
      throw new BadRequestException("Impossible de désactiver votre session");
    return db.$transaction(async (tx) => {
      const u = await tx.user.updateMany({
        where: { id: z.uuid().parse(id), pharmacyId: r.actor.pharmacyId },
        data: input,
      });
      if (!u.count) throw new BadRequestException();
      await tx.session.deleteMany({ where: { userId: id } });
      await tx.auditLog.create({
        data: {
          pharmacyId: r.actor.pharmacyId,
          userId: r.actor.id,
          action: "USER_STATUS",
          entityId: id,
          detail: input,
        },
      });
      return u;
    });
  }
  @Get("settings") settings(@Req() r: any) {
    return db.pharmacy.findUniqueOrThrow({ where: { id: r.actor.pharmacyId } });
  }
  @Put("settings") async updateSettings(@Req() r: any, @Body() b: unknown) {
    requirePermission(r.actor, "users");
    const input = z
      .object({
        name: z.string().min(2).max(150),
        address: z.string().max(500),
        phone: z.string().max(40),
      })
      .strict()
      .parse(b);
    return db.$transaction(async (tx) => {
      const result = await tx.pharmacy.update({
        where: { id: r.actor.pharmacyId },
        data: input,
      });
      await tx.auditLog.create({
        data: {
          pharmacyId: r.actor.pharmacyId,
          userId: r.actor.id,
          action: "SETTINGS_UPDATED",
          entityId: r.actor.pharmacyId,
          detail: input,
        },
      });
      return result;
    });
  }
  @Get("audit") audit(@Req() r: any) {
    requirePermission(r.actor, "users");
    return db.auditLog.findMany({
      where: { pharmacyId: r.actor.pharmacyId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }
  @Get("sync/status") async status(@Req() r: any) {
    const where = { pharmacyId: r.actor.pharmacyId };
    return {
      pending: await db.outboxEvent.count({
        where: { ...where, acknowledgedAt: null },
      }),
      acknowledged: await db.outboxEvent.count({
        where: { ...where, acknowledgedAt: { not: null } },
      }),
      checkpoint: await db.syncCheckpoint.findUnique({ where }),
      events: await db.outboxEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    };
  }
  @Post("sync/run") sync(@Req() r: any) {
    requirePermission(r.actor, "stock");
    if (r.actor.pharmacyId !== process.env.PHARMACY_ID)
      throw new ForbiddenException();
    return synchronize();
  }
}
@Catch()
class Errors implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    if (error instanceof ZodError)
      return res.status(400).json({
        message: error.issues
          .map((i) => i.path.join(".") + ": " + i.message)
          .join("; "),
      });
    if (error instanceof HttpException)
      return res.status(error.getStatus()).json({ message: error.message });
    if (error?.code === "P2002")
      return res.status(409).json({ message: "Cette référence existe déjà" });
    console.error(error);
    res.status(500).json({
      message:
        "Erreur interne. Opération non confirmée ; conserver la clé de vente et réessayer.",
    });
  }
}
@Module({
  controllers: [
    ReturnsController,
    AuthController,
    ApiController,
    CashController,
  ],
  providers: [AuthGuard],
})
class AppModule {}
async function main() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.use("/api/health", async (_req: any, res: any) => {
    try {
      await db.$queryRaw`SELECT 1`;
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
        },
      },
    }),
  );
  app.use(cookieParser());
  app.enableCors({
    origin: process.env.WEB_ORIGIN || "http://localhost:5173",
    credentials: true,
    allowedHeaders: ["Content-Type", "X-PharmaOS-Request"],
  });
  app.useGlobalFilters(new Errors());
  const swagger = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("PharmaOS Maroc — API locale")
      .setVersion("0.1")
      .addCookieAuth("pharmaos_session")
      .build(),
  );
  SwaggerModule.setup("api/docs", app, swagger);
  const root = path.resolve(process.env.PHARMAOS_ROOT!, "apps/admin-web/dist");
  app.use(express.static(root));
  app.use((req: any, res: any, next: any) => {
    if (req.method === "GET" && !req.path.startsWith("/api/"))
      return res.sendFile(path.join(root, "index.html"));
    next();
  });
  await db.$connect();
  await app.listen(
    Number(process.env.PORT || 4310),
    process.env.LISTEN_HOST || "127.0.0.1",
  );
  setInterval(() => {
    void synchronize().catch((e) => console.error("Sync:", e.message));
  }, 15000).unref();
  setInterval(() => {
    for (const [key, value] of attempts)
      if (value.until < Date.now()) attempts.delete(key);
  }, 60000).unref();
}
void main();
