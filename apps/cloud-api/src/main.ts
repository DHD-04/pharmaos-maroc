import "reflect-metadata";
import "../../../packages/config";
import { NestFactory } from "@nestjs/core";
import {
  Module,
  Controller,
  Get,
  Post,
  Req,
  Body,
  Query,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { createHash, timingSafeEqual } from "node:crypto";
import { eventsSchema } from "../../../packages/sync-contracts";
import helmet from "helmet";
const db = new PrismaClient({ datasourceUrl: process.env.CLOUD_DATABASE_URL });
const digest = (s: string) => createHash("sha256").update(s).digest();
function auth(req: any) {
  const expected = process.env.SYNC_TOKEN;
  if (
    !expected ||
    expected.length < 32 ||
    !timingSafeEqual(
      digest(req.headers.authorization || ""),
      digest("Bearer " + expected),
    ) ||
    req.headers["x-pharmacy-id"] !== process.env.PHARMACY_ID
  )
    throw new UnauthorizedException();
  return process.env.PHARMACY_ID!;
}
@Controller("api/v1/sync")
class SyncController {
  @Post("events") async events(@Req() req: any, @Body() body: unknown) {
    const pharmacyId = auth(req);
    const parsed = eventsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Événements invalides");
    const { events } = parsed.data;
    if (events.some((e) => e.pharmacyId !== pharmacyId))
      throw new UnauthorizedException();
    return db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${pharmacyId}))`;
      for (const e of events) {
        const hash = digest(JSON.stringify(e)).toString("hex");
        const old = await tx.inboxEvent.findUnique({ where: { id: e.id } });
        if (old) {
          if (old.hash !== hash || old.pharmacyId !== pharmacyId)
            throw new ConflictException("Événement UUID en conflit");
          continue;
        }
        await tx.inboxEvent.create({
          data: { ...e, payload: e.payload as any, hash },
        });
      }
      return { acknowledged: events.map((e) => e.id) };
    });
  }
  @Get("changes") async changes(@Req() req: any, @Query("after") after = "0") {
    const pharmacyId = auth(req);
    if (!/^\d{1,18}$/.test(after)) throw new BadRequestException();
    const rows = await db.inboxEvent.findMany({
      where: { pharmacyId, sequence: { gt: BigInt(after) } },
      orderBy: { sequence: "asc" },
      take: 100,
    });
    return {
      events: rows.map((r) => ({ ...r, sequence: r.sequence.toString() })),
      cursor: rows.at(-1)?.sequence.toString() || after,
    };
  }
  @Get("status") async status(@Req() req: any) {
    const pharmacyId = auth(req);
    return { received: await db.inboxEvent.count({ where: { pharmacyId } }) };
  }
}
@Module({ controllers: [SyncController] })
class CloudModule {}
async function main() {
  const app = await NestFactory.create(CloudModule);
  app.use(helmet());
  await db.$connect();
  await app.listen(
    Number(process.env.CLOUD_PORT || 4311),
    process.env.LISTEN_HOST || "127.0.0.1",
  );
}
void main();
