import {
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { db, hash } from "./service";
import type { Actor, RoleName } from "../../../packages/shared-types";
@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const token = req.cookies?.pharmaos_session;
    if (!token) throw new UnauthorizedException();
    const session = await db.session.findUnique({
      where: { tokenHash: hash(token) },
      include: {
        user: { include: { role: { include: { permissions: true } } } },
      },
    });
    if (!session || session.expiresAt < new Date() || !session.user.active)
      throw new UnauthorizedException();
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.headers["x-pharmaos-request"] !== "1"
    )
      throw new ForbiddenException("En-tête CSRF requis");
    const u = session.user;
    req.actor = {
      id: u.id,
      pharmacyId: u.pharmacyId,
      name: u.name,
      role: u.role.name as RoleName,
      permissions: u.role.permissions.map((p) => p.name),
    } satisfies Actor;
    return true;
  }
}
