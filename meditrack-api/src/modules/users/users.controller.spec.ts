import { UsersController } from './users.controller';

describe('UsersController', () => {
  it('returns the profile of the authenticated user', async () => {
    const service = {
      getProfile: jest.fn().mockResolvedValue({ id: 'u1' }),
    } as any;
    const controller = new UsersController(service);
    expect(await controller.getProfile({ user: { id: 'u1' } })).toEqual({
      id: 'u1',
    });
    expect(service.getProfile).toHaveBeenCalledWith('u1');
  });
});
