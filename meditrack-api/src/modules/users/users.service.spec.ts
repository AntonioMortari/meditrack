import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const setup = (user: any) => {
    const repo = { findById: jest.fn().mockResolvedValue(user) } as any;
    return { repo, service: new UsersService(repo) };
  };

  it('never exposes the password', async () => {
    const { service } = setup({ id: 'u1', password: 'hash', profile: null });
    expect(await service.getProfile('u1')).not.toHaveProperty('password');
  });

  it('throws NotFound for unknown users', async () => {
    const { service } = setup(null);
    await expect(service.getProfile('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates the authenticated user name and initials without returning a password', async () => {
    const user = { id: 'u1', password: 'secret', profile: null };
    const repo = {
      findById: jest.fn().mockResolvedValue(user),
      update: jest.fn().mockResolvedValue({}),
    } as any;
    const result = await new UsersService(repo).updateProfile('u1', {
      name: '  Maria Silva  ',
    });
    expect(repo.update).toHaveBeenCalledWith('u1', {
      profile: {
        upsert: {
          create: { name: 'Maria Silva', initials: 'MS' },
          update: { name: 'Maria Silva', initials: 'MS' },
        },
      },
    });
    expect(result).not.toHaveProperty('password');
  });

  it('rejects blank profile names without writing', async () => {
    const repo = { findById: jest.fn(), update: jest.fn() } as any;
    await expect(
      new UsersService(repo).updateProfile('u1', { name: '   ' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  describe('changePassword', () => {
    const withPassword = async () => {
      const user = {
        id: 'u1',
        password: await bcrypt.hash('old-password', 4),
        profile: null,
      };
      const repo = {
        findById: jest.fn().mockResolvedValue(user),
        update: jest.fn().mockResolvedValue({}),
      } as any;
      return { repo, service: new UsersService(repo) };
    };

    it('stores a new hash and clears mustChangePassword', async () => {
      const { service, repo } = await withPassword();
      await service.changePassword('u1', {
        currentPassword: 'old-password',
        newPassword: 'new-password-1',
      });
      const data = repo.update.mock.calls[0][1];
      expect(data.mustChangePassword).toBe(false);
      expect(await bcrypt.compare('new-password-1', data.password)).toBe(true);
    });

    it('rejects a wrong current password and a reused one', async () => {
      const { service, repo } = await withPassword();
      await expect(
        service.changePassword('u1', {
          currentPassword: 'nope-nope',
          newPassword: 'new-password-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.changePassword('u1', {
          currentPassword: 'old-password',
          newPassword: 'old-password',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });
});
