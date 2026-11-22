import { db } from "./service";
let running = false;
export async function synchronize() {
  if (running) return { busy: true };
  running = true;
  try {
    const pharmacyId = process.env.PHARMACY_ID!;
    const events = await db.outboxEvent.findMany({
      where: { pharmacyId, acknowledgedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: 100,
    });
    if (!events.length) return { sent: 0 };
    try {
      const response = await fetch(
        process.env.CLOUD_URL + "/api/v1/sync/events",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: "Bearer " + process.env.SYNC_TOKEN,
            "x-pharmacy-id": pharmacyId,
          },
          body: JSON.stringify({
            events: events.map(({ id, pharmacyId, type, payload }) => ({
              id,
              pharmacyId,
              type,
              payload,
            })),
          }),
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!response.ok) throw new Error("Cloud HTTP " + response.status);
      const data = (await response.json()) as { acknowledged: string[] };
      if (
        !Array.isArray(data.acknowledged) ||
        events.some((e) => !data.acknowledged.includes(e.id))
      )
        throw new Error("Accusé de réception incomplet");
      await db.$transaction([
        db.outboxEvent.updateMany({
          where: { id: { in: events.map((e) => e.id) }, pharmacyId },
          data: {
            acknowledgedAt: new Date(),
            attempts: { increment: 1 },
            lastError: null,
          },
        }),
        db.syncCheckpoint.upsert({
          where: { pharmacyId },
          create: { pharmacyId, lastSuccessAt: new Date() },
          update: { lastSuccessAt: new Date() },
        }),
      ]);
      return { sent: events.length };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Transport indisponible";
      await db.outboxEvent.updateMany({
        where: { id: { in: events.map((e) => e.id) } },
        data: { attempts: { increment: 1 }, lastError: message },
      });
      return { sent: 0, error: message };
    }
  } finally {
    running = false;
  }
}
