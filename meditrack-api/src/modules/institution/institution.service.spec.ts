import { InstitutionService } from './institution.service';

describe('InstitutionService', () => {
  it('reads the singleton and saves normalized contact details', async () => {
    const prisma = {
      institution: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({ name: 'Casa' }),
      },
    } as any;
    const service = new InstitutionService(prisma);
    expect(await service.get()).toBeNull();
    expect(prisma.institution.findUnique).toHaveBeenCalledWith({
      where: { id: 'default' },
    });
    await service.save({
      name: ' Casa ',
      email: ' ',
      phone: ' 123 ',
      address: null,
    });
    const data = { name: 'Casa', email: null, phone: '123', address: null };
    expect(prisma.institution.upsert).toHaveBeenCalledWith({
      where: { id: 'default' },
      create: data,
      update: data,
    });
  });
});
