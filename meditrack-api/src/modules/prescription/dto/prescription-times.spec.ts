import { validate } from 'class-validator';
import { CreatePrescriptionDto } from './create-prescription.dto';
import { UpdatePrescriptionDto } from './update-prescription.dto';

describe('prescription times validation', () => {
  it('accepts valid times including the day boundaries', async () => {
    const dto = Object.assign(new CreatePrescriptionDto(), {
      drug: 'Medicamento',
      residentId: 'r1',
      dose: '1 comprimido',
      frequency: '2x ao dia',
      times: ['00:00', '23:59'],
    });
    expect(await validate(dto)).toEqual([]);
  });

  it.each(['8:00', '24:00', '12:60', ''])(
    'rejects invalid time %s on create and update',
    async (time) => {
      const create = Object.assign(new CreatePrescriptionDto(), {
        drug: 'Medicamento',
        residentId: 'r1',
        dose: '1 comprimido',
        frequency: '1x ao dia',
        times: [time],
      });
      const update = Object.assign(new UpdatePrescriptionDto(), {
        times: [time],
      });
      expect(
        (await validate(create)).some((error) => error.property === 'times'),
      ).toBe(true);
      expect(
        (await validate(update)).some((error) => error.property === 'times'),
      ).toBe(true);
    },
  );
});
