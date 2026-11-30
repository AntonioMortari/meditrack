import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { AuthService, LOGIN_MAX_FAILURES } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';

describe('AuthService', () => {
  const setup = async () => {
    const user = {
      id: 'u1',
      email: 'a@b.com',
      role: 'ADMIN',
      password: await bcrypt.hash('secret1', 4),
    };
    const usersRepository = {
      findByEmail: jest.fn().mockResolvedValue(user),
    } as any;
    const lastAccess = { touch: jest.fn() } as any;
    const tokenRevocation = {
      revoke: jest.fn().mockResolvedValue(undefined),
    } as any;
    const jwt = new JwtService({ secret: 's' });
    const service = new AuthService(
      usersRepository,
      jwt,
      new LoginAttemptsService(),
      tokenRevocation,
      lastAccess,
    );
    return { service, jwt, lastAccess, tokenRevocation };
  };

  it('issues a token with a jti and records last access', async () => {
    const { service, jwt, lastAccess } = await setup();
    const { access_token } = await service.login(
      { email: 'a@b.com', password: 'secret1' },
      '1.1.1.1',
    );
    expect(jwt.decode(access_token).jti).toBeDefined();
    expect(lastAccess.touch).toHaveBeenCalledWith('u1');
  });

  it('blocks login with 429 after too many failures, per ip', async () => {
    const { service } = await setup();
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      await expect(
        service.login({ email: 'a@b.com', password: 'wrong' }, '1.1.1.1'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    const err: HttpException = await service
      .login({ email: 'a@b.com', password: 'secret1' }, '1.1.1.1')
      .catch((e) => e);
    expect(err.getStatus()).toBe(429);
    expect(err.message).toMatch(/\d+ seconds/);

    await expect(
      service.login({ email: 'a@b.com', password: 'secret1' }, '2.2.2.2'),
    ).resolves.toHaveProperty('access_token');
  });

  it('a successful login clears the failure counter', async () => {
    const { service } = await setup();
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      await service
        .login({ email: 'a@b.com', password: 'wrong' }, '1.1.1.1')
        .catch(() => undefined);
    }
    await service.login({ email: 'a@b.com', password: 'secret1' }, '1.1.1.1');
    await expect(
      service.login({ email: 'a@b.com', password: 'wrong' }, '1.1.1.1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('logout persists the revoked jti until the token expires', async () => {
    const { service, tokenRevocation } = await setup();
    const exp = Math.floor(Date.now() / 1000) + 100;
    await service.logout('jti-1', exp);
    expect(tokenRevocation.revoke).toHaveBeenCalledWith('jti-1', exp);
  });

  it('logout ignores tokens that already expired', async () => {
    const { service, tokenRevocation } = await setup();
    await service.logout('jti-1', Math.floor(Date.now() / 1000) - 10);
    expect(tokenRevocation.revoke).not.toHaveBeenCalled();
  });
});
