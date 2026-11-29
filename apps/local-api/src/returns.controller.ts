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
  returnDetail,
  createReturn,
  listQuarantine,
  resolveReturn,
  settleRefund,
} from "./returns";
@Controller("api/v1")
@UseGuards(AuthGuard)
export class ReturnsController {
  @Get("sales/:id/returns") detail(@Req() r: any, @Param("id") id: string) {
    return returnDetail(r.actor, z.uuid().parse(id));
  }
  @Post("sales/:id/returns") create(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return createReturn(r.actor, z.uuid().parse(id), b);
  }
  @Post("sales/:id/refunds") refund(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return settleRefund(r.actor, z.uuid().parse(id), b);
  }
  @Get("quarantine") list(@Req() r: any, @Query("page") page = "1") {
    return listQuarantine(
      r.actor,
      z.coerce.number().int().min(1).max(100000).parse(page),
    );
  }
  @Post("quarantine/:id/resolve") resolve(
    @Req() r: any,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return resolveReturn(r.actor, z.uuid().parse(id), b);
  }
}
