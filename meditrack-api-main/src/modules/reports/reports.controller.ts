import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  summary(
    @Query('period') period?: string,
    @Query('residentId') residentId?: string,
    @Query('drug') drug?: string,
  ) {
    return this.reportsService.summary({ period, residentId, drug });
  }

  @Get('dashboard')
  dashboard() {
    return this.reportsService.dashboard();
  }
}
