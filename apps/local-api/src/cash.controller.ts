import {
  Controller,
  UseGuards,
  Get,
  Post,
  Req,
  Body,
  Param,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { AuthGuard } from "./auth";
import {
  listRegisters,
  createRegister,
  sessionDetail,
  sessionHistory,
  openSession,
  closeSession,
  recordMovement,
  movementHistory,
} from "./cash";
@Controller("api/v1/cash")
@UseGuards(AuthGuard)
export class CashController {
  @Post("sessions/:id/movements") movement(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return recordMovement(r.actor, z.uuid().parse(id), b);
  }
  @Get("sessions/:id/movements") movements(
    @Req() r: any,
    @Param("id") id: string,
    @Query("page") page = "1",
  ) {
    return movementHistory(
      r.actor,
      z.uuid().parse(id),
      z.coerce.number().int().min(1).max(100000).parse(page),
    );
  }
  @Get("registers") registers(@Req() r: any) {
    return listRegisters(r.actor);
  }
  @Post("registers") create(@Req() r: any, @Body() b: unknown) {
    return createRegister(r.actor, b);
  }
  @Get("sessions") sessions(@Req() r: any, @Query("page") page = "1") {
    return sessionHistory(
      r.actor,
      z.coerce.number().int().min(1).max(100000).parse(page),
    );
  }
  @Get("sessions/:id") detail(@Req() r: any, @Param("id") id: string) {
    return sessionDetail(r.actor, z.uuid().parse(id));
  }
  @Post("sessions") open(@Req() r: any, @Body() b: unknown) {
    return openSession(r.actor, b);
  }
  @Post("sessions/:id/close") close(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return closeSession(r.actor, z.uuid().parse(id), b);
  }
}
