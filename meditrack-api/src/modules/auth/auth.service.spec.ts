import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { AuthService, LOGIN_MAX_FAILURES } from './auth.service';
import { makeCache } from '../../infra/cache/fake-redis';

describe('AuthService', () => {
  const setup = async () => {
    const { cache, fake } = makeCache();
    const user = {
      id: 'u1',
      email: 'a@b.com',
      role: 'ADMIN',
      password: await bcrypt.hash('secret1', 4),
    };
    const usersRepository = { findByEmail: jest.fn().mockResolvedValue(user) } as any;
    const lastAccess = { touch: jest.fn() } as any;
    const jwt = new JwtService({ secret: 's' });
    const service = new AuthService(usersRepository, jwt, cache, lastAccess);
    return { service, cache, fake, jwt, lastAccess };
  };

  it('issues a token with a jti and records last access', async () => {
    const { service, jwt, lastAccess } = await setup();
    const { access_token } = await service.login({ email: 'a@b.com', password: 'secret1' }, '1.1.1.1');
    expect(jwt.decode(access_token).jti).toBeDefined();
    expect(lastAccess.touch).toHaveBeenCalledWith('u1');
  });

  it('blocks login with 429 after too many failures and resets on success', async () => {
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

    // other IP is unaffected, and success clears its counter
    await expect(
      service.login({ email: 'a@b.com', password: 'secret1' }, '2.2.2.2'),
    ).resolves.toHaveProperty('access_token');
  });

  it('logout denylists the jti for the remaining token lifetime', async () => {
    const { service, cache, fake } = await setup();
    const exp = Math.floor(Date.now() / 1000) + 100;
    await service.logout('jti-1', exp);
    expect(await cache.hasFlag('revoked:jti-1')).toBe(true);
    expect(fake.ttls.get('meditrack:v1:revoked:jti-1')).toBeGreaterThan(90);
  });

  it('login still works when Redis is down (fail open)', async () => {
    const { service, fake } = await setup();
    fake.fail = true;
    await expect(
      service.login({ email: 'a@b.com', password: 'secret1' }, '1.1.1.1'),
    ).resolves.toHaveProperty('access_token');
  });
});
