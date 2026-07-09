import { Module } from '@nestjs/common';
import { ResidentService } from './resident.service';
import { ResidentController } from './resident.controller';
import { ResidentsRepository } from './repositories/residents.repository';

@Module({
  controllers: [ResidentController],
  providers: [ResidentService, ResidentsRepository],
  exports: [ResidentService],
})
export class ResidentModule {}
