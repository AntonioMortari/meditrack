import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Audit } from '../audit/audit.decorator';
import { Roles } from '../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import { InstitutionDto } from './institution.dto';
import { InstitutionService } from './institution.service';

@Controller('institution')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InstitutionController {
  constructor(private readonly service: InstitutionService) {}
  @Get()
  get() {
    return this.service.get();
  }
  @Put()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Audit({ action: 'institution.update', entity: 'Institution' })
  save(@Body() dto: InstitutionDto) {
    return this.service.save(dto);
  }
}
