import { NotFoundException } from '@nestjs/common';
import { ProfessionalService } from './professional.service';

describe('ProfessionalService', () => {
  const setup = (found: any = { id: 'f1' }) => {
    const repo = {
      findPage: jest.fn().mockResolvedValue([{ id: 'f1' }]),
      count: jest.fn().mockResolvedValue(25),
      stats: jest.fn().mockResolvedValue({ total: 25 }),
      findById: jest.fn().mockResolvedValue(found),
      create: jest.fn().mockResolvedValue({ id: 'f2' }),
    } as any;
    return { repo, service: new ProfessionalService(repo) };
  };

  it('paginates with filters and returns stats', async () => {
    const { service, repo } = setup();
    const res = await service.findAll({
      page: 2,
      pageSize: 10,
      q: 'ana',
      group: 'enfermagem',
    });
    expect(repo.findPage).toHaveBeenCalledWith({
      q: 'ana',
      group: 'enfermagem',
      skip: 10,
      take: 10,
    });
    expect(res).toMatchObject({
      total: 25,
      page: 2,
      pageSize: 10,
      pageCount: 3,
      stats: { total: 25 },
    });
  });

  it('findOne 404s when missing', async () => {
    const { service } = setup(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('derives initials from the name on create', async () => {
    const { service, repo } = setup();
    await service.create({ name: 'maria souza lima', role: 'Enfermeira' });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ initials: 'MS' }),
    );
  });
});
