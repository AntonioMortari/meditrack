import { AdminController } from './admin.controller';
import { ForbiddenException } from '@nestjs/common';

describe('AdminController', () => {
  it('delegates listing to the service', async () => {
    const service = { findAll: jest.fn().mockResolvedValue([]) } as any;
    expect(await new AdminController(service).findAll()).toEqual([]);
  });

  it('prevents self-removal and self-demotion via the API', async () => {
    const service = { remove: jest.fn(), update: jest.fn() } as any;
    const controller = new AdminController(service);
    const req = { user: { id: 'self' } };
    await expect(controller.remove('self', req)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      controller.update('self', { role: 'ADMIN' }, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.remove).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
  });
});
