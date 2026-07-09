import { Module } from '@nestjs/common';
import { PrescriptionController } from './prescription.controller';
import { PrescriptionService } from './prescription.service';
import { PrescriptionsRepository } from './repositories/prescriptions.repository';

@Module({
  controllers: [PrescriptionController],
  providers: [PrescriptionService, PrescriptionsRepository],
  exports: [PrescriptionService],
})
export class PrescriptionModule {}
