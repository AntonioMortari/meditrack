import { Module } from '@nestjs/common';
import { DoseSchedulerService } from './dose-scheduler.service';
import { DosesController } from './doses.controller';
import { DosesService } from './doses.service';
import { ResidentStatusService } from './resident-status.service';

@Module({
  controllers: [DosesController],
  providers: [DosesService, DoseSchedulerService, ResidentStatusService],
  exports: [DoseSchedulerService],
})
export class DosesModule {}
