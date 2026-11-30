import { HttpException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { AuditMeta } from './audit.decorator';
import { AuditInterceptor } from './audit.interceptor';

function setup(meta: AuditMeta | undefined, req: any) {
  const audit = { record: jest.fn().mockResolvedValue(undefined) } as any;
  const reflector = {
    get: jest.fn().mockReturnValue(meta),
  } as unknown as Reflector;
  const interceptor = new AuditInterceptor(reflector, audit);
  const context = {
    getHandler: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as any;
  return { audit, interceptor, context };
}

const user = {
  id: 'u1',
  email: 'a@x.com',
  role: 'ADMIN',
  profile: { name: 'Ana' },
};

describe('AuditInterceptor', () => {
  it('ignores handlers without @Audit', async () => {
    const { audit, interceptor, context } = setup(undefined, { user });
    const out = await lastValueFrom(
      interceptor.intercept(context, { handle: () => of('ok') }),
    );
    expect(out).toBe('ok');
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('records the actor, entity and changed field names (never values or passwords)', async () => {
    const { audit, interceptor, context } = setup(
      {
        action: 'resident.update',
        entity: 'Resident',
        label: (r) => r.name,
      },
      {
        user,
        method: 'PUT',
        params: { id: 'r1' },
        body: { room: '12', allergies: 'penicilina', password: 'segredo' },
        ip: '9.9.9.9',
      },
    );
    await lastValueFrom(
      interceptor.intercept(context, {
        handle: () => of({ id: 'r1', name: 'Maria' }),
      }),
    );
    const entry = audit.record.mock.calls[0][0];
    expect(entry).toMatchObject({
      actor: { id: 'u1', email: 'a@x.com', name: 'Ana', role: 'ADMIN' },
      action: 'resident.update',
      entityId: 'r1',
      entityLabel: 'Maria',
      success: true,
      ip: '9.9.9.9',
      details: { fields: ['room', 'allergies'], passwordChanged: true },
    });
    expect(JSON.stringify(entry)).not.toContain('segredo');
    expect(JSON.stringify(entry)).not.toContain('penicilina');
  });

  it('does not flag a successful login as a password reset', async () => {
    const { audit, interceptor, context } = setup(
      { action: 'auth.login', entity: 'Auth', recordFailures: true },
      { method: 'POST', params: {}, body: { email: 'a@x.com', password: 'p' } },
    );
    await lastValueFrom(
      interceptor.intercept(context, {
        handle: () => of({ access_token: 't' }),
      }),
    );
    expect(audit.record.mock.calls[0][0].details).toBeUndefined();
  });

  it('keeps failed sign-ins with the attempted e-mail and the status', async () => {
    const { audit, interceptor, context } = setup(
      { action: 'auth.login', entity: 'Auth', recordFailures: true },
      { method: 'POST', params: {}, body: { email: 'x@y.com', password: 'p' } },
    );
    await expect(
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () => throwError(() => new UnauthorizedException()),
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(audit.record.mock.calls[0][0]).toMatchObject({
      actor: { email: 'x@y.com' },
      action: 'auth.login',
      success: false,
      details: { httpStatus: 401 },
    });
  });

  it('does not record other failures and still rethrows them', async () => {
    const { audit, interceptor, context } = setup(
      { action: 'resident.create', entity: 'Resident' },
      { user, method: 'POST', params: {}, body: {} },
    );
    await expect(
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () => throwError(() => new HttpException('x', 400)),
        }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
    expect(audit.record).not.toHaveBeenCalled();
  });
});
