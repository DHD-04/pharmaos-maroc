import { z } from "zod";
export const eventSchema = z
  .object({
    id: z.string().uuid(),
    pharmacyId: z.string().uuid(),
    type: z.enum([
      "SALE_COMPLETED",
      "SALE_CANCELLED",
      "STOCK_RECEIVED",
      "STOCK_ADJUSTED",
      "CASH_SESSION_OPENED",
      "CASH_SESSION_CLOSED",
      "CASH_MOVEMENT_RECORDED",
      "SALE_RETURNED",
      "RETURN_RESOLVED",
      "REFUND_SETTLED",
    ]),
    payload: z.record(z.string(), z.unknown()),
  })
  .strict();
export const eventsSchema = z
  .object({ events: z.array(eventSchema).min(1).max(100) })
  .strict();
