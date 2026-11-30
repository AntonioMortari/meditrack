import { Module } from '@nestjs/common';
import { DosesModule } from '../doses/doses.module';
import { PrescriptionController } from './prescription.controller';
import { PrescriptionService } from './prescription.service';
import { PrescriptionsRepository } from './repositories/prescriptions.repository';

@Module({
  imports: [DosesModule],
  controllers: [PrescriptionController],
  providers: [PrescriptionService, PrescriptionsRepository],
  exports: [PrescriptionService],
})
export class PrescriptionModule {}
