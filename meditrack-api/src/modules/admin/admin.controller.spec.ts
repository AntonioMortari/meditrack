import { AdminController } from './admin.controller';

describe('AdminController', () => {
  it('delegates listing to the service', async () => {
    const service = { findAll: jest.fn().mockResolvedValue([]) } as any;
    expect(await new AdminController(service).findAll()).toEqual([]);
  });
});
