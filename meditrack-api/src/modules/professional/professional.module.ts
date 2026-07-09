import { Module } from '@nestjs/common';
import { ProfessionalController } from './professional.controller';
import { ProfessionalService } from './professional.service';
import { ProfessionalsRepository } from './repositories/professionals.repository';

@Module({
  controllers: [ProfessionalController],
  providers: [ProfessionalService, ProfessionalsRepository],
  exports: [ProfessionalService],
})
export class ProfessionalModule {}
