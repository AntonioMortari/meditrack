import { UsersRepository } from './users.repository';

describe('UsersRepository administrator list', () => {
  it('restricts the list to administrator roles at the database query', async () => {
    const prisma = {
      user: { findMany: jest.fn().mockResolvedValue([]) },
    } as any;
    await new UsersRepository(prisma).findAdministrators();
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
      include: { profile: true },
    });
  });
});
