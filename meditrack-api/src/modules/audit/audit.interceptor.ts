import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, from, throwError } from 'rxjs';
import { catchError, mergeMap } from 'rxjs/operators';
import { AUDIT_KEY, AuditMeta } from './audit.decorator';
import { AuditService } from './audit.service';

/** Body fields that must never be echoed into the trail, not even their names' values. */
const SENSITIVE = new Set(['password', 'currentPassword', 'newPassword']);

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const meta = this.reflector.get<AuditMeta | undefined>(
      AUDIT_KEY,
      context.getHandler(),
    );
    if (!meta) return next.handle();

    const req = context.switchToHttp().getRequest();

    return next.handle().pipe(
      mergeMap((res) =>
        from(this.write(meta, req, res, true)).pipe(mergeMap(() => [res])),
      ),
      catchError((err) => {
        const status = err instanceof HttpException ? err.getStatus() : 500;
        // Only the sign-in attempts are worth keeping when they fail (brute force, shared accounts).
        if (!meta.recordFailures || (status !== 401 && status !== 429))
          return throwError(() => err);
        return from(this.write(meta, req, undefined, false, status)).pipe(
          mergeMap(() => throwError(() => err)),
        );
      }),
    );
  }

  private async write(
    meta: AuditMeta,
    req: any,
    res: any,
    success: boolean,
    status?: number,
  ) {
    const user = req.user;
    const body = req.body ?? {};
    const actor = user
      ? {
          id: user.id,
          email: user.email,
          name: user.profile?.name ?? null,
          role: user.role,
        }
      : { email: typeof body.email === 'string' ? body.email : null };

    const changed = ['PUT', 'PATCH'].includes(req.method)
      ? Object.keys(body).filter((k) => !SENSITIVE.has(k))
      : undefined;
    // Only an update that carries a password is a reset; a login body has one too.
    const passwordChanged = changed !== undefined && 'password' in body;

    const extra = success ? meta.details?.(res, req) : undefined;
    const details = {
      ...(changed?.length ? { fields: changed } : {}),
      ...(passwordChanged ? { passwordChanged: true } : {}),
      ...(status ? { httpStatus: status } : {}),
      ...extra,
    };

    await this.audit.record({
      actor,
      action: meta.action,
      entity: meta.entity,
      entityId: req.params?.id ?? res?.id ?? null,
      entityLabel: success ? (meta.label?.(res, req) ?? null) : null,
      residentId: success ? (meta.residentId?.(res, req) ?? null) : null,
      success,
      ip: req.ip ?? null,
      details: Object.keys(details).length ? details : undefined,
    });
  }
}
