import { ConflictException, NotFoundException } from '@nestjs/common';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  const user = {
    id: 'u1',
    email: 'a@b.com',
    role: 'ADMIN',
    password: 'h',
    profile: null,
  };
  const setup = (existing: any = user) => {
    const repo = {
      findByEmail: jest.fn().mockResolvedValue(existing),
      findById: jest.fn().mockResolvedValue(existing),
      findAdministrators: jest.fn().mockResolvedValue([user]),
      create: jest.fn().mockResolvedValue(user),
      update: jest.fn().mockResolvedValue(user),
      remove: jest.fn().mockResolvedValue(user),
    } as any;
    return { repo, service: new AdminService(repo) };
  };

  it('never returns password hashes', async () => {
    const { service } = setup();
    expect((await service.findAll())[0]).not.toHaveProperty('password');
    expect(await service.findOne('u1')).not.toHaveProperty('password');
    expect(await service.update('u1', { name: 'N' } as any)).not.toHaveProperty(
      'password',
    );
  });

  it('creates admins with their own temporary password that must be changed', async () => {
    const { service, repo } = setup(null);
    await service.createAdmin({
      email: 'n@b.com',
      password: 'chosen-pass-1',
      name: 'N',
      initials: 'N',
    });
    const data = repo.create.mock.calls[0][0];
    expect(data.mustChangePassword).toBe(true);
    expect(data.password).not.toBe('chosen-pass-1'); // hashed
  });

  it('resetting a password hashes it and forces a change', async () => {
    const { service, repo } = setup();
    await service.update('u1', { password: 'reset-pass-1' });
    const data = repo.update.mock.calls[0][1];
    expect(data.mustChangePassword).toBe(true);
    expect(data.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects duplicate e-mails', async () => {
    const { service } = setup();
    await expect(
      service.createAdmin({
        email: 'a@b.com',
        password: 'secret1',
        name: 'A',
        initials: 'A',
      } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('remove 404s for unknown users', async () => {
    const { service } = setup(null);
    await expect(service.remove('x')).rejects.toBeInstanceOf(NotFoundException);
  });
});
