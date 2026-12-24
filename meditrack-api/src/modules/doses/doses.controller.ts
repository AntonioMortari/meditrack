import { Audit } from '../audit/audit.decorator';
const DOSE_AUDIT = (action: string) => ({
  action,
  entity: 'Dose',
  label: (r: any) =>
    r ? `${r.resident?.name ?? ''} · ${r.prescription?.drug ?? ''}` : null,
  residentId: (r: any) => r?.resident?.id,
  details: (r: any) => ({
    status: r?.status,
    scheduledFor: r?.scheduledFor
      ? new Date(r.scheduledFor).toISOString()
      : undefined,
    ...(r?.skipReason ? { skipReason: r.skipReason } : {}),
    ...(r?.note ? { hasNote: true } : {}),
  }),
});
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import {
  ConfirmDoseDto,
  DoseRevisionDto,
  ListDosesQueryDto,
  SkipDoseDto,
} from './dto/list-doses-query.dto';
import { DosesService } from './doses.service';

@Controller('doses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DosesController {
  constructor(private readonly doses: DosesService) {}

  @Get()
  list(@Query() query: ListDosesQueryDto) {
    return this.doses.list(query);
  }

  // Any signed-in user (caregivers are USER) registers doses; the actor is always the token's user.
  @Patch(':id/confirm')
  @Audit(DOSE_AUDIT('dose.confirm'))
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmDoseDto,
    @Req() req: any,
  ) {
    return this.doses.confirm(id, req.user.id as string, dto);
  }

  @Patch(':id/skip')
  @Audit(DOSE_AUDIT('dose.skip'))
  skip(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SkipDoseDto,
    @Req() req: any,
  ) {
    return this.doses.skip(id, req.user.id as string, dto);
  }

  @Patch(':id/reopen')
  @Roles('ADMIN', 'SUPER_ADMIN')
  reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DoseRevisionDto,
    @Req() req: any,
  ) {
    return this.doses.reopen(id, req.user, req.ip, undefined, dto?.revision);
  }
}
