import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { makeCache } from '../../infra/cache/fake-redis';

describe('UsersService', () => {
  const setup = (user: any) => {
    const { cache } = makeCache();
    const repo = { findById: jest.fn().mockResolvedValue(user) } as any;
    return { repo, service: new UsersService(repo, cache) };
  };

  it('caches the profile and never exposes the password', async () => {
    const { service, repo } = setup({ id: 'u1', password: 'hash', profile: null });
    expect(await service.getProfile('u1')).not.toHaveProperty('password');
    expect(await service.getProfile('u1')).not.toHaveProperty('password');
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it('throws NotFound for unknown users', async () => {
    const { service } = setup(null);
    await expect(service.getProfile('x')).rejects.toBeInstanceOf(NotFoundException);
  });
});
